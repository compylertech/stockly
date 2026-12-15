// The rules of a front desk, as plain functions over the state: who is arriving, which rooms are free, what a stay costs.
import type { Booking, BookingStatus, Day, Extra, Guest, Room, RoomType, State } from "./types";

export const EXTRAS: Extra[] = [
  { key: "breakfast", label: "Breakfast", price: 60, per: "night" },
  { key: "extra-bed", label: "Extra bed", price: 100, per: "night" },
  { key: "airport", label: "Airport pickup", price: 150, per: "stay" },
  { key: "late-checkout", label: "Late check-out", price: 120, per: "stay" },
];

/** A stay that still holds its room: not finished, not cancelled. */
export const HOLDING: BookingStatus[] = ["pending", "confirmed", "checked-in"];

const pad = (n: number) => String(n).padStart(2, "0");
export const toDay = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromDay = (day: Day): Date => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (day: Day, n: number): Day => {
  const d = fromDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
};
export const nightsBetween = (from: Day, to: Day): number => Math.round((fromDay(to).getTime() - fromDay(from).getTime()) / 86_400_000);

/** The days of a range, first to last, both included. */
export const daysFrom = (start: Day, count: number): Day[] => Array.from({ length: count }, (_, i) => addDays(start, i));

/** Today, from the clock: one place, so a test can say what day it is. */
export const clock = { today: (): Day => toDay(new Date()) };

export const money = (n: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(n);
const SHORT = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const LONG = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const shortDay = (day: Day) => SHORT.format(fromDay(day));
export const longDay = (day: Day) => LONG.format(fromDay(day));

export const nights = (b: Pick<Booking, "checkIn" | "checkOut">) => nightsBetween(b.checkIn, b.checkOut);

export interface Cost {
  nights: number;
  room: number;
  extras: { extra: Extra; amount: number }[];
  total: number;
}

/** What a stay costs: the room's rate for each night, and each extra by its own rule. Taxes are added at the till, not here. */
export function costOf(b: Pick<Booking, "checkIn" | "checkOut" | "extras" | "adults" | "children">, type: RoomType): Cost {
  const n = nights(b);
  const room = type.rate * n;
  const extras = b.extras
    .map((key) => EXTRAS.find((e) => e.key === key))
    .filter((e): e is Extra => !!e)
    .map((extra) => ({ extra, amount: extra.per === "night" ? extra.price * n * (extra.key === "breakfast" ? b.adults + b.children : 1) : extra.price }));
  return { nights: n, room, extras, total: room + extras.reduce((sum, e) => sum + e.amount, 0) };
}

const overlaps = (a: { checkIn: Day; checkOut: Day }, from: Day, to: Day) => a.checkIn < to && from < a.checkOut;

/** Rooms of a type (any type when none is named) that can take a stay on these days: not out of service, and not held by another stay. */
export function freeRooms(s: State, typeId: string | null, from: Day, to: Day, exceptBooking?: string): Room[] {
  return s.rooms.filter(
    (room) =>
      (!typeId || room.typeId === typeId) &&
      room.status !== "maintenance" &&
      !s.bookings.some((b) => b.id !== exceptBooking && b.roomId === room.id && HOLDING.includes(b.status) && overlaps(b, from, to)),
  );
}

/** How many rooms of a type are free, and not yet promised to a stay that has no room of its own. */
export function openCount(s: State, typeId: string, from: Day, to: Day): number {
  const free = freeRooms(s, typeId, from, to).length;
  const promised = s.bookings.filter((b) => b.roomTypeId === typeId && !b.roomId && HOLDING.includes(b.status) && overlaps(b, from, to)).length;
  return Math.max(0, free - promised);
}

export const typeOf = (s: State, id: string): RoomType => s.roomTypes.find((t) => t.id === id)!;
export const roomOf = (s: State, id: string | null): Room | undefined => (id ? s.rooms.find((r) => r.id === id) : undefined);
export const guestOf = (s: State, id: string): Guest => s.guests.find((g) => g.id === id)!;

export const arrivalsOn = (s: State, day: Day) => s.bookings.filter((b) => b.checkIn === day && (b.status === "pending" || b.status === "confirmed" || b.status === "checked-in"));
export const departuresOn = (s: State, day: Day) => s.bookings.filter((b) => b.checkOut === day && (b.status === "checked-in" || b.status === "checked-out"));
export const inHouse = (s: State) => s.bookings.filter((b) => b.status === "checked-in");

/** Share of the rooms in service that are occupied tonight. */
export function occupancy(s: State): number {
  const inService = s.rooms.filter((r) => r.status !== "maintenance").length;
  return inService ? Math.round((s.rooms.filter((r) => r.status === "occupied").length / inService) * 100) : 0;
}

export const STATUS_TONE: Record<BookingStatus, "success" | "warning" | "danger" | "info" | "neutral"> = {
  pending: "warning",
  confirmed: "info",
  "checked-in": "success",
  "checked-out": "neutral",
  cancelled: "danger",
};
export const STATUS_LABEL: Record<BookingStatus, string> = {
  pending: "Awaiting confirmation",
  confirmed: "Confirmed",
  "checked-in": "Checked in",
  "checked-out": "Checked out",
  cancelled: "Cancelled",
};
export const ROOM_TONE = { available: "success", occupied: "info", cleaning: "warning", maintenance: "danger" } as const;
export const ROOM_LABEL = { available: "Available", occupied: "Occupied", cleaning: "Cleaning", maintenance: "Out of service" } as const;
