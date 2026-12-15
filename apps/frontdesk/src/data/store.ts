// The front desk's records and what can be done to them. Every action checks its rule and answers with a result; nothing is half done.
import { useSyncExternalStore } from "react";
import { HOLDING, clock, freeRooms, longDay, nights, openCount, shortDay, typeOf } from "./domain";
import { sampleToday } from "./sample";
import type { Booking, BookingStatus, Day, Guest, Result, RoomStatus, Source, State } from "./types";

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const no = (message: string): Result<never> => ({ ok: false, message });

export interface NewBooking {
  /** An existing guest, or the details of a new one. */
  guestId?: string;
  guest?: { name: string; email: string; phone: string; address?: string };
  roomTypeId: string;
  checkIn: Day;
  checkOut: Day;
  adults: number;
  children: number;
  source: Source;
  extras: string[];
  notes?: string;
}

export function createStore(initial: State) {
  let state = initial;
  const listeners = new Set<() => void>();
  const set = (next: State) => {
    state = next;
    listeners.forEach((l) => l());
  };
  const bookingOf = (id: string) => state.bookings.find((b) => b.id === id);
  const change = (id: string, patch: Partial<Booking>) => set({ ...state, bookings: state.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
  const status = (id: string, next: BookingStatus, patch: Partial<Booking> = {}) => change(id, { status: next, ...patch });
  const roomStatus = (roomId: string, next: RoomStatus) => set({ ...state, rooms: state.rooms.map((r) => (r.id === roomId ? { ...r, status: next } : r)) });

  return {
    get: () => state,
    subscribe: (l: () => void) => (listeners.add(l), () => void listeners.delete(l)),
    reset: (next: State) => set(next),

    createBooking(input: NewBooking): Result<Booking> {
      const today = clock.today();
      const type = state.roomTypes.find((t) => t.id === input.roomTypeId);
      if (!type) return no("Choose a room type.");
      if (!input.checkIn || !input.checkOut) return no("Choose the dates of the stay.");
      if (input.checkIn < today) return no("A stay can't begin before today.");
      if (nights(input) < 1) return no("Check-out must be after check-in.");
      if (input.adults < 1) return no("At least one adult is staying.");
      if (input.adults + input.children > type.capacity) return no(`${type.name} sleeps ${type.capacity}.`);
      if (openCount(state, input.roomTypeId, input.checkIn, input.checkOut) < 1) return no(`No ${type.name} is free from ${shortDay(input.checkIn)} to ${shortDay(input.checkOut)}.`);

      let guestId = input.guestId;
      let guests = state.guests;
      if (!guestId) {
        const g = input.guest;
        if (!g?.name.trim()) return no("Enter the guest's name.");
        if (!g.email.trim() && !g.phone.trim()) return no("Enter an email or a phone number to reach the guest.");
        if (g.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(g.email.trim())) return no("That email address doesn't look right.");
        const found = guests.find((x) => g.email.trim() && x.email.toLowerCase() === g.email.trim().toLowerCase());
        guestId = found?.id ?? `g${guests.length + 1}`;
        if (!found) guests = [...guests, { id: guestId, name: g.name.trim(), email: g.email.trim(), phone: g.phone.trim(), address: g.address?.trim() ?? "", notes: "" }];
      } else if (!guests.some((g) => g.id === guestId)) return no("That guest isn't on file.");

      const number = Math.max(1040, ...state.bookings.map((b) => Number(b.id.replace("EH-", "")) || 0)) + 1;
      const booking: Booking = {
        id: `EH-${number}`,
        guestId,
        roomTypeId: input.roomTypeId,
        roomId: null,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        adults: input.adults,
        children: input.children,
        source: input.source,
        // A booking from the website waits for someone to confirm it; one made at the desk or by phone is made by someone who has.
        status: input.source === "Website" ? "pending" : "confirmed",
        extras: input.extras,
        notes: input.notes?.trim() ?? "",
        createdAt: new Date().toISOString(),
      };
      set({ ...state, guests, bookings: [booking, ...state.bookings] });
      return ok(booking);
    },

    confirm(id: string): Result {
      const b = bookingOf(id);
      if (!b || b.status !== "pending") return no("Only a booking awaiting confirmation can be confirmed.");
      status(id, "confirmed");
      return ok(undefined);
    },

    assignRoom(id: string, roomId: string): Result {
      const b = bookingOf(id);
      const room = state.rooms.find((r) => r.id === roomId);
      if (!b || !room) return no("That booking or room isn't there.");
      if (!HOLDING.includes(b.status)) return no("This stay is over, so it can't be given a room.");
      if (room.typeId !== b.roomTypeId) return no(`Room ${room.number} is in the ${typeOf(state, room.typeId).name} category. This booking is for the ${typeOf(state, b.roomTypeId).name} category.`);
      if (!freeRooms(state, b.roomTypeId, b.checkIn, b.checkOut, id).some((r) => r.id === roomId)) return no(`Room ${room.number} isn't free for those dates.`);
      change(id, { roomId });
      return ok(undefined);
    },

    checkIn(id: string): Result {
      const b = bookingOf(id);
      if (!b) return no("No such booking.");
      if (b.status === "pending") return no("Confirm the booking first.");
      if (b.status !== "confirmed") return no("Only a confirmed booking can be checked in.");
      if (b.checkIn > clock.today()) return no(`This guest arrives on ${longDay(b.checkIn)}.`);
      const room = state.rooms.find((r) => r.id === b.roomId);
      if (!room) return no("Give the booking a room before checking in.");
      if (room.status !== "available") return no(`Room ${room.number} is ${room.status === "cleaning" ? "being cleaned" : room.status === "occupied" ? "occupied" : "out of service"}. Give the guest another room.`);
      status(id, "checked-in");
      roomStatus(room.id, "occupied");
      return ok(undefined);
    },

    checkOut(id: string): Result {
      const b = bookingOf(id);
      if (!b || b.status !== "checked-in") return no("Only a guest who is in the house can be checked out.");
      status(id, "checked-out");
      if (b.roomId) roomStatus(b.roomId, "cleaning");
      return ok(undefined);
    },

    cancel(id: string, reason: string): Result {
      const b = bookingOf(id);
      if (!b) return no("No such booking.");
      if (b.status === "checked-in") return no("A guest who is in the house is checked out, not cancelled.");
      if (b.status === "checked-out" || b.status === "cancelled") return no("This booking is already finished.");
      if (!reason.trim()) return no("Say why it is cancelled.");
      status(id, "cancelled", { cancelReason: reason.trim(), roomId: null });
      return ok(undefined);
    },

    setRoomStatus(roomId: string, next: RoomStatus): Result {
      const room = state.rooms.find((r) => r.id === roomId);
      if (!room) return no("No such room.");
      if (next === "occupied") return no("A room becomes occupied when its guest is checked in.");
      if (room.status === "occupied") return no(`Room ${room.number} has a guest: check them out first.`);
      roomStatus(roomId, next);
      return ok(undefined);
    },

    updateGuest(id: string, patch: Partial<Omit<Guest, "id">>): Result {
      if (!state.guests.some((g) => g.id === id)) return no("No such guest.");
      if (patch.name !== undefined && !patch.name.trim()) return no("A guest needs a name.");
      set({ ...state, guests: state.guests.map((g) => (g.id === id ? { ...g, ...patch } : g)) });
      return ok(undefined);
    },
  };
}

export const store = createStore(sampleToday());
export type Store = ReturnType<typeof createStore>;

/** The records, re-read when they change. */
export function useRecords(): State {
  return useSyncExternalStore(store.subscribe, store.get);
}
