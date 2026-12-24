// What Frontdesk's screens read and do, in the shapes the screens already use (the prototype's own), from the core API's properties, rooms and bookings.
// The mapping is plain functions of the core API's replies, so it is tested without a server; the routes at the bottom call the core API as the signed-in person.
import { stayPrice } from "./pricing.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
import { roleTitle } from "./roles.ts";
type Json = Record<string, any>;

export interface FrontdeskRoom {
  id: string;
  number: string;
  type: string;
  floor: number;
  status: "available" | "occupied" | "maintenance" | "cleaning";
  /** CLEAN, DIRTY, CLEANING or INSPECTED, as the core API keeps it. */
  housekeeping?: string;
  /** How soon it should be cleaned (LOW, NORMAL, HIGH); absent when none was set, which reads as normal. */
  priority?: string;
  /** What whoever cleans it should know. */
  note?: string;
  guest?: string;
  checkoutDate?: string;
  /** When the guest in the room really arrived ("23 Dec 2026, 14:32"); empty if the desk did not stamp it. */
  arrived?: string;
  /** A guest due to arrive in this room today, and the hour they were told (HH:MM, empty if none was set). */
  arriving?: { guest: string; time: string };
}

export interface FrontdeskBooking {
  /** What the desk reads out: the booking number. */
  id: string;
  /** The core API's own id, for actions. */
  bookingId: string;
  name: string;
  room: string;
  roomNumber: string;
  checkIn: string;
  checkOut: string;
  amount: string;
  source: string;
  status: "Awaiting confirmation" | "Confirmed" | "Due in" | "Due out" | "Checked out" | "Cancelled" | "Check in";
  selfCheckIn: boolean;
  selfCheckOut: boolean;
  /** The core API's id of the guest, and of the first room booked, for their pages; empty if the booking has none. */
  guestId: string;
  roomId: string;
  /** The room types booked, for filtering; empty when the property's rooms weren't read. */
  roomTypes: string[];
}

/** Floors, wings, buildings and room types group rooms; they are not rooms. */
const GROUPS = new Set(["BUILDING", "FLOOR", "WING", "SECTION", "ROOM_TYPE"]);
/** How the core API files a hotel: category Commercial, type Hotels & Rentals, subtype Hotel, Inn or Short Term. */
const STAYS = new Set(["HOTEL", "INN", "SHORT_TERM"]);
const MONEY: Record<string, string> = { GHS: "GH₵", USD: "$", EUR: "€", GBP: "£", NGN: "₦" };
const SOURCES: Record<string, string> = { DIRECT: "Walk-in", WEBSITE: "Website", PHONE: "Phone", WALK_IN: "Walk-in", BOOKING_COM: "Booking.com", AIRBNB: "Airbnb", EXPEDIA: "Expedia" };

const words = (value: string) => value.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const day = (d: Date) => d.toISOString().slice(0, 10);
/** "Jun 12, 2025", the way the room cards read a date. */
const long = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** The property the desk works in: one that takes bookings by the night (Hotels & Rentals, or a Hotel, Inn or Short Term subtype), else the first. */
export function chooseProperty(page: Json | Json[] | null): Json | undefined {
  const list: Json[] = Array.isArray(page) ? page : (page?.content ?? []);
  return list.find((p) => p.propertyType === "HOTELS_AND_RENTALS" || STAYS.has(p.propertySubtype)) ?? list[0];
}

export interface FrontdeskProperty {
  id: string;
  name: string;
  code: string;
  /** What the sidebar card says under the name. */
  kind: string;
}

/** The places the desk can work in: the organisation's hotels, inns and short-term lets; if it has none of those, all its properties. */
export function propertiesOf(page: Json | Json[] | null): FrontdeskProperty[] {
  const list: Json[] = Array.isArray(page) ? page : (page?.content ?? []);
  const stays = list.filter((p) => p.propertyType === "HOTELS_AND_RENTALS" || STAYS.has(p.propertySubtype));
  return (stays.length ? stays : list).map((p) => ({ id: String(p.id), name: p.name ?? p.code, code: p.code ?? "", kind: p.propertySubtype ? words(String(p.propertySubtype)) : "Property" }));
}

const money = (currency: string | undefined, amount: unknown) => `${MONEY[currency ?? ""] ?? (currency ? currency + " " : "")}${Number(amount ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function roomsOf(units: Json[], bookings: Json[], today = day(new Date())): FrontdeskRoom[] {
  const inHouse = new Map<string, Json>();
  for (const b of bookings) {
    if (b.status !== "CHECKED_IN") continue;
    for (const u of b.units ?? []) inHouse.set(String(u.unitId), b);
  }
  // Guests due in today and not yet in their room: housekeeping wants to know the room is about to be used.
  const due = new Map<string, Json>();
  for (const b of bookings) {
    if (b.status !== "CONFIRMED" || b.checkInDate !== today) continue;
    for (const u of b.units ?? []) due.set(String(u.unitId), b);
  }
  const byId = new Map(units.map((u) => [String(u.id), u]));
  return units
    .filter((u) => !GROUPS.has(u.unitType) && u.active !== false)
    .map((u): FrontdeskRoom => {
      const stay = inHouse.get(String(u.id));
      // Cleaning is the room's housekeeping state, not its unit status: a room in the house or out of service reads as that first; an empty one that is dirty or being cleaned reads as cleaning.
      const free = u.status === "AVAILABLE" || u.status === "RESERVED";
      const base: FrontdeskRoom["status"] = !free ? (u.status === "OCCUPIED" ? "occupied" : "maintenance") : u.housekeepingStatus === "DIRTY" || u.housekeepingStatus === "CLEANING" ? "cleaning" : "available";
      const kind = byId.get(String(u.parentUnitId));
      return {
        id: String(u.id),
        number: u.name ?? u.code,
        // A room's type is the room-type unit it sits under ("1-Bedroom Premier"); a room filed directly under the property reads as what it is.
        type: kind?.unitType === "ROOM_TYPE" ? kind.name : words(String(u.unitType ?? "Room")),
        floor: u.floorNumber ?? 0,
        status: stay ? "occupied" : base,
        ...(u.housekeepingStatus && { housekeeping: u.housekeepingStatus }),
        ...(u.housekeepingPriority && { priority: u.housekeepingPriority }),
        ...(u.housekeepingNote && { note: u.housekeepingNote }),
        ...(stay && { guest: stay.guestName, checkoutDate: stay.checkOutDate ? long(stay.checkOutDate) : undefined, arrived: clockTime((stay.units ?? []).find((s: Json) => String(s.unitId) === String(u.id))?.actualCheckInTime) }),
        ...(!stay && due.has(String(u.id)) && { arriving: { guest: String(due.get(String(u.id))?.guestName ?? "Guest"), time: String(due.get(String(u.id))?.checkInTime ?? "").slice(0, 5) } }),
      };
    })
    .sort((a, b) => a.floor - b.floor || a.number.localeCompare(b.number, undefined, { numeric: true }));
}

/** How the amenity catalog's categories read on a room's page, in the order they are shown. */
const AMENITY_GROUPS: [string, string][] = [
  ["BEDROOM", "Bedroom"], ["BATHROOM", "Bathroom"], ["KITCHEN", "Kitchen & dining"], ["ENTERTAINMENT", "Entertainment"], ["UTILITIES", "Comfort & connectivity"],
  ["GENERAL", "Living"], ["BUSINESS", "Work"], ["OUTDOOR", "Outdoors"], ["SAFETY", "Safety"], ["SERVICES", "Services"],
];
const AMENITY_ORDER = new Map(AMENITY_GROUPS.map(([key], i) => [key, i]));
const amenityGroupName = (category: string) => AMENITY_GROUPS.find(([key]) => key === category)?.[1] ?? words(category);

export interface FrontdeskAmenity {
  id: string;
  name: string;
  /** The catalog's category, e.g. BEDROOM. */
  category: string;
  /** What the category is called on screen. */
  group: string;
}

/** The tenant's amenity catalog, as the pickers show it. */
export function amenityCatalog(list: Json[] | null): FrontdeskAmenity[] {
  return (list ?? [])
    .filter((a) => a.active !== false)
    .map((a) => ({ id: String(a.id), name: String(a.name), category: String(a.category ?? "GENERAL"), group: amenityGroupName(String(a.category ?? "GENERAL")) }))
    .sort((a, b) => (AMENITY_ORDER.get(a.category) ?? 99) - (AMENITY_ORDER.get(b.category) ?? 99) || a.name.localeCompare(b.name));
}

/** A unit's amenities (ids and names, as the core API links them) grouped by the catalog's categories. */
export function amenityGroups(linked: Json[] | undefined, catalog: Json[] | null): { category: string; items: string[] }[] {
  const byId = new Map(amenityCatalog(catalog).map((a) => [a.id, a]));
  const groups = new Map<string, { order: number; category: string; items: string[] }>();
  for (const link of linked ?? []) {
    const a = byId.get(String(link.id)) ?? { name: String(link.name ?? ""), category: "GENERAL", group: "Living" };
    const group = groups.get(a.group) ?? { order: AMENITY_ORDER.get(a.category) ?? 99, category: a.group, items: [] };
    group.items.push(a.name);
    groups.set(a.group, group);
  }
  return [...groups.values()].sort((x, y) => x.order - y.order).map(({ category, items }) => ({ category, items: items.sort((m, n) => m.localeCompare(n)) }));
}

export interface FrontdeskPhoto {
  id: string;
  url: string;
}

/** The room type a room sits under: what is shared by every room of that kind, and what its page edits. */
export interface FrontdeskRoomKind {
  id: string;
  name: string;
  description: string;
  slogan: string;
  highlights: string[];
  basePrice: number;
  currency: string;
  maxGuests: number;
  amenityIds: string[];
  photos: FrontdeskPhoto[];
  /** The bed, as one kind and how many: "King-size" x 1. */
  bed: { name: string; count: number };
}

export interface FrontdeskRoomDetail extends FrontdeskRoom {
  code: string;
  description: string;
  slogan?: string;
  /** "GH₵1,200.00 a night". */
  rate: string;
  maxGuests: number;
  /** "Twin-size bed", "King-size bed x 2". */
  bed: string;
  /** Photos: the room's own, else its room type's. */
  images: FrontdeskPhoto[];
  amenities: { category: string; items: string[] }[];
  highlights: string[];
  /** The room type, when the room sits under one. */
  kind?: FrontdeskRoomKind;
  /** Every room type of the property, for moving a room to another. */
  kinds: { id: string; name: string }[];
  /** Who is in the room now, if anyone. */
  stay?: { booking: string; name: string; email: string; phone: string; checkIn: string; checkOut: string };
}

const asList = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);
const photosOf = (unit: Json | undefined): FrontdeskPhoto[] => (unit?.images ?? []).filter((i: Json) => i.url).map((i: Json) => ({ id: String(i.id), url: String(i.url) }));

/** One room, as its page shows it: the room itself, with the photos, amenities and rate of the room type it sits under. */
export function roomDetail(unit: Json, type: Json | undefined, bookings: Json[], catalog: Json[] | null = null, kinds: Json[] = []): FrontdeskRoomDetail {
  const room = roomsOf([unit, ...(type ? [type] : [])], bookings).find((r) => r.id === String(unit.id));
  if (!room) throw new Error("that is not a room");
  const kind = type?.unitType === "ROOM_TYPE" ? type : undefined;
  const attributes: Json = { ...(kind?.attributes ?? {}), ...(unit.attributes ?? {}) };
  const own = photosOf(unit);
  const shared = photosOf(kind);
  const beds = Object.entries({ ...(kind?.bedConfiguration ?? {}), ...(unit.bedConfiguration ?? {}) }).map(([name, n]) => (Number(n) > 1 ? `${name} bed x ${n}` : `${name} bed`));
  const stayed = bookings.find((b) => b.status === "CHECKED_IN" && (b.units ?? []).some((u: Json) => String(u.unitId) === String(unit.id)));
  const primary = (stayed?.guests ?? []).find((g: Json) => g.primaryGuest) ?? (stayed?.guests ?? [])[0];
  // What every room of the kind shares is kept on the kind, so that is what the page reads.
  const price = kind?.basePrice ?? unit.basePrice;
  const currency = kind?.currency ?? unit.currency;
  const guests = kind?.maxGuests ?? unit.maxGuests ?? 0;
  return {
    ...room,
    code: unit.code ?? "",
    description: kind?.description ?? unit.description ?? "",
    ...(attributes.slogan && { slogan: String(attributes.slogan) }),
    rate: `${money(currency, price)} a night`,
    maxGuests: guests,
    bed: beds.join(", "),
    images: own.length ? own : shared,
    amenities: amenityGroups([...(kind?.amenities ?? []), ...(unit.amenities ?? [])], catalog),
    highlights: asList(attributes.highlights),
    kinds: kinds.map((k) => ({ id: String(k.id), name: String(k.name ?? k.code ?? "") })),
    ...(kind && {
      kind: {
        id: String(kind.id),
        name: String(kind.name ?? ""),
        description: kind.description ?? "",
        slogan: String(kind.attributes?.slogan ?? ""),
        highlights: asList(kind.attributes?.highlights),
        basePrice: Number(kind.basePrice ?? 0),
        currency: kind.currency ?? "",
        maxGuests: Number(kind.maxGuests ?? 0),
        amenityIds: (kind.amenities ?? []).map((a: Json) => String(a.id)),
        photos: shared,
        bed: (([name, count]) => ({ name: name ?? "", count: Number(count ?? 1) }))(Object.entries(kind.bedConfiguration ?? {})[0] ?? []),
      },
    }),
    ...(stayed && {
      stay: {
        booking: stayed.bookingNumber ?? String(stayed.id),
        name: stayed.guestName ?? primary?.fullName ?? "Guest",
        email: realEmail(stayed.guestEmail ?? primary?.email),
        phone: stayed.guestPhone ?? primary?.phone ?? "",
        checkIn: stayed.checkInDate ? long(stayed.checkInDate) : "",
        checkOut: stayed.checkOutDate ? long(stayed.checkOutDate) : "",
      },
    }),
  };
}

/** What may be changed on a room type, checked; undefined if anything is out of range. Fields left out are left alone. */
export interface RoomTypeEdit {
  description?: string;
  slogan?: string;
  highlights?: string[];
  basePrice?: number;
  maxGuests?: number;
  amenityIds?: string[];
  bed?: { name: string; count: number };
}
export function roomTypeEdit(input: Json | null): RoomTypeEdit | undefined {
  if (!input || typeof input !== "object") return undefined;
  const out: RoomTypeEdit = {};
  const text = (value: unknown, max: number) => (typeof value === "string" && value.trim().length <= max ? value.trim() : undefined);
  if ("description" in input) { const v = text(input.description, 2000); if (v === undefined) return undefined; out.description = v; }
  if ("slogan" in input) { const v = text(input.slogan, 200); if (v === undefined) return undefined; out.slogan = v; }
  if ("highlights" in input) {
    if (!Array.isArray(input.highlights) || input.highlights.length > 10) return undefined;
    const lines = input.highlights.map((h: unknown) => text(h, 200));
    if (lines.some((l: string | undefined) => l === undefined)) return undefined;
    out.highlights = (lines as string[]).filter(Boolean);
  }
  if ("basePrice" in input) { const v = input.basePrice; if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 10_000_000) return undefined; out.basePrice = Math.round(v * 100) / 100; }
  if ("maxGuests" in input) { const v = input.maxGuests; if (!Number.isInteger(v) || v < 1 || v > 50) return undefined; out.maxGuests = v; }
  if ("bed" in input) {
    const b = input.bed;
    const name = typeof b?.name === "string" ? b.name.trim() : "";
    if (!name || name.length > 50 || !Number.isInteger(b.count) || b.count < 1 || b.count > 10) return undefined;
    out.bed = { name, count: b.count };
  }
  if ("amenityIds" in input) {
    if (!Array.isArray(input.amenityIds) || input.amenityIds.length > 200 || input.amenityIds.some((id: unknown) => typeof id !== "string" || !UUID.test(id))) return undefined;
    out.amenityIds = [...new Set<string>(input.amenityIds)];
  }
  return out;
}

/** Rooms a stay can be booked into: not a group, bookable, in use, and not put out of service. */
const takesBookings = (u: Json) => !GROUPS.has(u.unitType) && u.active !== false && u.bookable !== false && !["MAINTENANCE", "BLOCKED", "INACTIVE"].includes(u.status);

/**
 * Whether a room has a stay in these dates. The core API's own rule, so the form never offers what it would refuse: a stay that is not
 * cancelled and starts on or before the check-out day and ends on or after the check-in day clashes (a same-day turnover too).
 */
/**
 * Whether the room is out of service for any night of a stay from {@code from} to {@code to} (the day the guest leaves). A block runs from its
 * first night to the day the room is back, so a guest may arrive on that day, just as one can on a checkout day.
 */
export function isBlocked(blocks: Json[], unitId: string, from: string, to: string): boolean {
  return blocks.some((b) => String(b.unitId) === unitId && String(b.startsOn) < to && String(b.endsOn) > from);
}

export function isTaken(bookings: Json[], unitId: string, from: string, to: string): boolean {
  return bookings.some((b) =>
    (b.units ?? []).some(
      (u: Json) =>
        String(u.unitId) === unitId && u.status !== "CANCELLED" && b.status !== "CANCELLED" && String(u.checkInDate ?? b.checkInDate) <= to && String(u.checkOutDate ?? b.checkOutDate) >= from,
    ),
  );
}

/** Whether a guest is in the room right now: a stay checked in and not yet checked out. */
export function isInHouse(bookings: Json[], unitId: string): boolean {
  return bookings.some((b) =>
    (b.units ?? []).some((u: Json) => String(u.unitId) === unitId && (u.status === "CHECKED_IN" || (b.status === "CHECKED_IN" && !["CHECKED_OUT", "COMPLETED", "CANCELLED"].includes(String(u.status))))),
  );
}

export interface BookingOptionRoom {
  id: string;
  name: string;
  /** False when a stay in the dates asked about clashes, or, with no dates yet, when a guest is in the room now. */
  free: boolean;
  /** A guest is in the room now. */
  occupied: boolean;
}
export interface BookingOptionKind {
  id: string;
  name: string;
  /** The rate a night: the base rate, or with dates the average over them. */
  rate: number;
  /** With dates: what a room of this type costs for the whole stay, by the rates. */
  total?: number;
  /** With dates: the fewest nights the rate on the first night asks for. */
  minStay?: number;
  currency: string;
  maxGuests: number;
  rooms: BookingOptionRoom[];
}

/** A room type's rate for the form: its base rate, or with dates what the rates make of them. */
function priced(kind: Json, dates: { from: string; to: string } | undefined, rates: Json[]): { rate: number; total?: number; minStay?: number } {
  const base = Number(kind.basePrice ?? 0);
  if (!dates) return { rate: base };
  const p = stayPrice(rates, { kind: String(kind.id) }, base, dates.from, dates.to);
  return { rate: p.average, total: p.total, minStay: p.minStay };
}

/** What the new-booking form offers: each room type with its rooms, and which of them are free in the dates. */
export function bookingOptions(units: Json[], bookings: Json[], dates?: { from: string; to: string }, rates: Json[] = [], blocks: Json[] = []): BookingOptionKind[] {
  const kinds = units.filter((u) => u.unitType === "ROOM_TYPE" && u.active !== false);
  const byKind = new Map<string, Json[]>();
  const loose: Json[] = [];
  for (const u of units.filter(takesBookings)) {
    const kind = kinds.find((k) => String(k.id) === String(u.parentUnitId));
    if (kind) byKind.set(String(kind.id), [...(byKind.get(String(kind.id)) ?? []), u]);
    else loose.push(u);
  }
  const room = (u: Json): BookingOptionRoom => ({ id: String(u.id), name: String(u.name ?? u.code), occupied: isInHouse(bookings, String(u.id)), free: !dates ? !isInHouse(bookings, String(u.id)) : (!isTaken(bookings, String(u.id), dates.from, dates.to) && !isBlocked(blocks, String(u.id), dates.from, dates.to)) });
  const out: BookingOptionKind[] = kinds
    .filter((k) => byKind.has(String(k.id)))
    .map((k) => ({ id: String(k.id), name: String(k.name ?? k.code), ...priced(k, dates, rates), currency: String(k.currency ?? ""), maxGuests: Number(k.maxGuests ?? 0), rooms: byKind.get(String(k.id))!.map(room).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) }));
  if (loose.length)
    out.push({ id: "none", name: "Other rooms", rate: 0, currency: String(loose[0].currency ?? ""), maxGuests: 0, rooms: loose.map(room).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) });
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export interface FrontdeskCalendar {
  types: { name: string; rooms: { id: string; name: string }[] }[];
  stays: { id: string; bookingId: string; roomId: string; guest: string; adults: number; children: number; from: string; to: string; status: "reserved" | "confirmed" | "checked-in" | "checked-out"; channel: string; moveTo: { id: string; name: string }[] }[];
}

const GONE = new Set(["CANCELLED", "NO_SHOW", "REFUNDED"]);
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { numeric: true });

/** The property's rooms by type, and every stay in them that still counts, with where a stay that has not started could move. */
export function calendarOf(units: Json[], bookings: Json[]): FrontdeskCalendar {
  const rooms = units.filter((u) => !GROUPS.has(u.unitType) && u.active !== false);
  const types = new Map<string, { id: string; name: string }[]>();
  for (const u of rooms) {
    const kind = units.find((k) => String(k.id) === String(u.parentUnitId));
    const type = kind?.unitType === "ROOM_TYPE" ? String(kind.name ?? kind.code) : "Other rooms";
    types.set(type, [...(types.get(type) ?? []), { id: String(u.id), name: String(u.name ?? u.code) }]);
  }
  const free = rooms.filter(takesBookings);
  const stays = bookings
    .filter((b) => !GONE.has(String(b.status)))
    .flatMap((b) => {
      const [row] = bookingRows([b]);
      const others = bookings.filter((o) => String(o.id) !== String(b.id));
      return (b.units ?? [])
        .filter((u: Json) => !GONE.has(String(u.status)))
        .map((u: Json): FrontdeskCalendar["stays"][number] => {
          const from = String(u.checkInDate ?? b.checkInDate);
          const to = String(u.checkOutDate ?? b.checkOutDate);
          const status = ["CHECKED_OUT", "COMPLETED"].includes(String(u.status)) || ["CHECKED_OUT", "COMPLETED"].includes(String(b.status)) ? "checked-out" : u.status === "CHECKED_IN" || b.status === "CHECKED_IN" ? "checked-in" : b.status === "CONFIRMED" ? "confirmed" : "reserved";
          return {
            id: String(u.id),
            bookingId: String(b.id),
            roomId: String(u.unitId),
            guest: row.name,
            adults: Number(u.adults ?? b.adults ?? 0),
            children: Number(u.children ?? b.children ?? 0),
            from,
            to,
            status,
            channel: row.source,
            moveTo: ["PENDING", "CONFIRMED"].includes(String(u.status))
              ? free.filter((r) => String(r.id) !== String(u.unitId) && !isTaken(others, String(r.id), from, to)).map((r) => ({ id: String(r.id), name: String(r.name ?? r.code) })).sort(byName)
              : [],
          };
        });
    });
  return { types: [...types].map(([name, list]) => ({ name, rooms: list.sort(byName) })).sort(byName), stays };
}

const METHODS: Record<string, string> = { CASH: "Cash", MOBILE_MONEY: "Mobile money", BANK_TRANSFER: "Bank transfer", CREDIT_CARD: "Card", DEBIT_CARD: "Card", CHECK: "Cheque", WALLET: "Wallet", GIFT_CARD: "Gift card", OTHER: "Other" };
export const DESK_METHODS = new Set(["CASH", "MOBILE_MONEY", "BANK_TRANSFER", "CREDIT_CARD", "CHECK"]);
const PAYMENT_STATES: Record<string, string> = { COMPLETED: "Received", PENDING: "Not paid yet", PROCESSING: "Not paid yet", RECONCILIATION_NEEDED: "Awaiting confirmation", FAILED: "Failed", CANCELLED: "Cancelled", REFUNDED: "Refunded", PARTIALLY_REFUNDED: "Part refunded", DISPUTED: "Disputed" };

export interface FrontdeskPayment {
  id: string;
  number: string;
  bookingId: string;
  bookingNumber: string;
  guest: string;
  amount: string;
  value: number;
  method: string;
  status: string;
  date: string;
  note: string;
  online: boolean;
  checkoutUrl?: string;
}

/** A booking payment as the core API gives it, in the words the desk reads. */
export function paymentRow(p: Json): FrontdeskPayment {
  const online = p.provider !== "MANUAL";
  return {
    id: String(p.id),
    number: String(p.number ?? ""),
    bookingId: String(p.bookingId),
    bookingNumber: String(p.bookingNumber ?? ""),
    guest: String(p.guest ?? "Guest"),
    amount: money(p.currency, Number(p.amount ?? 0)),
    value: Number(p.amount ?? 0),
    method: online ? `Paystack${p.method ? ` (${(METHODS[p.method] ?? "").toLowerCase()})` : ""}` : (METHODS[p.method] ?? "Cash"),
    status: PAYMENT_STATES[String(p.status)] ?? words(String(p.status ?? "")),
    date: String(p.paidAt ?? p.createdAt ?? "").slice(0, 10),
    note: String(p.note ?? ""),
    online,
    ...(p.checkoutUrl && /^https:\/\//.test(String(p.checkoutUrl)) && { checkoutUrl: String(p.checkoutUrl) }),
  };
}

export function paymentSummary(s: Json) {
  return { balance: money(s.currency, Number(s.balance ?? 0)), owed: Math.max(0, Number(s.balance ?? 0)), currency: String(s.currency ?? ""), onlineEnabled: s.onlineEnabled === true, payments: ((s.payments ?? []) as Json[]).map(paymentRow) };
}

export interface FrontdeskDashboard {
  rooms: { total: number; available: number; occupied: number; outOfService: number; clean: number; pending: number };
  bookings: { arrivalsToday: number; awaiting: number; confirmed: number; inHouse: number; departedLastWeek: number };
  money: { today: string; months: number[]; owing: string; owingPast: string };
  channels: { key: "ota" | "walkin" | "website"; name: string; value: number }[];
  reviews: { average: number | null; count: number; recent: { guest: string; text: string }[] };
  tasks: { open: number; items: { id: string; title: string; status: string; priority: "low" | "medium" | "high"; due: string }[] };
}

const OTA = new Set(["BOOKING_COM", "AIRBNB", "VRBO", "EXPEDIA"]);
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/** The hotel dashboard of the core API in what the screen draws: money in words, channels in the three groups it shows. */
export function dashboardOf(d: Json): FrontdeskDashboard {
  const currency = d.currency;
  const group: Record<string, number> = { ota: 0, walkin: 0, website: 0 };
  for (const c of (d.channels ?? []) as Json[]) group[OTA.has(c.source) ? "ota" : c.source === "WEBSITE" ? "website" : "walkin"] += num(c.count);
  const r = d.rooms ?? {};
  const b = d.bookings ?? {};
  const m = d.money ?? {};
  const months = ((m.receivedByMonth ?? []) as unknown[]).map(Number);
  return {
    rooms: { total: num(r.total), available: num(r.available), occupied: num(r.occupied), outOfService: num(r.outOfService), clean: num(r.housekeepingClean), pending: num(r.housekeepingPending) },
    bookings: { arrivalsToday: num(b.arrivalsToday), awaiting: num(b.awaiting), confirmed: num(b.confirmed), inHouse: num(b.inHouse), departedLastWeek: num(b.departedLastWeek) },
    money: { today: money(currency, num(m.receivedToday)), months: Array.from({ length: 12 }, (_, i) => months[i] || 0), owing: money(currency, num(m.owing)), owingPast: money(currency, num(m.owingFromPastStays)) },
    channels: [
      { key: "ota", name: "OTA (External links)", value: group.ota },
      { key: "walkin", name: "Walk-ins", value: group.walkin },
      { key: "website", name: "Website", value: group.website },
    ],
    reviews: {
      average: d.reviews?.average == null ? null : Number(d.reviews.average),
      count: num(d.reviews?.count),
      recent: ((d.reviews?.recent ?? []) as Json[]).map((x) => ({ guest: String(x.guest ?? "Guest"), text: String(x.text ?? "") })),
    },
    tasks: {
      open: num(d.tasks?.open),
      items: ((d.tasks?.items ?? []) as Json[]).map((t) => ({
        id: String(t.id),
        title: String(t.title ?? ""),
        status: words(String(t.status ?? "")).toLowerCase(),
        priority: t.priority === "HIGH" || t.priority === "CRITICAL" ? "high" : t.priority === "LOW" ? "low" : "medium",
        due: t.dueDate ? String(t.dueDate).slice(0, 10) : "",
      })),
    },
  };
}

export interface FrontdeskReport {
  from: string;
  to: string;
  year: number;
  currency: string;
  rooms: number;
  revenue: { total: string; value: number; change: number | null; months: number[]; monthsLastYear: number[]; channels: { name: string; value: number }[]; roomTypes: { name: string; value: number }[]; adr: string; revpar: string };
  occupancy: {
    rate: number; change: number | null; sold: number; available: number; stays: number; averageStay: number;
    months: number[]; monthsLastYear: number[]; days: { date: string; sold: number; arrivals: number; departures: number; rate: number }[];
    roomTypes: { name: string; rooms: number; sold: number; rate: number }[]; weekdays: number[];
  };
  expenses: { total: string; value: number; change: number | null; months: number[]; categories: { name: string; value: number }[] };
  profit: { value: number; total: string; margin: number | null; perAvailableRoom: string };
}

const CHANNELS: Record<string, string> = { DIRECT: "Direct", WEBSITE: "Website", BOOKING_COM: "Booking.com", AIRBNB: "Airbnb", VRBO: "Vrbo", EXPEDIA: "Expedia", PHONE: "Phone", WALK_IN: "Walk-in", CORPORATE: "Corporate", TRAVEL_AGENT: "Travel agent" };
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);
const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 1000) / 10 : null);
const twelve = (list: unknown) => Array.from({ length: 12 }, (_, i) => num(Number(((list ?? []) as unknown[])[i])));
const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

/** The hotel report of the core API in what the screens draw: rates worked out here, money in words only where a card shows it. */
export function reportOf(d: Json): FrontdeskReport {
  const currency = String(d.currency ?? "");
  const year = num(d.year);
  const rev = d.revenue ?? {};
  const occ = d.occupancy ?? {};
  const exp = d.expenses ?? {};
  const rooms = num(d.rooms);
  const revenue = num(Number(rev.total));
  const expenses = num(Number(exp.total));
  const sold = num(occ.nightsSold);
  const available = num(occ.nightsAvailable);
  const rate = pct(sold, available);
  const monthRate = (list: unknown, y: number) => twelve(list).map((n, i) => pct(n, rooms * daysInMonth(y, i)));
  const amounts = (list: unknown, names?: Record<string, string>) =>
    ((list ?? []) as Json[]).map((a) => ({ name: names?.[a.name] ?? words(String(a.name ?? "")), value: num(Number(a.amount)) })).filter((a) => a.value !== 0);
  return {
    from: String(d.from),
    to: String(d.to),
    year,
    currency,
    rooms,
    revenue: {
      total: money(currency, revenue),
      value: revenue,
      change: change(revenue, num(Number(rev.previous))),
      months: twelve(rev.byMonth),
      monthsLastYear: twelve(rev.byMonthLastYear),
      channels: amounts(rev.byChannel, CHANNELS),
      roomTypes: amounts(rev.byRoomType),
      adr: money(currency, sold > 0 ? revenue / sold : 0),
      revpar: money(currency, available > 0 ? revenue / available : 0),
    },
    occupancy: {
      rate,
      change: change(rate, pct(num(occ.previousNightsSold), available)),
      sold,
      available,
      stays: num(occ.stays),
      averageStay: num(Number(occ.averageStay)),
      months: monthRate(occ.soldByMonth, year),
      monthsLastYear: monthRate(occ.soldByMonthLastYear, year - 1),
      days: ((occ.days ?? []) as Json[]).map((x) => ({ date: String(x.date), sold: num(x.sold), arrivals: num(x.arrivals), departures: num(x.departures), rate: pct(num(x.sold), rooms) })),
      roomTypes: ((occ.byRoomType ?? []) as Json[]).map((t) => ({ name: String(t.type) || "Other rooms", rooms: num(t.rooms), sold: num(t.nightsSold), rate: pct(num(t.nightsSold), num(t.nightsAvailable)) })),
      weekdays: Array.from({ length: 7 }, (_, i) => num(Number((occ.byWeekday ?? [])[i]))),
    },
    expenses: { total: money(currency, expenses), value: expenses, change: change(expenses, num(Number(exp.previous))), months: twelve(exp.byMonth), categories: amounts(exp.byCategory) },
    profit: { value: revenue - expenses, total: money(currency, revenue - expenses), margin: revenue > 0 ? Math.round(((revenue - expenses) / revenue) * 1000) / 10 : null, perAvailableRoom: money(currency, available > 0 ? (revenue - expenses) / available : 0) },
  };
}

// ==================== GUEST EMAILS ====================

export const GUEST_EMAIL_KINDS = ["BOOKED", "CONFIRMED", "CHECKED_IN", "CHECKED_OUT", "CANCELLATION"] as const;
export type GuestEmails = Record<(typeof GUEST_EMAIL_KINDS)[number], boolean>;

/** Which automatic guest emails are on, from the saved workspace settings: all of them until the hotel switches one off. */
export function guestEmailsOf(settings: Json | null | undefined): GuestEmails {
  const saved = (settings?.bookingEmails ?? {}) as Json;
  return Object.fromEntries(GUEST_EMAIL_KINDS.map((k) => [k, saved[k] !== false])) as GuestEmails;
}
/** What is sent to save the switches: only the five kinds, each true or false; undefined otherwise. */
export function guestEmailsInput(said: Json): GuestEmails | undefined {
  if (!GUEST_EMAIL_KINDS.every((k) => typeof said[k] === "boolean")) return undefined;
  return Object.fromEntries(GUEST_EMAIL_KINDS.map((k) => [k, said[k]])) as GuestEmails;
}

// ==================== GUEST TEXTS ====================

export const GUEST_TEXT_KINDS = ["ASSIGNED", "MOVED"] as const;
export type GuestTexts = Record<(typeof GUEST_TEXT_KINDS)[number], boolean> & { connected: boolean };

/** Which guest texts are on, and whether an SMS provider is connected, from what the core API says: on until the hotel switches one off. */
export function guestTextsOf(said: Json | null | undefined): GuestTexts {
  return { ...(Object.fromEntries(GUEST_TEXT_KINDS.map((k) => [k, said?.[k] !== false])) as Record<(typeof GUEST_TEXT_KINDS)[number], boolean>), connected: said?.connected === true };
}
/** What is sent to save the switches: only the two kinds, each true or false; undefined otherwise. */
export function guestTextsInput(said: Json): Record<(typeof GUEST_TEXT_KINDS)[number], boolean> | undefined {
  if (!GUEST_TEXT_KINDS.every((k) => typeof said[k] === "boolean")) return undefined;
  return Object.fromEntries(GUEST_TEXT_KINDS.map((k) => [k, said[k]])) as Record<(typeof GUEST_TEXT_KINDS)[number], boolean>;
}

// ==================== HOUSEKEEPING AND INVENTORY REPORTS ====================

export interface HousekeepingReport {
  rooms: number;
  states: { name: string; value: number }[];
  priorities: { name: string; value: number }[];
  withNotes: number;
  outOfService: number;
  tasks: { open: number; inProgress: number; done: number; overdue: number; byAssignee: { name: string; open: number; done: number }[] };
  maintenance: { open: number; onHold: number; inProgress: number; done: number };
}

/** Where cleaning stands today: rooms by state and priority, housekeeping tasks and maintenance jobs. */
export function housekeepingReport(rooms: FrontdeskRoom[], tasks: TaskRow[], jobs: MaintenanceRow[], blocks: Json[], today: string): HousekeepingReport {
  const count = (names: string[], of: (r: FrontdeskRoom) => string) => names.map((name) => ({ name, value: rooms.filter((r) => of(r) === name).length }));
  const state = (r: FrontdeskRoom) => (r.status === "maintenance" ? "Out of service" : ({ CLEAN: "Cleaned", CLEANING: "Cleaning", DIRTY: "Dirty", INSPECTED: "Inspected" } as Record<string, string>)[r.housekeeping ?? "CLEAN"] ?? "Cleaned");
  const mine = tasks.filter((t) => t.kind === "Housekeeping");
  const open = mine.filter((t) => t.status === "Pending" || t.status === "In progress");
  const who = new Map<string, { name: string; open: number; done: number }>();
  for (const t of mine) {
    const key = t.assignee || "Not assigned";
    const row = who.get(key) ?? { name: key, open: 0, done: 0 };
    if (t.status === "Done") row.done += 1;
    else if (t.status !== "Cancelled") row.open += 1;
    who.set(key, row);
  }
  const jobsIn = (...s: MaintenanceRow["status"][]) => jobs.filter((j) => s.includes(j.status)).length;
  return {
    rooms: rooms.length,
    states: count(["Dirty", "Cleaning", "Cleaned", "Inspected", "Out of service"], state),
    priorities: count(["high", "normal", "low"], (r) => (r.priority === "HIGH" ? "high" : r.priority === "LOW" ? "low" : "normal")).map((p) => ({ name: p.name === "high" ? "High" : p.name === "low" ? "Low" : "Normal", value: p.value })),
    withNotes: rooms.filter((r) => !!r.note).length,
    outOfService: (blocks ?? []).filter((b) => String(b.startsOn) <= today && String(b.endsOn) > today).length,
    tasks: {
      open: open.filter((t) => t.status === "Pending").length,
      inProgress: open.filter((t) => t.status === "In progress").length,
      done: mine.filter((t) => t.status === "Done").length,
      overdue: open.filter((t) => t.due && t.due < today).length,
      byAssignee: [...who.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name)),
    },
    maintenance: { open: jobsIn("Pending"), onHold: jobsIn("On hold"), inProgress: jobsIn("In progress"), done: jobsIn("Done") },
  };
}

export interface InventoryReport {
  /** False when the person may not read stock: the screen says so instead of showing zeros. */
  allowed: boolean;
  items: number;
  value: number;
  valueText: string;
  low: number;
  lowItems: { name: string; onHand: number; reorder: number; unit: string }[];
  byDepartment: { name: string; value: number }[];
  topItems: { name: string; value: number }[];
}

/** What the stores hold, from the stock snapshot: items, what they are worth at cost, and what is at or below its reorder level. */
export function inventoryReport(snapshot: Json | null | undefined, currency = "GHS"): InventoryReport {
  const items = (snapshot?.items ?? []) as Json[];
  const stocks = (snapshot?.stocks ?? []) as Json[];
  const rows = items.map((i) => {
    const factor = Number(i.metadata?.factor) || 1;
    const onHand = stocks.filter((s) => String(s.itemId) === String(i.id)).reduce((sum, s) => sum + Number(s.onHand ?? 0), 0) / factor;
    const cost = Number(i.metadata?.cost ?? 0);
    return { name: String(i.name ?? ""), department: String(i.department ?? "") || "No department", onHand: Math.round(onHand * 1000) / 1000, reorder: Number(i.metadata?.reorder ?? 0), unit: String(i.metadata?.unit ?? "pcs"), value: Math.round(onHand * cost * 100) / 100 };
  });
  const value = Math.round(rows.reduce((sum, r) => sum + r.value, 0) * 100) / 100;
  const low = rows.filter((r) => r.reorder > 0 && r.onHand <= r.reorder);
  const byDepartment = new Map<string, number>();
  for (const r of rows) byDepartment.set(r.department, (byDepartment.get(r.department) ?? 0) + r.value);
  return {
    allowed: true,
    items: rows.length,
    value,
    valueText: money(currency, value),
    low: low.length,
    lowItems: low.sort((a, b) => a.onHand / (a.reorder || 1) - b.onHand / (b.reorder || 1)).slice(0, 20).map(({ name, onHand, reorder, unit }) => ({ name, onHand, reorder, unit })),
    byDepartment: [...byDepartment].map(([name, v]) => ({ name, value: Math.round(v * 100) / 100 })).filter((d) => d.value > 0).sort((a, b) => b.value - a.value),
    topItems: [...rows].sort((a, b) => b.value - a.value).filter((r) => r.value > 0).slice(0, 8).map((r) => ({ name: r.name, value: r.value })),
  };
}

export interface FrontdeskAccount {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: string;
  /** Administrators also see Users and Roles in the organisation settings. */
  admin: boolean;
  /** Holds the Hotel Manager role: the desk offers them the screens' changes (the server still decides what they may do). */
  manager: boolean;
}

/** The signed-in person as the Account Settings screen shows them. */
export function accountOf(u: Json): FrontdeskAccount {
  // Everyone also holds the base role AUTH_REGULAR_USER; it says nothing about their job, so it is not listed.
  const roles = ((u.roleIds ?? []) as Json[]).map((r) => String(r.name ?? "")).filter((name) => name && name !== "AUTH_REGULAR_USER").map((name) => roleTitle(name));
  return { id: String(u.id ?? ""), firstName: String(u.firstName ?? ""), lastName: String(u.lastName ?? ""), email: String(u.email ?? ""), phone: String(u.phoneNumber ?? ""), role: roles.join(", "), admin: ((u.roleIds ?? []) as Json[]).some((r) => r.name === "ADMIN"), manager: ((u.roleIds ?? []) as Json[]).some((r) => r.name === "HOTEL_MANAGER") };
}

const given = (value: unknown, max: number): string | undefined => (typeof value === "string" && value.trim() && value.trim().length <= max ? value.trim() : undefined);

/** What the core API is asked to change of the person's own details: name and phone only (the email is how they sign in, the role is given by an administrator). */
export function profileChange(said: Json) {
  const firstName = given(said.firstName, 100);
  const lastName = given(said.lastName, 100);
  const phone = said.phone === undefined || said.phone === "" ? "" : given(said.phone, 20);
  if (!firstName || !lastName || phone === undefined) return undefined;
  return { firstName, lastName, phoneNumber: phone };
}

/** The password change, or a sentence saying what is wrong with it. */
export function passwordChange(said: Json): { ok: true; change: { currentPassword: string; newPassword: string; confirmPassword: string } } | { ok: false; message: string } {
  const { currentPassword, newPassword, confirmPassword } = said;
  if (typeof currentPassword !== "string" || !currentPassword) return { ok: false, message: "Enter your current password." };
  if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 100) return { ok: false, message: "Use at least 8 characters for the new password." };
  if (newPassword !== confirmPassword) return { ok: false, message: "The new password and its confirmation are not the same." };
  if (newPassword === currentPassword) return { ok: false, message: "Choose a password different from the current one." };
  return { ok: true, change: { currentPassword, newPassword, confirmPassword: newPassword } };
}

export interface FrontdeskHotel {
  id: string;
  name: string;
  description: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  phone: string;
  email: string;
  hasAddress: boolean;
}

/** The hotel property as Hotel Information shows it. */
export function hotelOf(p: Json): FrontdeskHotel {
  const text = (v: unknown) => (v == null ? "" : String(v));
  return {
    id: text(p.id), name: text(p.name), description: text(p.description), address1: text(p.addressLine1), address2: text(p.addressLine2),
    city: text(p.city), state: text(p.region), country: text(p.country), postalCode: text(p.postalCode), phone: text(p.contactPhone), email: text(p.contactEmail),
    hasAddress: Boolean(p.addressId),
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const asText = (v: unknown): string | undefined => (v === undefined || v === null ? "" : typeof v === "string" ? v.trim() : undefined);

/** What is asked of the core API to change about the hotel: its own details, and its address when any of that was given; or a sentence saying what is wrong. */
export function hotelChange(said: Json): { ok: true; property: Json; address: Json | undefined } | { ok: false; message: string } {
  const f = Object.fromEntries(["name", "description", "address1", "address2", "city", "state", "country", "postalCode", "phone", "email"].map((k) => [k, asText(said[k])]));
  const limits: [string, number, string][] = [["name", 200, "The hotel name"], ["description", 2000, "The description"], ["address1", 255, "The street address"], ["address2", 255, "The second address line"], ["city", 100, "The city"], ["state", 100, "The state or region"], ["country", 100, "The country"], ["postalCode", 20, "The postal code"], ["phone", 30, "The phone number"], ["email", 255, "The email"]];
  for (const [key, max, label] of limits) {
    if (f[key] === undefined) return { ok: false, message: `${label} couldn't be read.` };
    if (f[key]!.length > max) return { ok: false, message: `${label} can be up to ${max} characters.` };
  }
  if (!f.name) return { ok: false, message: "Give the hotel a name." };
  if (f.email && !EMAIL.test(f.email)) return { ok: false, message: "Give a valid email address, or leave it blank." };
  const anyAddress = [f.address1, f.address2, f.city, f.state, f.country, f.postalCode].some(Boolean);
  if (anyAddress && !f.address1) return { ok: false, message: "Give the street address." };
  return {
    ok: true,
    property: { name: f.name, description: f.description, contactPhone: f.phone, contactEmail: f.email },
    address: anyAddress ? { address1: f.address1, address2: f.address2, postalCode: f.postalCode, cityName: f.city, regionName: f.state, countryName: f.country } : undefined,
  };
}

const ROLE_NAME = /^[A-Z][A-Z0-9_]{1,80}$/;

/** A list of role names as the Users tab sends them, or undefined if it isn't one. */
export function roleNames(v: unknown): string[] | undefined {
  if (!Array.isArray(v) || v.length > 20 || !v.every((n) => typeof n === "string" && ROLE_NAME.test(n))) return undefined;
  return [...new Set(v as string[])];
}

/** What is asked of the core API to invite a person to the hotel's staff; or a sentence saying what is wrong. */
export function staffInvite(said: Json): { ok: true; invite: Json } | { ok: false; message: string } {
  const firstName = given(said.firstName, 100);
  const lastName = given(said.lastName, 100);
  const email = given(said.email, 255)?.toLowerCase();
  const phone = said.phone === undefined || said.phone === "" || said.phone === null ? "" : given(said.phone, 20);
  const roles = roleNames(said.roles);
  if (!firstName || !lastName) return { ok: false, message: "Give a first and last name." };
  if (!email || !EMAIL.test(email)) return { ok: false, message: "Give a valid email address." };
  if (phone === undefined) return { ok: false, message: "A phone number is up to 20 characters." };
  if (!roles || roles.length === 0) return { ok: false, message: "Choose at least one role." };
  return { ok: true, invite: { firstName, lastName, email, phone, roles } };
}

/** Level names the Roles tab may send. */
const LEVELS = new Set(["none", "view", "edit", "full"]);

/** The areas and levels of a role as the Roles tab sends them, or undefined if they aren't. */
export function roleLevels(v: unknown): Record<string, string> | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const entries = Object.entries(v as Record<string, unknown>);
  if (entries.length > 20 || !entries.every(([k, l]) => /^[a-z]{2,20}$/.test(k) && typeof l === "string" && LEVELS.has(l))) return undefined;
  return Object.fromEntries(entries) as Record<string, string>;
}

export const TASK_PRIORITIES: Record<string, string> = { low: "LOW", medium: "MEDIUM", high: "HIGH" };

/** Runs a change the core API may refuse for the state the thing is in (its own answer is a plain server error), and says so in the person's words. */
export async function orRefuse<T>(work: () => Promise<T>, refuse: (status: number, code: string, message: string) => Error, what: string): Promise<T> {
  try {
    return await work();
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status === 401 || status === 403 || status === 400) throw e;
    throw refuse(409, "CANNOT_CHANGE", `That ${what} can't be changed that way from where it stands.`);
  }
}

export const TASK_KINDS = new Set(["Housekeeping", "Guest Services"]);

/** What the core API is asked to make of a task typed at the desk, or undefined if it isn't a task. */
export function newTask(said: Json, propertyId: string) {
  const title = typeof said.title === "string" ? said.title.trim() : "";
  const description = typeof said.description === "string" ? said.description.trim() : "";
  const priority = TASK_PRIORITIES[String(said.priority)];
  const due = said.due === undefined || said.due === "" ? undefined : said.due;
  const room = said.room === undefined || said.room === "" ? undefined : typeof said.room === "string" ? said.room.trim() : null;
  const kind = said.kind === undefined || said.kind === "" ? undefined : said.kind;
  const assignee = said.assignee === undefined || said.assignee === "" ? undefined : said.assignee;
  if (!title || title.length > 120 || description.length > 500 || !priority || (due !== undefined && !isoDay(due))) return undefined;
  if (room === null || (room !== undefined && room.length > 20) || (kind !== undefined && !TASK_KINDS.has(String(kind)))) return undefined;
  if (assignee !== undefined && (typeof assignee !== "string" || !UUID.test(assignee))) return undefined;
  const metadata = { ...(room && { room }), ...(kind !== undefined && { kind }) };
  return {
    title, description, type: "TASK", priority, referenceType: "PROPERTY", referenceId: propertyId,
    ...(due && { dueDate: `${due}T23:59:59Z` }),
    ...(assignee && { assigneeId: assignee }),
    ...(Object.keys(metadata).length > 0 && { metadata }),
  };
}

export interface TaskRow {
  id: string;
  number: string;
  room: string;
  kind: string;
  title: string;
  description: string;
  due: string;
  assigneeId: string;
  assignee: string;
  priority: "low" | "medium" | "high";
  status: "Pending" | "In progress" | "Done" | "Cancelled";
  comments: number;
}

const taskStatus = (core: unknown): TaskRow["status"] => (core === "IN_PROGRESS" ? "In progress" : core === "RESOLVED" || core === "CLOSED" ? "Done" : core === "CANCELLED" ? "Cancelled" : "Pending");
const priorityOf = (core: unknown): TaskRow["priority"] => (core === "HIGH" || core === "CRITICAL" ? "high" : core === "LOW" ? "low" : "medium");

/** The property's tasks (tickets of type TASK that point at it): open ones first, the soonest due first. */
export function taskRows(tickets: Json[], propertyId: string): TaskRow[] {
  const rank = (t: TaskRow) => (t.status === "Done" || t.status === "Cancelled" ? 1 : 0);
  return (tickets ?? [])
    .filter((t) => t.type === "TASK" && String(t.referenceId) === propertyId)
    .map((t): TaskRow => ({
      id: String(t.id),
      number: String(t.ticketNumber ?? ""),
      room: String(t.metadata?.room ?? ""),
      kind: TASK_KINDS.has(t.metadata?.kind) ? t.metadata.kind : "Task",
      title: String(t.title ?? ""),
      description: String(t.description ?? ""),
      due: t.dueDate ? String(t.dueDate).slice(0, 10) : "",
      assigneeId: t.assigneeId ? String(t.assigneeId) : "",
      assignee: String(t.assigneeName ?? ""),
      priority: priorityOf(t.priority),
      status: taskStatus(t.status),
      comments: Number(t.commentCount ?? 0),
    }))
    .sort((a, b) => rank(a) - rank(b) || (a.due || "9999").localeCompare(b.due || "9999") || a.number.localeCompare(b.number, undefined, { numeric: true }));
}

const TASK_TO_CORE: Record<string, string> = { Pending: "OPEN", "In progress": "IN_PROGRESS", Done: "RESOLVED", Cancelled: "CANCELLED" };

/** A change to a task: what to set, as the calls the core API takes, or undefined if nothing valid was asked. */
export function taskChange(said: Json): { status?: string; priority?: string; assignee?: string | null } | undefined {
  const out: { status?: string; priority?: string; assignee?: string | null } = {};
  if (said.status !== undefined) {
    if (!TASK_TO_CORE[String(said.status)]) return undefined;
    out.status = TASK_TO_CORE[String(said.status)];
  }
  if (said.priority !== undefined) {
    if (!TASK_PRIORITIES[String(said.priority)]) return undefined;
    out.priority = TASK_PRIORITIES[String(said.priority)];
  }
  if (said.assignee !== undefined) {
    if (said.assignee === "" || said.assignee === null) out.assignee = null;
    else if (typeof said.assignee === "string" && UUID.test(said.assignee)) out.assignee = said.assignee;
    else return undefined;
  }
  return Object.keys(out).length ? out : undefined;
}

export function taskComments(list: Json[]) {
  return (list ?? [])
    .map((c) => ({ id: String(c.id), author: String(c.authorName ?? "Someone"), email: String(c.authorEmail ?? ""), text: String(c.content ?? ""), date: String(c.createdAt ?? "") }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface MaintenanceRow {
  id: string;
  number: string;
  title: string;
  description: string;
  room: string;
  roomId: string;
  priority: "low" | "medium" | "high";
  status: "Pending" | "On hold" | "In progress" | "Done" | "Cancelled";
  scheduled: string;
  assigneeId: string;
  assignee: string;
  completed: string;
  /** What the desk can do next to it, in the words of the route. */
  actions: ("assign" | "start" | "hold" | "complete" | "cancel")[];
  /** The room's out-of-service stretch for this job, when it has one: the first night and the day the room is back. */
  blockFrom?: string;
  blockTo?: string;
}

export interface RoomBlockRow {
  id: string;
  roomId: string;
  room: string;
  from: string;
  to: string;
  reason: string;
  notes: string;
  workOrderId: string;
}

/** The rooms that are, or will be, out of service. */
export function blockRows(list: Json[] | null | undefined): RoomBlockRow[] {
  return (list ?? [])
    .map((b) => ({ id: String(b.id), roomId: String(b.unitId ?? ""), room: String(b.room ?? ""), from: String(b.startsOn ?? ""), to: String(b.endsOn ?? ""), reason: String(b.reason ?? ""), notes: String(b.notes ?? ""), workOrderId: b.workOrderId ? String(b.workOrderId) : "" }))
    .sort((a, b) => a.from.localeCompare(b.from) || a.room.localeCompare(b.room, undefined, { numeric: true }));
}

/** A stretch of dates for a room to be out of service, from what was said, or undefined when it is not a real one (to is the day it is back). */
export function blockDates(said: Json): { from: string; to: string } | undefined {
  const { from, to } = said;
  return isoDay(from) && isoDay(to) && to > from ? { from, to } : undefined;
}

const WORK_STATUS: Record<string, [MaintenanceRow["status"], MaintenanceRow["actions"]]> = {
  // A job is made open, or assigned if it was given to someone; it can't be started until someone has it.
  DRAFT: ["Pending", ["cancel"]],
  OPEN: ["Pending", ["assign", "cancel"]],
  ASSIGNED: ["Pending", ["start", "complete", "cancel"]],
  ON_HOLD: ["On hold", ["start", "cancel"]],
  IN_PROGRESS: ["In progress", ["hold", "complete", "cancel"]],
  COMPLETED: ["Done", []],
  CANCELLED: ["Cancelled", []],
};

const blockOf = (w: Json, blocks: Json[]) => {
  const own = blocks.find((b) => b.workOrderId && String(b.workOrderId) === String(w.id));
  return own ? { blockFrom: String(own.startsOn), blockTo: String(own.endsOn) } : {};
};

/** The property's work orders, the open ones first, the soonest scheduled first. */
export function maintenanceRows(page: Json | Json[] | null, blocks: Json[] = []): MaintenanceRow[] {
  const list: Json[] = Array.isArray(page) ? page : (page?.content ?? []);
  const rank = (m: MaintenanceRow) => (m.status === "Done" || m.status === "Cancelled" ? 1 : 0);
  return list
    .map((w): MaintenanceRow => {
      const [status, actions] = WORK_STATUS[String(w.status)] ?? ["Pending", []];
      return {
        id: String(w.id),
        number: String(w.woNumber ?? ""),
        title: String(w.title ?? ""),
        description: String(w.description ?? ""),
        room: String(w.unitName ?? ""),
        roomId: w.unitId ? String(w.unitId) : "",
        priority: priorityOf(w.priority),
        status,
        scheduled: w.scheduledAt ? String(w.scheduledAt).slice(0, 10) : "",
        assigneeId: w.assignedToUserId ? String(w.assignedToUserId) : "",
        assignee: String(w.assignedToName ?? ""),
        completed: w.completedAt ? String(w.completedAt).slice(0, 10) : "",
        actions,
        ...blockOf(w, blocks),
      };
    })
    .sort((a, b) => rank(a) - rank(b) || (a.scheduled || "9999").localeCompare(b.scheduled || "9999") || a.number.localeCompare(b.number, undefined, { numeric: true }));
}

/** A work order typed at the desk, or undefined if it can't be made from what was said. */
export function newWorkOrder(said: Json, propertyId: string) {
  const title = typeof said.title === "string" ? said.title.trim() : "";
  const description = typeof said.description === "string" ? said.description.trim() : "";
  const priority = TASK_PRIORITIES[String(said.priority)];
  const room = said.room === undefined || said.room === "" ? undefined : said.room;
  const scheduled = said.scheduled === undefined || said.scheduled === "" ? undefined : said.scheduled;
  const assignee = said.assignee === undefined || said.assignee === "" ? undefined : said.assignee;
  if (!title || title.length > 120 || description.length > 1000 || !priority) return undefined;
  if (room !== undefined && (typeof room !== "string" || !UUID.test(room))) return undefined;
  if (scheduled !== undefined && !isoDay(scheduled)) return undefined;
  if (assignee !== undefined && (typeof assignee !== "string" || !UUID.test(assignee))) return undefined;
  return { title, description, priority, propertyId, ...(room && { unitId: room }), ...(scheduled && { scheduledAt: `${scheduled}T08:00:00Z` }), ...(assignee && { assignedToUserId: assignee }) };
}

export const SHIFT_KINDS: Record<string, string> = { Morning: "MORNING", Afternoon: "AFTERNOON", Evening: "EVENING" };
const hhmm = (v: unknown) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v) ? v.slice(0, 5) : null);

export interface ShiftRoster {
  from: string;
  to: string;
  people: { id: string; name: string; role: string }[];
  shifts: { id: string; userId: string; date: string; kind: "Morning" | "Afternoon" | "Evening"; start: string; end: string; notes: string }[];
}

export function shiftRoster(core: Json | null): ShiftRoster {
  const kindName = (k: string) => Object.keys(SHIFT_KINDS).find((n) => SHIFT_KINDS[n] === k) ?? "Morning";
  return {
    from: String(core?.from ?? ""),
    to: String(core?.to ?? ""),
    people: ((core?.people ?? []) as Json[]).map((p) => ({ id: String(p.userId), name: String(p.name ?? ""), role: String(p.role ?? "") })),
    shifts: ((core?.shifts ?? []) as Json[]).map((s) => ({
      id: String(s.id), userId: String(s.userId), date: String(s.date ?? "").slice(0, 10), kind: kindName(String(s.kind)) as ShiftRoster["shifts"][number]["kind"],
      start: String(s.start ?? "").slice(0, 5), end: String(s.end ?? "").slice(0, 5), notes: String(s.notes ?? ""),
    })),
  };
}

/** What the core API is asked to add or change, or undefined if the desk's words don't make a shift. Hours come as a pair or not at all. */
export function shiftInput(said: Json, many: boolean) {
  const kind = SHIFT_KINDS[String(said.kind)];
  const notes = typeof said.notes === "string" ? said.notes.trim() : "";
  const start = said.start === undefined || said.start === "" ? undefined : hhmm(said.start);
  const end = said.end === undefined || said.end === "" ? undefined : hhmm(said.end);
  if (!kind || notes.length > 255 || start === null || end === null || (start === undefined) !== (end === undefined) || (start !== undefined && start === end)) return undefined;
  const hours = { ...(start && { start }), ...(end && { end }), notes };
  if (!many) return { kind, ...hours };
  const first = said.from;
  if (typeof said.user !== "string" || !UUID.test(said.user) || !isoDay(first)) return undefined;
  const to = said.to === undefined || said.to === "" ? first : said.to;
  if (!isoDay(to) || to < first) return undefined;
  return { userId: said.user, from: first, to, kind, ...hours };
}

const isoDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z")) && new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value;
const nightsBetween = (from: string, to: string) => Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000);
const MAX_NIGHTS = 60;

/**
 * Elysium's cancellation policy, as its site states it: free up to 48 hours before check-in, charges afterwards. A booking records its own deadline
 * (check-in day 14:00 less 48 hours). After it, the core API keeps half of what was paid: its own rule for a late cancellation, used here so the
 * figure shown to the desk is the one recorded.
 */
export const CANCELLATION_POLICY = "Free until 48 hours before check-in";

/** How the hotel cancels: free until some hours before check-in, and after that a share of what was paid goes back. Elysium's own rule until it saves another. */
export interface CancellationRule {
  freeHours: number;
  /** Percent of what was paid that goes back on a late cancellation. */
  lateRefundPercent: number;
  /** The hour check-in opens (0 to 23); the free-cancellation deadline counts back from it. */
  checkInHour: number;
}
export const DEFAULT_CANCELLATION_RULE: CancellationRule = { freeHours: 48, lateRefundPercent: 50, checkInHour: 14 };

/** The rule as saved with the workspace; anything missing or out of range is the default. */
export function cancellationRuleOf(settings: Json | null | undefined): CancellationRule {
  const saved = settings?.cancellation as Json | undefined;
  const whole = (v: unknown, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : undefined);
  return {
    freeHours: whole(saved?.freeHours, 720) ?? DEFAULT_CANCELLATION_RULE.freeHours,
    lateRefundPercent: whole(saved?.lateRefundPercent, 100) ?? DEFAULT_CANCELLATION_RULE.lateRefundPercent,
    checkInHour: whole(saved?.checkInHour, 23) ?? DEFAULT_CANCELLATION_RULE.checkInHour,
  };
}
/** What is sent to save a rule; undefined if either figure isn't a whole number in range. */
export function cancellationRuleInput(said: Json): CancellationRule | undefined {
  const { freeHours, lateRefundPercent } = said;
  const checkInHour = said.checkInHour === undefined ? DEFAULT_CANCELLATION_RULE.checkInHour : said.checkInHour;
  if (!Number.isInteger(freeHours) || freeHours < 0 || freeHours > 720) return undefined;
  if (!Number.isInteger(lateRefundPercent) || lateRefundPercent < 0 || lateRefundPercent > 100) return undefined;
  if (!Number.isInteger(checkInHour) || checkInHour < 0 || checkInHour > 23) return undefined;
  return { freeHours, lateRefundPercent, checkInHour };
}
export const cancellationPolicyText = (rule: CancellationRule) => (rule.freeHours === 0 ? "Free until check-in" : `Free until ${rule.freeHours} hours before check-in`);
export const cancellationDeadline = (checkIn: string, rule: CancellationRule = DEFAULT_CANCELLATION_RULE): string => new Date(Date.parse(`${checkIn}T00:00:00Z`) + (rule.checkInHour - rule.freeHours) * 3_600_000).toISOString();

export interface CancellationOutcome {
  late: boolean;
  paid: number;
  refund: number;
  kept: number;
}
/** What cancelling now would do: whether it is late, and of what was paid, how much goes back and how much is kept. */
export function cancellationOutcome(booking: Json, now = new Date(), rule: CancellationRule = DEFAULT_CANCELLATION_RULE): CancellationOutcome {
  const late = !!booking.cancellationDeadline && now.getTime() > Date.parse(String(booking.cancellationDeadline));
  const paid = Math.max(0, Number(booking.amountPaid ?? 0));
  const refund = late ? Math.round(paid * rule.lateRefundPercent) / 100 : paid;
  return { late, paid, refund, kept: Math.round((paid - refund) * 100) / 100 };
}

/** Why a stay was cancelled, as the core API names it. */
export const CANCELLATION_REASONS = new Set(["GUEST_REQUEST", "HOST_CANCELLATION", "PAYMENT_FAILURE", "DOUBLE_BOOKING", "PROPERTY_UNAVAILABLE", "EMERGENCY", "WEATHER", "TRAVEL_RESTRICTIONS", "HEALTH_ISSUES", "POLICY_VIOLATION", "FRAUD", "OTHER"]);
/** A booking can be cancelled until the guest checks in. */
const CANCELLABLE = new Set(["DRAFT", "PENDING", "CONFIRMED"]);

/** A guest the desk took without an email address is kept under a stand-in address on this reserved domain, because the core API needs one for every guest; it is never shown or written to. */
const NO_EMAIL = /@guest\.invalid$/i;
export const realEmail = (value: unknown): string => (typeof value === "string" && value && !NO_EMAIL.test(value) ? value : "");
export const standInEmail = (phone: string): string => `phone-${phone.replace(/\D/g, "") || "none"}@guest.invalid`;

export interface NewBooking {
  checkIn: string;
  checkOut: string;
  /** The hour of arrival and of leaving, "HH:MM"; the hotel's usual times when the desk left them. */
  checkInTime: string;
  checkOutTime: string;
  rooms: { unitId: string; adults: number }[];
  guest: { firstName: string; lastName: string; email: string; phone: string; address: string; city: string; region: string; postalCode: string; country: string };
  specialRequests: string;
}

/** A new booking as sent from the form, checked; undefined if anything is missing or out of range. */
export function newBooking(input: Json | null, today = day(new Date())): NewBooking | undefined {
  if (!input || typeof input !== "object") return undefined;
  const { checkIn, checkOut, rooms, guest, specialRequests = "" } = input;
  if (!isoDay(checkIn) || !isoDay(checkOut) || checkIn < today) return undefined;
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1 || nights > MAX_NIGHTS) return undefined;
  if (!Array.isArray(rooms) || rooms.length < 1 || rooms.length > 10) return undefined;
  const picked = rooms.map((r: Json) => ({ unitId: r?.unitId, adults: r?.adults }));
  if (picked.some((r) => typeof r.unitId !== "string" || !UUID.test(r.unitId) || !Number.isInteger(r.adults) || r.adults < 1 || r.adults > 20)) return undefined;
  if (new Set(picked.map((r) => r.unitId)).size !== picked.length) return undefined;
  const text = (v: unknown, max: number) => (typeof v === "string" && v.trim().length > 0 && v.trim().length <= max ? v.trim() : undefined);
  const firstName = text(guest?.firstName, 100);
  const lastName = text(guest?.lastName, 100);
  // The email is optional; the phone number is how the desk reaches a guest, so it is required.
  const email = guest?.email === undefined || guest?.email === null || guest?.email === "" ? "" : text(guest.email, 255);
  const phone = text(guest?.phone, 20);
  // Where the guest lives is optional.
  const optional = (v: unknown, max: number) => (v === undefined || v === null || v === "" ? "" : text(v, max));
  const address = optional(guest?.address, 255);
  const city = optional(guest?.city, 100);
  const region = optional(guest?.region, 100);
  const postalCode = optional(guest?.postalCode, 20);
  const country = optional(guest?.country, 100);
  if (address === undefined || city === undefined || region === undefined || postalCode === undefined || country === undefined) return undefined;
  if (!firstName || !lastName || email === undefined || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || !phone) return undefined;
  const clock = (v: unknown, fallback: string) => (v === undefined || v === "" ? fallback : typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : undefined);
  const checkInTime = clock(input.checkInTime, "14:00");
  const checkOutTime = clock(input.checkOutTime, "12:00");
  if (!checkInTime || !checkOutTime) return undefined;
  if (typeof specialRequests !== "string" || specialRequests.length > 1000) return undefined;
  return { checkIn, checkOut, checkInTime, checkOutTime, rooms: picked as NewBooking["rooms"], guest: { firstName, lastName, email, phone, address, city, region, postalCode, country }, specialRequests: specialRequests.trim() };
}

/** Why a booking cannot be made as asked, in words for the person at the desk; undefined if it can. */
export function bookingProblem(booking: NewBooking, units: Json[], bookings: Json[], propertyId: string, rates: Json[] = []): string | undefined {
  for (const pick of booking.rooms) {
    const unit = units.find((u) => String(u.id) === pick.unitId);
    if (!unit || String(unit.propertyId) !== propertyId || !takesBookings(unit)) return "One of the rooms can't be booked.";
    const kind = units.find((k) => String(k.id) === String(unit.parentUnitId));
    const sleeps = Number(unit.maxGuests ?? kind?.maxGuests ?? 0);
    if (sleeps > 0 && pick.adults > sleeps) return `${unit.name ?? unit.code} sleeps ${sleeps}.`;
    if (isTaken(bookings, pick.unitId, booking.checkIn, booking.checkOut)) return `${unit.name ?? unit.code} is already booked in those dates.`;
    const nights = nightsBetween(booking.checkIn, booking.checkOut);
    const minStay = stayPrice(rates, { room: pick.unitId, kind: kind ? String(kind.id) : undefined }, 0, booking.checkIn, booking.checkOut).minStay;
    if (minStay > nights) return `${unit.name ?? unit.code} needs at least ${minStay} nights from ${booking.checkIn}.`;
  }
  return undefined;
}

/** What the core API is sent to make the booking: the booking, a stay in each room at that room's rate, and the guest. */
export function bookingPayload(booking: NewBooking, units: Json[], propertyId: string, guestId: string, rates: Json[] = [], rule: CancellationRule = DEFAULT_CANCELLATION_RULE): Json {
  const stays = booking.rooms.map((pick) => {
    const unit = units.find((u) => String(u.id) === pick.unitId)!;
    const kind = units.find((k) => String(k.id) === String(unit.parentUnitId));
    // Each night is priced by the rates; the stay carries their sum, and the average a night for display.
    const price = stayPrice(rates, { room: pick.unitId, kind: kind ? String(kind.id) : undefined }, Number(unit.basePrice ?? kind?.basePrice ?? 0), booking.checkIn, booking.checkOut);
    return { unitId: pick.unitId, checkInDate: booking.checkIn, checkOutDate: booking.checkOut, adults: pick.adults, ratePerNight: price.average, basePrice: price.total, currency: unit.currency ?? kind?.currency };
  });
  return {
    propertyId,
    guestId,
    checkInDate: booking.checkIn,
    checkOutDate: booking.checkOut,
    checkInTime: booking.checkInTime,
    checkOutTime: booking.checkOutTime,
    adults: booking.rooms.reduce((sum, r) => sum + r.adults, 0),
    status: "CONFIRMED",
    source: "DIRECT",
    currency: stays[0]?.currency,
    cancellationPolicy: cancellationPolicyText(rule),
    cancellationDeadline: cancellationDeadline(booking.checkIn, rule),
    ...(booking.specialRequests && { specialRequests: booking.specialRequests }),
    units: stays,
    guests: [{ userId: guestId, guestType: "PRIMARY", primaryGuest: true, firstName: booking.guest.firstName, lastName: booking.guest.lastName, ...(booking.guest.email && { email: booking.guest.email }), ...(booking.guest.phone && { phone: booking.guest.phone }) }],
  };
}

const PAYMENT_STATUSES: Record<string, string> = { PENDING: "Not paid", PARTIAL: "Part paid", PAID: "Paid", REFUND_PENDING: "Refund pending", PARTIALLY_REFUNDED: "Part refunded", REFUNDED: "Refunded", FAILED: "Payment failed", CANCELLED: "Payment cancelled" };
const dayRange = (from?: string, to?: string) => (from && to ? `${long(from)} - ${long(to)}` : "");

/** When something really happened, as the desk reads it ("23 Dec 2026, 14:32"); empty if it hasn't. The hotel's clock is UTC (Ghana). */
export const clockTime = (value: unknown): string => {
  const at = typeof value === "string" || typeof value === "number" ? new Date(value) : undefined;
  return at && !Number.isNaN(at.getTime()) ? at.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" }) : "";
};

export interface FrontdeskBookingDetail {
  /** The core API's id, for actions. */
  id: string;
  number: string;
  confirmationCode: string;
  status: FrontdeskBooking["status"];
  guest: { firstName: string; lastName: string; email: string; phone: string };
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  source: string;
  specialRequests: string;
  internalNotes: string;
  cancellationPolicy: string;
  payment: { status: string; lines: { label: string; amount: string }[]; total: string; paid: string; balance: string; owing: boolean };
  stays: { id: string; room: string; roomType: string; dates: string; nights: number; adults: number; children: number; rate: string; status: string; arrived: string; left: string; moveTo: { id: string; name: string; roomType: string }[] }[];
  /** Whether the guest has an email address, for the emails the desk can send. */
  canEmail: boolean;
  /** Set while the booking can still be cancelled: what cancelling now would do under the policy. */
  cancellation?: { policy: string; deadline: string; late: boolean; hasPaid: boolean; paid: string; refund: string; kept: string };
}

/** One booking, as its page shows it: the guest, the dates, what is owed and paid, and a stay in each room with the type of room. */
export function bookingDetail(booking: Json, guests: Json[], stays: Json[], propertyUnits: Json[], bookings: Json[] = [], now = new Date(), rule: CancellationRule = DEFAULT_CANCELLATION_RULE): FrontdeskBookingDetail {
  const currency = booking.currency;
  const amount = (value: unknown) => money(currency, Number(value ?? 0));
  const primary = guests.find((g) => g.primaryGuest) ?? guests[0];
  const [first = "", ...rest] = String(booking.guestName ?? "").split(" ");
  const typeOf = (unitId: unknown) => {
    const unit = propertyUnits.find((u) => String(u.id) === String(unitId));
    const kind = propertyUnits.find((k) => String(k.id) === String(unit?.parentUnitId));
    return kind?.unitType === "ROOM_TYPE" ? String(kind.name) : "";
  };
  // Only what applies is listed: a booking with no fees or discount does not show rows of zero.
  const optional = (label: string, value: unknown) => (Number(value ?? 0) > 0 ? [{ label, amount: amount(value) }] : []);
  const [row] = bookingRows([booking]);
  // A stay that has not started can move to a room of the property that is free in its dates (the other bookings, not this one, are what could clash).
  const others = bookings.filter((b) => String(b.id) !== String(booking.id));
  const kindName = (u: Json) => {
    const kind = propertyUnits.find((k) => String(k.id) === String(u.parentUnitId));
    return kind?.unitType === "ROOM_TYPE" ? String(kind.name) : "";
  };
  const movable = (u: Json) => ["PENDING", "CONFIRMED"].includes(String(u.status));
  const outcome = CANCELLABLE.has(String(booking.status)) ? cancellationOutcome(booking, now, rule) : undefined;
  return {
    id: String(booking.id),
    number: String(booking.bookingNumber ?? booking.id),
    confirmationCode: String(booking.confirmationCode ?? ""),
    status: row.status,
    guest: {
      firstName: primary?.firstName ?? first,
      lastName: primary?.lastName ?? rest.join(" "),
      email: realEmail(primary?.email ?? booking.guestEmail),
      phone: primary?.phone ?? "",
    },
    checkIn: booking.checkInDate ? long(booking.checkInDate) : "",
    checkOut: booking.checkOutDate ? long(booking.checkOutDate) : "",
    nights: Number(booking.nights ?? 0),
    adults: Number(booking.adults ?? 0),
    children: Number(booking.children ?? 0),
    source: row.source,
    specialRequests: booking.specialRequests ?? "",
    internalNotes: booking.internalNotes ?? "",
    cancellationPolicy: booking.cancellationPolicy ?? "",
    payment: {
      status: PAYMENT_STATUSES[String(booking.paymentStatus)] ?? "",
      lines: [
        { label: `Rooms (${Number(booking.nights ?? 0)} night${Number(booking.nights ?? 0) === 1 ? "" : "s"})`, amount: amount(booking.basePrice) },
        ...optional("Add-ons", booking.addOnsTotal),
        ...optional("Cleaning fee", booking.cleaningFee),
        ...optional("Service fee", booking.serviceFee),
        ...optional("Taxes", booking.taxAmount),
        ...(Number(booking.discountAmount ?? 0) > 0 ? [{ label: booking.discountCode ? `Discount (${booking.discountCode})` : "Discount", amount: "-" + amount(booking.discountAmount) }] : []),
      ],
      total: amount(booking.totalAmount),
      paid: amount(booking.amountPaid),
      balance: amount(booking.balanceDue ?? Number(booking.totalAmount ?? 0) - Number(booking.amountPaid ?? 0)),
      owing: Number(booking.balanceDue ?? 0) > 0,
    },
    canEmail: !!realEmail(primary?.email ?? booking.guestEmail),
    ...(outcome && {
      cancellation: {
        policy: booking.cancellationPolicy ?? "",
        deadline: booking.cancellationDeadline ? new Date(booking.cancellationDeadline).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "",
        late: outcome.late,
        hasPaid: outcome.paid > 0,
        paid: amount(outcome.paid),
        refund: amount(outcome.refund),
        kept: amount(outcome.kept),
      },
    }),
    stays: stays.map((u) => ({
      id: String(u.id),
      moveTo: movable(u)
        ? propertyUnits
            .filter((r) => takesBookings(r) && String(r.id) !== String(u.unitId) && !isTaken(others, String(r.id), String(u.checkInDate), String(u.checkOutDate)))
            .map((r) => ({ id: String(r.id), name: String(r.name ?? r.code), roomType: kindName(r) }))
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
        : [],
      room: String(u.unitName ?? u.unitCode ?? ""),
      roomType: typeOf(u.unitId),
      dates: dayRange(u.checkInDate, u.checkOutDate),
      nights: Number(u.nights ?? 0),
      adults: Number(u.adults ?? 0),
      children: Number(u.children ?? 0),
      rate: u.ratePerNight != null ? `${money(u.currency ?? currency, Number(u.ratePerNight))} a night` : "",
      status: words(String(u.status ?? "")),
      arrived: clockTime(u.actualCheckInTime),
      left: clockTime(u.actualCheckOutTime),
    })),
  };
}

export interface GuestPerson {
  id: string;
  name: string;
  email: string;
  phone: string;
}

/** The people who have stayed or will stay at the property, one line each: name, phone and email, and nothing about their bookings. */
export function guestDirectory(bookings: Json[]): GuestPerson[] {
  const byId = new Map<string, GuestPerson>();
  // Newest booking first, so the most recent phone and email win.
  for (const b of [...bookings].sort((x, y) => String(y.checkInDate).localeCompare(String(x.checkInDate)))) {
    const id = String(b.guestId ?? "");
    if (!id) continue;
    const guests: Json[] = b.guests ?? [];
    const primary = guests.find((g) => g.primaryGuest) ?? guests[0];
    const seen = byId.get(id) ?? { id, name: "", email: "", phone: "" };
    byId.set(id, {
      id,
      name: seen.name || String(b.guestName ?? primary?.fullName ?? "").trim(),
      email: seen.email || realEmail(b.guestEmail ?? primary?.email),
      phone: seen.phone || String(b.guestPhone ?? primary?.phone ?? "").trim(),
    });
  }
  return [...byId.values()].filter((g) => g.name).sort((a, b) => a.name.localeCompare(b.name));
}

export interface FrontdeskGuest {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  /** What was asked for on the stay shown. */
  comment: string;
  /** The stay that matters now: the one in house, else the next one to come, else the last one. */
  stay: { bookingId: string; number: string; status: FrontdeskBooking["status"]; checkIn: string; checkOut: string; nights: number; source: string; room: string; roomType: string; arrived: string; left: string };
  payment: FrontdeskBookingDetail["payment"];
  bookings: (FrontdeskBooking & { bookedOn: string; guests: number })[];
}

/** One guest of the property, from their bookings (`bookings` are theirs only) and their account, if it could be read. */
export function guestDetail(id: string, bookings: Json[], propertyUnits: Json[], account: Json | undefined, today = day(new Date()), place?: Json): FrontdeskGuest {
  const latestFirst = [...bookings].sort((a, b) => String(b.checkInDate).localeCompare(String(a.checkInDate)));
  const coming = latestFirst.filter((b) => ["PENDING", "CONFIRMED", "DRAFT"].includes(String(b.status)) && String(b.checkOutDate) >= today);
  const booking = latestFirst.find((b) => b.status === "CHECKED_IN") ?? coming[coming.length - 1] ?? latestFirst[0];
  const stays: Json[] = booking.units ?? [];
  const detail = bookingDetail(booking, booking.guests ?? [], stays, propertyUnits);
  const [row] = bookingRows([booking], today, propertyUnits);
  const rows = bookingRows(latestFirst, today, propertyUnits);
  const { firstName, lastName, email, phone } = detail.guest;
  const str = (v: unknown) => (v == null ? "" : String(v).trim());
  return {
    id,
    name: `${firstName} ${lastName}`.trim() || row.name,
    firstName,
    lastName,
    email: realEmail(email) || realEmail(account?.email),
    phone: phone || String(account?.phoneNumber ?? ""),
      // The saved address, part by part when it could be read; else the one-line summary the account carries.
    address: place ? [place.address1, place.address2].map(str).filter(Boolean).join(", ") : String(account?.addressSummary ?? ""),
    city: str(place?.cityName),
    region: str(place?.regionName),
    postalCode: str(place?.postalCode),
    country: str(place?.countryName),
    comment: detail.specialRequests,
    stay: {
      bookingId: row.bookingId,
      number: row.id,
      status: row.status,
      checkIn: detail.checkIn,
      checkOut: detail.checkOut,
      nights: detail.nights,
      source: row.source,
      room: stays.map((u) => u.unitName ?? u.unitCode).filter(Boolean).join(", "),
      roomType: row.roomTypes.join(", "),
      arrived: detail.stays.map((s) => s.arrived).filter(Boolean)[0] ?? "",
      left: detail.stays.map((s) => s.left).filter(Boolean).slice(-1)[0] ?? "",
    },
    payment: detail.payment,
    bookings: rows.map((r, i) => ({ ...r, bookedOn: String(latestFirst[i].createdAt ?? "").slice(0, 10), guests: Number(latestFirst[i].adults ?? 0) + Number(latestFirst[i].children ?? 0) })),
  };
}

export interface FrontdeskRoomType {
  id: string;
  name: string;
  rate: string;
  maxGuests: number;
  bed: string;
}

/** The property's room types, including any with no rooms yet: what a new room can be. */
export function roomTypes(units: Json[]): FrontdeskRoomType[] {
  return units
    .filter((u) => u.unitType === "ROOM_TYPE" && u.active !== false)
    .map((k) => {
      const [bed] = Object.entries((k.bedConfiguration ?? {}) as Record<string, number>);
      return { id: String(k.id), name: String(k.name ?? k.code), rate: `${money(k.currency, Number(k.basePrice ?? 0))} a night`, maxGuests: Number(k.maxGuests ?? 0), bed: bed ? `${bed[1] > 1 ? `${bed[1]} x ` : ""}${bed[0]}` : "" };
    })
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/** A new room of a type, as the core API files it: the type's rate, guests and bed, and a code made from its name that no other unit has. */
export function newRoom(propertyId: string, kind: Json, units: Json[], name: string, floor: number | undefined, status: "AVAILABLE" | "MAINTENANCE"): Json {
  const like = units.find((u) => String(u.parentUnitId) === String(kind.id));
  const taken = new Set(units.map((u) => String(u.code).toUpperCase()));
  const stem = name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 45) || "ROOM";
  let code = stem;
  for (let n = 2; taken.has(code); n++) code = `${stem}-${n}`;
  return {
    propertyId,
    parentUnitId: String(kind.id),
    code,
    name,
    unitType: like?.unitType ?? "ROOM",
    status,
    ...(floor !== undefined && { floorNumber: floor }),
    basePrice: kind.basePrice,
    currency: kind.currency,
    maxGuests: kind.maxGuests,
    bedConfiguration: kind.bedConfiguration,
    ...(like?.bedrooms != null && { bedrooms: like.bedrooms }),
    ...(like?.bathrooms != null && { bathrooms: like.bathrooms }),
  };
}


export interface FrontdeskKindRow {
  id: string;
  name: string;
  /** Rooms filed under the type. */
  rooms: number;
  rate: number;
  currency: string;
  maxGuests: number;
}

/** The property's room types with how many rooms each holds, for the Room type tab. */
export function kindRows(units: Json[]): FrontdeskKindRow[] {
  return units
    .filter((u) => u.unitType === "ROOM_TYPE" && u.active !== false)
    .map((k) => ({ id: String(k.id), name: String(k.name ?? k.code), rooms: units.filter((u) => String(u.parentUnitId) === String(k.id) && u.active !== false).length, rate: Number(k.basePrice ?? 0), currency: String(k.currency ?? ""), maxGuests: Number(k.maxGuests ?? 0) }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/** What the core API is asked to make of a new room type; or a sentence saying what is wrong. */
export function newKind(propertyId: string, said: Json, units: Json[]): { ok: true; unit: Json } | { ok: false; message: string } {
  const name = typeof said.name === "string" ? said.name.trim().replace(/\s+/g, " ") : "";
  const rate = Number(said.rate);
  const guests = Number(said.maxGuests);
  if (!name || name.length > 150) return { ok: false, message: "Give the room type a name of up to 150 characters." };
  if (!Number.isFinite(rate) || rate <= 0 || rate > 10_000_000) return { ok: false, message: "Give the rate a night, more than zero." };
  if (!Number.isInteger(guests) || guests < 1 || guests > 50) return { ok: false, message: "Give how many guests it sleeps, 1 to 50." };
  if (units.some((u) => u.unitType === "ROOM_TYPE" && u.active !== false && String(u.name).toLowerCase() === name.toLowerCase())) return { ok: false, message: `There is already a room type called ${name}.` };
  const taken = new Set(units.map((u) => String(u.code).toUpperCase()));
  const stem = name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 45) || "TYPE";
  let code = stem;
  for (let n = 2; taken.has(code); n++) code = `${stem}-${n}`;
  const currency = String(units.find((u) => u.unitType === "ROOM_TYPE" && u.currency)?.currency ?? "GHS");
  return { ok: true, unit: { propertyId, code, name, unitType: "ROOM_TYPE", status: "AVAILABLE", basePrice: rate, currency, priceUnit: "NIGHT", maxGuests: guests } };
}

const WEEKDAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

export interface FrontdeskRateRow {
  id: string;
  name: string;
  /** The room type it is for, or empty for every room. */
  kind: string;
  kindName: string;
  from: string;
  to: string;
  days: string[];
  price: number;
  currency: string;
  minStay: number;
  priority: number;
  active: boolean;
  /** Whether the desk prices from it: only nightly rates do. */
  nightly: boolean;
}

/** The rates as the Rate tab lists them. */
export function rateRows(rates: Json[], units: Json[]): FrontdeskRateRow[] {
  const names = new Map(units.map((u) => [String(u.id), String(u.name ?? u.code)]));
  return rates
    .map((r) => ({
      id: String(r.id), name: String(r.name ?? ""), kind: r.unitId ? String(r.unitId) : "", kindName: r.unitId ? names.get(String(r.unitId)) ?? String(r.unitName ?? "") : "All rooms",
      from: String(r.startDate ?? "").slice(0, 10), to: String(r.endDate ?? "").slice(0, 10), days: WEEKDAYS.filter((d) => ((r.applicableDays ?? []) as string[]).includes(d)),
      price: Number(r.price ?? 0), currency: String(r.currency ?? ""), minStay: Number(r.minStayNights ?? 0) > 1 ? Number(r.minStayNights) : 0, priority: Number(r.priority ?? 0), active: r.active !== false,
      nightly: !r.priceUnit || String(r.priceUnit).toLowerCase() === "per_night",
    }))
    .sort((a, b) => a.kindName.localeCompare(b.kindName) || b.from.localeCompare(a.from));
}

/** What the core API is asked to keep of a rate typed at the desk; or a sentence saying what is wrong. */
export function rateInput(propertyId: string, said: Json, units: Json[]): { ok: true; rate: Json } | { ok: false; message: string } {
  const name = typeof said.name === "string" ? said.name.trim() : "";
  const price = Number(said.price);
  const kind = said.kind === undefined || said.kind === "" || said.kind === null ? undefined : String(said.kind);
  const days = Array.isArray(said.days) ? (said.days as unknown[]) : undefined;
  const minStay = said.minStay === undefined || said.minStay === "" || said.minStay === null ? 1 : Number(said.minStay);
  const priority = said.priority === undefined || said.priority === "" ? 0 : Number(said.priority);
  if (!name || name.length > 100) return { ok: false, message: "Give the rate a name of up to 100 characters." };
  if (!isoDay(said.from) || !isoDay(said.to)) return { ok: false, message: "Choose the first and last day of the rate." };
  if (said.to < said.from) return { ok: false, message: "The last day can't be before the first." };
  if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) return { ok: false, message: "Give a price a night, more than zero." };
  if (kind !== undefined && !units.some((u) => String(u.id) === kind && u.unitType === "ROOM_TYPE")) return { ok: false, message: "That room type doesn't exist." };
  if (!days || !days.every((d) => typeof d === "string" && WEEKDAYS.includes(d))) return { ok: false, message: "The days couldn't be read." };
  if (!Number.isInteger(minStay) || minStay < 1 || minStay > 60) return { ok: false, message: "The minimum stay is 1 to 60 nights." };
  if (!Number.isInteger(priority) || priority < 0 || priority > 100) return { ok: false, message: "The priority is a whole number from 0 to 100." };
  const currency = String(units.find((u) => u.unitType === "ROOM_TYPE" && u.currency)?.currency ?? "GHS");
  return {
    ok: true,
    rate: { propertyId, ...(kind && { unitId: kind }), name, startDate: `${said.from}T00:00:00Z`, endDate: `${said.to}T00:00:00Z`, applicableDays: [...new Set(days as string[])], price, currency, priceUnit: "per_night", minStayNights: minStay, priority, active: said.active !== false },
  };
}

/** The wording of the cancellation policy before anyone edits it: what the desk actually does (see CANCELLATION_POLICY). */
export const DEFAULT_POLICY_SECTIONS = [
  { title: "Free cancellation", body: "You can cancel free of charge until 48 hours before check-in. Anything you have paid is refunded in full." },
  { title: "Late cancellation", body: "If you cancel less than 48 hours before check-in, half of what you have paid is refunded and the rest is kept." },
];

/** The policy page as the desk shows it: what is saved, or the wording above if nothing is. */
export function policyPage(page: Json | undefined | null): { saved: boolean; sections: { title: string; body: string }[] } {
  const sections = ((page?.sections ?? []) as Json[]).map((x) => ({ title: String(x.title ?? ""), body: String(x.body ?? "") }));
  return sections.length ? { saved: true, sections } : { saved: false, sections: DEFAULT_POLICY_SECTIONS };
}

/** What is sent to keep the policy page; or undefined if it is not a list of titled sections. */
export function policyInput(said: Json): { sections: { title: string; body: string }[] } | undefined {
  if (!Array.isArray(said.sections) || said.sections.length < 1 || said.sections.length > 20) return undefined;
  const sections = said.sections.map((x: Json) => ({ title: typeof x?.title === "string" ? x.title.trim() : "", body: typeof x?.body === "string" ? x.body.trim() : "" }));
  if (sections.some((x) => !x.title || !x.body || x.title.length > 150 || x.body.length > 20_000)) return undefined;
  return { sections };
}

// ==================== LOYALTY ====================

const points = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "point" : "points"}`;

export interface LoyaltyView {
  /** False until an administrator has saved the programme. */
  set: boolean;
  active: boolean;
  name: string;
  earningText: string;
  terms: string;
  currency: string;
  perCurrency: number | null;
  minSpend: number | null;
  cap: number | null;
  /** The earning rule in a sentence, worked out from the numbers above. */
  earningLine: string;
  tiers: { id: string; name: string; threshold: number; multiplier: number; perks: string }[];
  rewards: { id: string; name: string; cost: number; worth: number | null; worthText: string; redeemed: number; freeNight: boolean; expiresOn: string }[];
  stats: { members: number; issued: number; redeemed: number; popular: string };
}

/** The hotel's one loyalty programme as the desk shows it, from the core API's view of it. */
export function loyaltyView(core: Json | null | undefined): LoyaltyView {
  const earn: Json = core?.earn ?? {};
  const currency = String(earn.currency ?? "GHS");
  const perCurrency = earn.pointsPerCurrency === null || earn.pointsPerCurrency === undefined ? null : Number(earn.pointsPerCurrency);
  const minSpend = earn.minSpend === null || earn.minSpend === undefined ? null : Number(earn.minSpend);
  const cap = earn.maxPoints === null || earn.maxPoints === undefined ? null : Number(earn.maxPoints);
  const line = perCurrency && perCurrency > 0
    ? `${points(perCurrency)} for every ${money(currency, 1).replace(/\.00$/, "")} paid for a stay${minSpend ? `, on stays of ${money(currency, minSpend)} or more` : ""}${cap ? `, up to ${points(cap)} a stay` : ""}.`
    : "";
  const stats: Json = core?.stats ?? {};
  return {
    set: core?.set === true,
    active: core?.active === true,
    name: String(core?.name ?? ""),
    earningText: String(core?.earningText ?? ""),
    terms: String(core?.terms ?? ""),
    currency,
    perCurrency,
    minSpend,
    cap,
    earningLine: line,
    tiers: ((core?.tiers ?? []) as Json[]).map((t) => ({ id: String(t.id), name: String(t.name ?? ""), threshold: Number(t.threshold ?? 0), multiplier: Number(t.multiplier ?? 1), perks: String(t.perks ?? "") })),
    rewards: ((core?.rewards ?? []) as Json[]).map((r) => ({
      id: String(r.id),
      name: String(r.name ?? ""),
      cost: Number(r.pointsCost ?? 0),
      worth: r.value === null || r.value === undefined ? null : Number(r.value),
      worthText: r.freeNight === true ? "One free night" : r.value === null || r.value === undefined ? "No discount" : `${money(String(r.currency ?? currency), r.value)} off`,
      redeemed: Number(r.redeemed ?? 0),
      freeNight: r.freeNight === true,
      expiresOn: typeof r.expiresOn === "string" ? r.expiresOn : "",
    })),
    stats: { members: Number(stats.members ?? 0), issued: Number(stats.pointsIssued ?? 0), redeemed: Number(stats.pointsRedeemed ?? 0), popular: String(stats.mostPopularReward ?? "") },
  };
}

const whole = (value: unknown) => (typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN);
const optionalNumber = (value: unknown) => (value === undefined || value === null || value === "" ? null : Number(value));

/** What the core API is asked to keep of the programme typed at the desk; or a sentence saying what is wrong. */
export function loyaltyInput(said: Json): { ok: true; program: Json } | { ok: false; message: string } {
  const name = typeof said.name === "string" ? said.name.trim() : "";
  if (!name || name.length > 200) return { ok: false, message: "Give the programme a name of up to 200 characters." };
  const earningText = typeof said.earningText === "string" ? said.earningText.trim() : "";
  const terms = typeof said.terms === "string" ? said.terms.trim() : "";
  if (earningText.length > 1000) return { ok: false, message: "The earning points text is up to 1,000 characters." };
  if (terms.length > 5000) return { ok: false, message: "The terms are up to 5,000 characters." };
  const perCurrency = optionalNumber(said.perCurrency);
  const minSpend = optionalNumber(said.minSpend);
  const cap = optionalNumber(said.cap);
  const active = said.active === true;
  if (perCurrency === null || !Number.isFinite(perCurrency) || perCurrency < 0 || perCurrency > 1000) return { ok: false, message: "Say how many points each cedi spent earns." };
  if (active && perCurrency === 0) return { ok: false, message: "Say how many points each cedi spent earns, or switch the programme off." };
  if (minSpend !== null && (!Number.isFinite(minSpend) || minSpend < 0)) return { ok: false, message: "The minimum spend can't be negative." };
  if (cap !== null && (!Number.isInteger(cap) || cap < 0)) return { ok: false, message: "The most points a stay earns is a whole number." };
  if (!Array.isArray(said.tiers) || !Array.isArray(said.rewards) || said.tiers.length > 20 || said.rewards.length > 50) return { ok: false, message: "The tiers and rewards couldn't be read." };
  const tiers: Json[] = [];
  for (const t of said.tiers as Json[]) {
    const tierName = typeof t?.name === "string" ? t.name.trim() : "";
    const threshold = whole(t?.threshold);
    const multiplier = t?.multiplier === undefined || t?.multiplier === "" || t?.multiplier === null ? 1 : Number(t.multiplier);
    const perks = typeof t?.perks === "string" ? t.perks.trim() : "";
    if (!tierName || tierName.length > 200) return { ok: false, message: "Each tier needs a name." };
    if (!Number.isInteger(threshold) || threshold < 0) return { ok: false, message: `${tierName} needs the points it takes to reach it, a whole number from 0.` };
    if (!Number.isFinite(multiplier) || multiplier < 1 || multiplier > 20) return { ok: false, message: `${tierName}: the points multiplier is 1 or more.` };
    if (perks.length > 500) return { ok: false, message: `${tierName}: the perks are up to 500 characters.` };
    if (t?.id !== undefined && t.id !== "" && (typeof t.id !== "string" || !UUID.test(t.id))) return { ok: false, message: "The tiers couldn't be read." };
    tiers.push({ ...(t?.id ? { id: t.id } : {}), name: tierName, threshold, multiplier, perks });
  }
  if (new Set(tiers.map((t) => t.threshold)).size !== tiers.length) return { ok: false, message: "Two tiers need the same number of points." };
  if (new Set(tiers.map((t) => String(t.name).toLowerCase())).size !== tiers.length) return { ok: false, message: "Two tiers have the same name." };
  const rewards: Json[] = [];
  for (const r of said.rewards as Json[]) {
    const rewardName = typeof r?.name === "string" ? r.name.trim() : "";
    const cost = whole(r?.cost);
    const worth = optionalNumber(r?.worth);
    if (!rewardName || rewardName.length > 200) return { ok: false, message: "Each reward needs a name." };
    if (!Number.isInteger(cost) || cost < 1) return { ok: false, message: `${rewardName} needs a points cost of 1 or more.` };
    if (worth !== null && (!Number.isFinite(worth) || worth < 0 || worth > 10_000_000)) return { ok: false, message: `${rewardName}: what it takes off the bill can't be negative.` };
    if (r?.id !== undefined && r.id !== "" && (typeof r.id !== "string" || !UUID.test(r.id))) return { ok: false, message: "The rewards couldn't be read." };
    const freeNight = r?.freeNight === true;
    if (freeNight && worth) return { ok: false, message: `${rewardName} is a free night, so it can't also take an amount off the bill.` };
    const expiresOn = r?.expiresOn === undefined || r.expiresOn === null || r.expiresOn === "" ? null : r.expiresOn;
    if (expiresOn !== null && !isoDay(expiresOn)) return { ok: false, message: `${rewardName}: give the last day it is offered as a date.` };
    rewards.push({ ...(r?.id ? { id: r.id } : {}), name: rewardName, pointsCost: cost, value: freeNight ? null : worth, freeNight, expiresOn });
  }
  const currency = typeof said.currency === "string" && /^[A-Za-z]{3}$/.test(said.currency) ? said.currency.toUpperCase() : "GHS";
  return {
    ok: true,
    program: {
      name,
      earningText,
      terms,
      active,
      earn: { pointsPerCurrency: perCurrency, minSpend, maxPoints: cap, currency },
      tiers: tiers.map((t) => ({ ...(t.id ? { id: t.id } : {}), name: t.name, threshold: t.threshold, multiplier: t.multiplier, perks: t.perks })),
      rewards: rewards.map((r) => ({ ...(r.id ? { id: r.id } : {}), name: r.name, pointsCost: r.pointsCost, value: r.value, freeNight: r.freeNight, expiresOn: r.expiresOn })),
    },
  };
}

export interface LoyaltyMember {
  id: string;
  name: string;
  email: string;
  tier: string;
  points: number;
  lifetime: number;
  status: string;
}

export function memberRows(core: Json[]): LoyaltyMember[] {
  return core.map((m) => ({ id: String(m.id), name: String(m.name ?? ""), email: realEmail(m.email), tier: String(m.tier ?? "-"), points: Number(m.points ?? 0), lifetime: Number(m.lifetime ?? 0), status: words(String(m.status ?? "ACTIVE")) }));
}

export interface BookingLoyalty {
  bookingId: string;
  guest: string;
  programOn: boolean;
  member: boolean;
  points: number;
  lifetime: number;
  tier: string;
  nextTier: string;
  toNextTier: number | null;
  willEarn: number;
  earned: boolean;
  rewards: { id: string; name: string; cost: number; worthText: string; canUse: boolean; why: string }[];
}

/** What a booking's guest has with the programme and what they could spend now. */
export function bookingLoyalty(core: Json): BookingLoyalty {
  const currency = String(core.currency ?? "GHS");
  return {
    bookingId: String(core.bookingId),
    guest: String(core.guest ?? ""),
    programOn: core.programOn === true,
    member: core.member === true,
    points: Number(core.points ?? 0),
    lifetime: Number(core.lifetime ?? 0),
    tier: String(core.tier ?? ""),
    nextTier: String(core.nextTier ?? ""),
    toNextTier: core.toNextTier === null || core.toNextTier === undefined ? null : Number(core.toNextTier),
    willEarn: Number(core.willEarn ?? 0),
    earned: core.earned === true,
    rewards: ((core.rewards ?? []) as Json[]).map((r) => ({
      id: String(r.id),
      name: String(r.name ?? ""),
      cost: Number(r.pointsCost ?? 0),
      worthText: r.freeNight === true ? "One free night" : r.value === null || r.value === undefined ? "No discount" : `${money(currency, r.value)} off`,
      canUse: r.canUse === true,
      why: String(r.why ?? ""),
    })),
  };
}

// ==================== ATTENDANCE ====================

export interface AttendanceRow {
  id: string;
  userId: string;
  staffId: string;
  name: string;
  email: string;
  role: string;
  /** The day, ISO, for sorting and the date filter. */
  day: string;
  date: string;
  checkIn: string;
  checkOut: string;
  stayTime: string;
  status: "Working" | "Not closed" | "Check Out" | "Absent" | "On leave" | "Late" | "Half day" | "Present";
  source: string;
  notes: string;
}

const clock = (iso: unknown) => (typeof iso === "string" && iso ? new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "--");
const hoursMinutes = (minutes: unknown) => (typeof minutes === "number" && minutes >= 0 ? `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m` : "--");

/** Attendance as the desk lists it: a stretch still open reads Working, a closed one Check Out, a day recorded as a whole reads as what it was. */
export function attendanceRows(page: Json | null | undefined, today = day(new Date())): { truncated: boolean; rows: AttendanceRow[] } {
  const rows = ((page?.rows ?? []) as Json[]).map((r): AttendanceRow => {
    // A stretch still open on a day gone by was never closed: the person is not "working" now.
    const open = Boolean(r.clockIn && !r.clockOut);
    const worked = open ? (String(r.date) < today ? "Not closed" : "Working") : r.clockIn ? "Check Out" : words(String(r.status ?? "PRESENT"));
    const number = String(r.number ?? "");
    return {
      id: String(r.id),
      userId: String(r.userId),
      staffId: number || String(r.userId).slice(0, 8),
      name: String(r.name ?? ""),
      email: String(r.email ?? ""),
      role: String(r.role ?? ""),
      day: String(r.date),
      date: long(String(r.date)),
      checkIn: clock(r.clockIn),
      checkOut: r.clockOut ? clock(r.clockOut) : "--",
      stayTime: r.clockIn && worked !== "Not closed" ? hoursMinutes(r.minutes) : "--",
      status: worked as AttendanceRow["status"],
      source: r.source ? words(String(r.source)) : "",
      notes: String(r.notes ?? ""),
    };
  });
  return { truncated: page?.truncated === true, rows };
}

// ==================== STAFF ====================

const EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN", "TEMPORARY"];
const EMPLOYMENT_STATUSES = ["ACTIVE", "ON_LEAVE", "SUSPENDED", "TERMINATED"];

export interface StaffPerson {
  userId: string;
  /** The HR profile's id; empty for someone HR has no details on yet. */
  profileId: string;
  staffId: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  /** Whether they may sign in (the Users tab switches this). */
  signIn: boolean;
  departmentId: string;
  department: string;
  jobTitle: string;
  type: string;
  typeName: string;
  status: string;
  statusName: string;
  hireDate: string;
  hired: string;
}

/** Staff as the desk lists them, with the departments they can be put in. */
export function staffDirectory(core: Json | null | undefined): { departments: { id: string; name: string }[]; people: StaffPerson[] } {
  return {
    departments: ((core?.departments ?? []) as Json[]).map((d) => ({ id: String(d.id), name: String(d.name ?? "") })),
    people: ((core?.people ?? []) as Json[]).map((p): StaffPerson => ({
      userId: String(p.userId),
      profileId: p.profileId ? String(p.profileId) : "",
      staffId: p.number ? String(p.number) : String(p.userId).slice(0, 8),
      name: String(p.name ?? ""),
      email: String(p.email ?? ""),
      phone: String(p.phone ?? ""),
      role: String(p.role ?? ""),
      signIn: p.active !== false,
      departmentId: p.departmentId ? String(p.departmentId) : "",
      department: String(p.department ?? ""),
      jobTitle: String(p.jobTitle ?? ""),
      type: String(p.type ?? ""),
      typeName: p.type ? words(String(p.type)) : "",
      status: String(p.status ?? ""),
      statusName: p.status ? words(String(p.status)) : "No HR details yet",
      hireDate: String(p.hireDate ?? ""),
      hired: p.hireDate ? long(String(p.hireDate)) : "-",
    })),
  };
}

/** What the core API is asked to keep of a person's HR details; or a sentence saying what is wrong. Empty fields are left as they are. */
export function staffProfileInput(said: Json, departments: Json[], today = day(new Date()), current: Json = {}): { ok: true; change: Json } | { ok: false; message: string } {
  const jobTitle = typeof said.jobTitle === "string" ? said.jobTitle.trim() : "";
  if (jobTitle.length > 150) return { ok: false, message: "The job title is up to 150 characters." };
  const department = typeof said.department === "string" && said.department !== "" ? said.department : undefined;
  if (department !== undefined && (!UUID.test(department) || !departments.some((d) => String(d.id) === department))) return { ok: false, message: "That department doesn't exist." };
  const type = typeof said.type === "string" && said.type !== "" ? said.type : undefined;
  if (type !== undefined && !EMPLOYMENT_TYPES.includes(type)) return { ok: false, message: "That kind of work isn't offered." };
  const status = typeof said.status === "string" && said.status !== "" ? said.status : undefined;
  if (status !== undefined && !EMPLOYMENT_STATUSES.includes(status)) return { ok: false, message: "That status isn't offered." };
  const hireDate = typeof said.hireDate === "string" && said.hireDate !== "" ? said.hireDate : undefined;
  if (hireDate !== undefined && (!isoDay(hireDate) || hireDate > today)) return { ok: false, message: "Choose the day they started, no later than today." };
  return {
    ok: true,
    change: {
      ...(department && { departmentId: department }),
      ...(jobTitle && { jobTitle }),
      ...(type && { employmentType: type }),
      ...(status && { employmentStatus: status }),
      ...(status === "TERMINATED" && { terminationDate: today }),
      ...(hireDate && { hireDate }),
      // A blank box over something that is set takes it away; the core API reads a missing field as "leave it", so each has its own way:
      // an empty job title is a value it accepts, and a department or hire date has a flag. Nothing is cleared that was never set.
      ...(!jobTitle && typeof said.jobTitle === "string" && current.jobTitle && { jobTitle: "" }),
      ...(!department && typeof said.department === "string" && current.departmentId && { clearDepartment: true }),
      ...(!hireDate && typeof said.hireDate === "string" && current.hireDate && { clearHireDate: true }),
    },
  };
}

export function bookingRows(bookings: Json[], today = day(new Date()), propertyUnits: Json[] = []): FrontdeskBooking[] {
  const byId = new Map(propertyUnits.map((u) => [String(u.id), u]));
  const typeName = (unitId: unknown) => {
    const kind = byId.get(String(byId.get(String(unitId))?.parentUnitId));
    return kind?.unitType === "ROOM_TYPE" ? String(kind.name) : "";
  };
  return bookings.map((b): FrontdeskBooking => {
    const unit = (b.units ?? [])[0];
    const status: FrontdeskBooking["status"] =
      b.status === "CHECKED_IN" ? (b.checkOutDate === today ? "Due out" : "Check in")
      : b.status === "CHECKED_OUT" || b.status === "COMPLETED" ? "Checked out"
      : b.status === "CANCELLED" || b.status === "NO_SHOW" || b.status === "REFUNDED" ? "Cancelled"
      : b.status === "CONFIRMED" ? (b.checkInDate === today ? "Due in" : "Confirmed")
      : "Awaiting confirmation";
    return {
      id: b.bookingNumber ?? String(b.id),
      bookingId: String(b.id),
      name: b.guestName ?? (b.guests ?? []).find((g: Json) => g.primaryGuest)?.fullName ?? "Guest",
      room: unit?.unitName ?? "-",
      roomNumber: unit?.unitCode ?? "-",
      checkIn: b.checkInDate ?? "",
      checkOut: b.checkOutDate ?? "",
      amount: money(b.currency, b.totalAmount),
      source: SOURCES[b.source] ?? (b.channelName || words(String(b.source ?? "Direct"))),
      status,
      selfCheckIn: !!b.metadata?.selfCheckIn,
      selfCheckOut: !!b.metadata?.selfCheckOut,
      guestId: String(b.guestId ?? ""),
      roomId: String(unit?.unitId ?? ""),
      roomTypes: [...new Set<string>((b.units ?? []).map((u: Json) => typeName(u.unitId)))].filter(Boolean),
    };
  });
}

/** What the core API calls each thing a desk does to a booking. */
export const BOOKING_ACTIONS: Record<string, string> = { confirm: "confirm", "check-in": "check-in", "check-out": "check-out", "no-show": "no-show" };
const ROOM_STATUSES = new Set(["AVAILABLE", "MAINTENANCE", "BLOCKED", "INACTIVE"]);
export const HOUSEKEEPING_PRIORITIES = new Set(["LOW", "NORMAL", "HIGH"]);

/** A room's cleaning priority and note as the core API takes them (both replace what is stored), or undefined when they are not valid. */
export function housekeepingDetailsInput(said: Json): { priority: string | null; note: string } | undefined {
  const priority = said.priority === undefined || said.priority === "" || said.priority === null ? null : said.priority;
  if (priority !== null && (typeof priority !== "string" || !HOUSEKEEPING_PRIORITIES.has(priority))) return undefined;
  const note = said.note === undefined || said.note === null ? "" : said.note;
  if (typeof note !== "string" || note.trim().length > 500) return undefined;
  return { priority, note: note.trim() };
}

/** What housekeeping sets: check-out makes a room DIRTY by itself, so the desk never does. */
const HOUSEKEEPING = new Set(["CLEANING", "CLEAN", "INSPECTED"]);
const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface FrontdeskDeps {
  asUser: (req: IncomingMessage, res: ServerResponse, path: string, send?: unknown, method?: string) => Promise<any>;
  body: (req: IncomingMessage, limit?: number) => Promise<any>;
  /** What was sent, as it came (a photo), up to a limit. */
  raw: (req: IncomingMessage, limit: number) => Promise<Buffer>;
  requireOwnPage: (req: IncomingMessage) => void;
  refuse: (status: number, code: string, message: string) => Error;
}

export function frontdeskRoutes({ asUser, body, raw, requireOwnPage, refuse }: FrontdeskDeps) {
  const bad = () => refuse(400, "BAD_REQUEST", "That couldn't be read.");
  /** The property asked for (`?property=`), else the hotel the organisation has. */
  const property = async (req: IncomingMessage, res: ServerResponse) => {
    const asked = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("property");
    if (asked !== null) {
      if (!UUID.test(asked)) throw bad();
      return asked;
    }
    const found = chooseProperty(await asUser(req, res, "/api/v1/properties?size=50"));
    if (!found) throw refuse(404, "NOT_FOUND", "No property has been set up for this hotel yet.");
    return String(found.id);
  };
  /** The property a change is meant for: the one the screen names, or the desk's own. */
  const propertyOf = async (req: IncomingMessage, res: ServerResponse, said: Json) => {
    if (said.property === undefined) return property(req, res);
    if (typeof said.property !== "string" || !UUID.test(said.property)) throw bad();
    return said.property;
  };
  /** The property's active rates; a desk that may not read them prices from base rates. */
  const ratesOf = async (req: IncomingMessage, res: ServerResponse, id: string, _units: Json[] = []): Promise<Json[]> => (await asUser(req, res, `/api/v1/property-rates/by-property/${id}/active`).catch(() => [])) ?? [];
  /** The rooms out of service from now on; a backend that does not have blocks yet, or a person who may not read them, reads as none. */
  const blocksOf = async (req: IncomingMessage, res: ServerResponse, id: string): Promise<Json[]> => {
    try {
      return (await asUser(req, res, `/api/v1/workflows/hotel-room-blocks?property=${id}`)) ?? [];
    } catch (e) {
      if ((e as { status?: number }).status === 401) throw e;
      return [];
    }
  };
  /** The hotel's cancellation rule; the default if it can't be read, so a booking is never held up by it. */
  const cancellationRuleNow = async (req: IncomingMessage, res: ServerResponse): Promise<CancellationRule> => {
    try {
      return cancellationRuleOf(await asUser(req, res, "/api/v1/workflows/workspace/frontdesk"));
    } catch {
      return DEFAULT_CANCELLATION_RULE;
    }
  };
  const bookingsOf = async (req: IncomingMessage, res: ServerResponse, id: string): Promise<Json[]> => (await asUser(req, res, `/api/v1/bookings/property/${id}`)) ?? [];

  return {
    "GET /api/bff/frontdesk/properties": async (req: IncomingMessage, res: ServerResponse) => propertiesOf(await asUser(req, res, "/api/v1/properties?size=50")),
    "GET /api/bff/frontdesk/rooms": async (req: IncomingMessage, res: ServerResponse) => {
      const id = await property(req, res);
      const [units, bookings] = await Promise.all([asUser(req, res, `/api/v1/property-units/by-property/${id}`), bookingsOf(req, res, id)]);
      return roomsOf(units ?? [], bookings);
    },
    "GET /api/bff/frontdesk/room-detail": async (req: IncomingMessage, res: ServerResponse) => {
      const id = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("id") ?? "";
      if (!UUID.test(id)) throw bad();
      const unit = await asUser(req, res, `/api/v1/property-units/${id}`);
      if (!unit || GROUPS.has(unit.unitType)) throw refuse(404, "NOT_FOUND", "That room doesn't exist.");
      const [type, bookings, catalog, kinds] = await Promise.all([
        unit.parentUnitId ? asUser(req, res, `/api/v1/property-units/${unit.parentUnitId}`) : undefined,
        bookingsOf(req, res, String(unit.propertyId)),
        asUser(req, res, "/api/v1/amenities/ordered"),
        asUser(req, res, `/api/v1/property-units/by-property/${unit.propertyId}/type/ROOM_TYPE`),
      ]);
      return roomDetail(unit, type, bookings, catalog, kinds ?? []);
    },
    "GET /api/bff/frontdesk/amenities": async (req: IncomingMessage, res: ServerResponse) => amenityCatalog(await asUser(req, res, "/api/v1/amenities/ordered")),
    /** The room's own details: its name and floor. What rooms of a kind share is changed on the kind (room-type). */
    "POST /api/bff/frontdesk/room-edit": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, name, floor, kind } = (await body(req)) ?? {};
      if (typeof id !== "string" || !UUID.test(id)) throw bad();
      if (kind !== undefined && (typeof kind !== "string" || !UUID.test(kind))) throw bad();
      const change: Json = {};
      if (name !== undefined) {
        if (typeof name !== "string" || !name.trim() || name.trim().length > 150) throw bad();
        change.name = name.trim();
      }
      if (floor !== undefined && floor !== null) {
        if (!Number.isInteger(floor) || floor < -5 || floor > 200) throw bad();
        change.floorNumber = floor;
      }
      const unit = await asUser(req, res, `/api/v1/property-units/${id}`);
      if (!unit || GROUPS.has(unit.unitType)) throw refuse(404, "NOT_FOUND", "That room doesn't exist.");
      // Moving a room to another room type: it must be one of this property's, and the room takes on that type's rate, guests and bed.
      if (kind !== undefined && kind !== String(unit.parentUnitId)) {
        const target = await asUser(req, res, `/api/v1/property-units/${kind}`);
        if (!target || target.unitType !== "ROOM_TYPE" || String(target.propertyId) !== String(unit.propertyId)) throw refuse(404, "NOT_FOUND", "That room type doesn't exist.");
        Object.assign(change, { parentUnitId: kind, basePrice: target.basePrice, maxGuests: target.maxGuests, bedConfiguration: target.bedConfiguration });
      }
      await asUser(req, res, `/api/v1/property-units/${id}`, change, "PUT");
      return { ok: true };
    },
    /** What every room of a kind shares: its description, rate, guests, highlights and amenities. Rooms under it follow. */
    "POST /api/bff/frontdesk/room-type": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const input = (await body(req, 32_768)) ?? {};
      const edit = roomTypeEdit(input);
      if (typeof input.id !== "string" || !UUID.test(input.id) || !edit) throw bad();
      const kind = await asUser(req, res, `/api/v1/property-units/${input.id}`);
      if (!kind || kind.unitType !== "ROOM_TYPE") throw refuse(404, "NOT_FOUND", "That room type doesn't exist.");
      const { amenityIds, slogan, highlights, bed, ...rest } = edit;
      const fields = { ...rest, ...(bed && { bedConfiguration: { [bed.name]: bed.count } }) };
      const attributes = { ...(kind.attributes ?? {}), ...(slogan !== undefined && { slogan }), ...(highlights !== undefined && { highlights }) };
      await asUser(req, res, `/api/v1/property-units/${input.id}`, { ...fields, attributes }, "PUT");
      // The rooms under it keep their own copy of the rate and guests, which bookings read: they follow the kind.
      const shared = { ...(fields.basePrice !== undefined && { basePrice: fields.basePrice }), ...(fields.maxGuests !== undefined && { maxGuests: fields.maxGuests }), ...(bed && { bedConfiguration: fields.bedConfiguration }) };
      if (Object.keys(shared).length) {
        const rooms: Json[] = (await asUser(req, res, `/api/v1/property-units/by-parent/${input.id}`)) ?? [];
        for (const room of rooms) await asUser(req, res, `/api/v1/property-units/${room.id}`, shared, "PUT");
      }
      if (amenityIds) {
        const have = new Set<string>((kind.amenities ?? []).map((a: Json) => String(a.id)));
        const want = new Set(amenityIds);
        const add = amenityIds.filter((a) => !have.has(a));
        const drop = [...have].filter((a) => !want.has(a));
        if (add.length) await asUser(req, res, `/api/v1/property-units/${input.id}/amenities`, add, "POST");
        if (drop.length) await asUser(req, res, `/api/v1/property-units/${input.id}/amenities`, drop, "DELETE");
      }
      return { ok: true };
    },
    /** A photo for a room type: the file as it is sent, with its type in the content-type. The first one becomes the type's main photo. */
    "POST /api/bff/frontdesk/room-type-photo": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const id = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("id") ?? "";
      const mime = String(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
      if (!UUID.test(id) || !PHOTO_TYPES[mime]) throw bad();
      const kind = await asUser(req, res, `/api/v1/property-units/${id}`);
      if (!kind || kind.unitType !== "ROOM_TYPE") throw refuse(404, "NOT_FOUND", "That room type doesn't exist.");
      const bytes = await raw(req, 8 * 1024 * 1024);
      if (!bytes.length) throw bad();
      const form = new FormData();
      form.set("file", new Blob([new Uint8Array(bytes)], { type: mime }), `${String(kind.name ?? "room").replace(/[^\w-]+/g, "_")}.${PHOTO_TYPES[mime]}`);
      form.set("displayName", `${kind.name} photo`);
      form.set("referenceType", "PROPERTY_UNIT");
      form.set("referenceId", id);
      const up = await asUser(req, res, "/api/v1/media/upload", form);
      if (!kind.primaryImageId && up?.id) await asUser(req, res, `/api/v1/property-units/${id}`, { primaryImageId: up.id }, "PUT");
      return { ok: true };
    },
    "POST /api/bff/frontdesk/room-type-photo-remove": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, photo } = (await body(req)) ?? {};
      if (typeof id !== "string" || !UUID.test(id) || typeof photo !== "string" || !UUID.test(photo)) throw bad();
      const kind = await asUser(req, res, `/api/v1/property-units/${id}`);
      if (!kind || kind.unitType !== "ROOM_TYPE") throw refuse(404, "NOT_FOUND", "That room type doesn't exist.");
      const photos = photosOf(kind);
      if (!photos.some((p) => p.id === photo)) throw refuse(404, "NOT_FOUND", "That photo isn't on this room type.");
      const rest = photos.filter((p) => p.id !== photo);
      // The main photo cannot be left pointing at nothing, so another takes its place first; the last one stays.
      if (!rest.length) throw refuse(409, "LAST_PHOTO", "A room type keeps at least one photo. Add another before removing this one.");
      if (kind.primaryImageId === photo) await asUser(req, res, `/api/v1/property-units/${id}`, { primaryImageId: rest[0].id }, "PUT");
      await asUser(req, res, `/api/v1/media/${photo}`, {}, "DELETE");
      return { ok: true };
    },
    "GET /api/bff/frontdesk/booking-detail": async (req: IncomingMessage, res: ServerResponse) => {
      const id = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("id") ?? "";
      if (!UUID.test(id)) throw bad();
      // The booking with its stays and guests read fresh (the plain read can be a stored copy), and the stays and the guests as lists: the core API's
      // `/bookings/{id}/units` and `/guests` return the booking again, not lists.
      // The guests and stays need only the booking's id, so they are read alongside it; the property's rooms and bookings need the booking first.
      const [booking, guests, stays] = await Promise.all([
        asUser(req, res, `/api/v1/bookings/${id}/details`),
        asUser(req, res, `/api/v1/booking-guests/booking/${id}`),
        asUser(req, res, `/api/v1/booking-units/booking/${id}`),
      ]);
      if (!booking) throw refuse(404, "NOT_FOUND", "That booking doesn't exist.");
      const [units, bookings] = await Promise.all([asUser(req, res, `/api/v1/property-units/by-property/${booking.propertyId}`), bookingsOf(req, res, String(booking.propertyId))]);
      return bookingDetail(booking, guests ?? [], stays ?? [], units ?? [], bookings, new Date(), await cancellationRuleNow(req, res));
    },
    /** Moves a stay that has not started to another free room of the property; the core API checks it again and refuses a clash. */
    "POST /api/bff/frontdesk/booking-move": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { stay, unit } = (await body(req)) ?? {};
      if (typeof stay !== "string" || !UUID.test(stay) || typeof unit !== "string" || !UUID.test(unit)) throw bad();
      await asUser(req, res, `/api/v1/booking-units/${stay}/move?unitId=${unit}`, {}, "POST");
      return { ok: true };
    },
    /** Emails the booking's guest a reminder or a receipt. */
    "POST /api/bff/frontdesk/booking-email": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, kind } = (await body(req)) ?? {};
      if (typeof id !== "string" || !UUID.test(id) || !["REMINDER", "RECEIPT"].includes(kind)) throw bad();
      const sent = await asUser(req, res, `/api/v1/bookings/${id}/email`, { kind }, "POST");
      return { ok: true, to: String(sent?.to ?? "") };
    },
    /**
     * Cancels a booking under the policy: the cancellation is recorded with what is refunded and what is kept, the rooms are let go (the core API only
     * frees a room when its own stay is cancelled), and the guest is emailed if the desk asked. The money itself is not moved: the refund is recorded as due.
     */
    "POST /api/bff/frontdesk/booking-cancel": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, reason, details = "", notify = false } = (await body(req, 8192)) ?? {};
      if (typeof id !== "string" || !UUID.test(id) || !CANCELLATION_REASONS.has(reason) || typeof details !== "string" || details.length > 500 || typeof notify !== "boolean") throw bad();
      const booking = await asUser(req, res, `/api/v1/bookings/${id}`);
      if (!booking) throw refuse(404, "NOT_FOUND", "That booking doesn't exist.");
      if (!CANCELLABLE.has(String(booking.status))) throw refuse(409, "CANNOT_CANCEL", "A booking that has started or ended can't be cancelled here.");
      const me = await asUser(req, res, "/api/v1/workflows/auth/me");
      if (!me?.userId) throw refuse(401, "UNAUTHENTICATED", "Sign in again to cancel a booking.");
      const outcome = cancellationOutcome(booking, new Date(), await cancellationRuleNow(req, res));
      await asUser(req, res, "/api/v1/booking-cancellations", {
        bookingId: id,
        reason,
        ...(details.trim() && { reasonDetails: details.trim() }),
        cancelledById: me.userId,
        initiatedBy: "STAFF",
        cancellationFee: 0,
        refundAmount: outcome.refund,
        penaltyAmount: outcome.kept,
        refundPolicy: String(booking.cancellationPolicy ?? CANCELLATION_POLICY).slice(0, 50),
        requiresApproval: false,
        notifyGuest: notify,
      });
      // The cancellation is recorded: from here on, what goes wrong is told as a warning, and the booking still reads as cancelled.
      const warnings: string[] = [];
      // The stays come from their own list, which is always current (the booking's summary of them can be a stored copy).
      const held: Json[] = (await asUser(req, res, `/api/v1/booking-units/booking/${id}`)) ?? [];
      for (const stay of held) {
        if (stay.status === "CANCELLED") continue;
        try {
          await asUser(req, res, `/api/v1/booking-units/${stay.id}/cancel`, {}, "POST");
        } catch {
          warnings.push(`${stay.unitName ?? "A room"} couldn't be let go: it may still show as booked.`);
        }
      }
      // The core API emails the guest by itself when the cancellation is recorded, unless the desk said not to (notifyGuest) or the hotel has that email switched off.
      const emailed = notify && guestEmailsOf(await asUser(req, res, "/api/v1/workflows/workspace/frontdesk").catch(() => null)).CANCELLATION;
      return { cancelled: true, late: outcome.late, refundDue: outcome.refund > 0, refund: money(booking.currency, outcome.refund), kept: money(booking.currency, outcome.kept), emailed, warnings };
    },
    "GET /api/bff/frontdesk/calendar": async (req: IncomingMessage, res: ServerResponse) => {
      const id = await property(req, res);
      const [units, bookings] = await Promise.all([asUser(req, res, `/api/v1/property-units/by-property/${id}`), bookingsOf(req, res, id)]);
      return calendarOf(units ?? [], bookings);
    },
    "GET /api/bff/frontdesk/booking-payments": async (req: IncomingMessage, res: ServerResponse) => {
      const id = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("id") ?? "";
      if (!UUID.test(id)) throw bad();
      return paymentSummary(await asUser(req, res, `/api/v1/booking-payments/${id}`));
    },
    /** Records money the desk has taken. */
    "POST /api/bff/frontdesk/booking-payment": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, amount, method, note = "", key } = (await body(req)) ?? {};
      if (typeof id !== "string" || !UUID.test(id) || !(typeof amount === "number" && amount > 0) || !DESK_METHODS.has(method) || typeof note !== "string" || note.length > 200 || typeof key !== "string" || !UUID.test(key)) throw bad();
      return paymentSummary(await asUser(req, res, `/api/v1/booking-payments/${id}`, { amount, method, note: note.trim(), key }, "POST"));
    },
    /** A Paystack checkout the guest pays on. */
    "POST /api/bff/frontdesk/booking-payment-link": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, amount } = (await body(req)) ?? {};
      if (typeof id !== "string" || !UUID.test(id) || !(typeof amount === "number" && amount > 0)) throw bad();
      return paymentSummary(await asUser(req, res, `/api/v1/booking-payments/${id}/online`, { amount }, "POST"));
    },
    "POST /api/bff/frontdesk/booking-payment-check": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, payment } = (await body(req)) ?? {};
      if (typeof id !== "string" || !UUID.test(id) || typeof payment !== "string" || !UUID.test(payment)) throw bad();
      return paymentSummary(await asUser(req, res, `/api/v1/booking-payments/${id}/online/${payment}/check`, {}, "POST"));
    },
    /** Every payment of the property's bookings. */
    "GET /api/bff/frontdesk/payments": async (req: IncomingMessage, res: ServerResponse) => ((await asUser(req, res, `/api/v1/booking-payments/property/${await property(req, res)}`)) ?? []).map(paymentRow),
    "GET /api/bff/frontdesk/dashboard": async (req: IncomingMessage, res: ServerResponse) => dashboardOf(await asUser(req, res, `/api/v1/workflows/statistics/hotel/${await property(req, res)}`)),
    /** A task for the property, kept as a ticket of type TASK. */
    "POST /api/bff/frontdesk/task": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 8192)) ?? {};
      if (said.property !== undefined && (typeof said.property !== "string" || !UUID.test(said.property))) throw bad();
      const chosen = typeof said.property === "string" ? { id: said.property } : chooseProperty(await asUser(req, res, "/api/v1/properties?size=50"));
      if (!chosen) throw refuse(404, "NOT_FOUND", "No property has been set up for this hotel yet.");
      const task = newTask(said, String(chosen.id));
      if (!task) throw refuse(400, "BAD_REQUEST", "Give the task a title, a priority, and a due date if it has one.");
      const made = await asUser(req, res, "/api/v1/tickets", task, "POST");
      return { id: String(made?.id ?? "") };
    },
    /** The staff roster for the days asked. */
    "GET /api/bff/frontdesk/shifts": async (req: IncomingMessage, res: ServerResponse) => {
      const q = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
      const from = q.get("from");
      const to = q.get("to");
      if (!isoDay(from) || !isoDay(to) || to < from || (Date.parse(to) - Date.parse(from)) / 86_400_000 > 91) throw bad();
      return shiftRoster(await asUser(req, res, `/api/v1/workflows/hotel-shifts?from=${from}&to=${to}`));
    },
    "POST /api/bff/frontdesk/shift-add": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const input = shiftInput((await body(req, 2_048)) ?? {}, true);
      if (!input) throw refuse(400, "BAD_REQUEST", "Choose who works, the day or days, and the shift; give both a start and an end time, or neither.");
      return asUser(req, res, "/api/v1/workflows/hotel-shifts", input, "POST");
    },
    "POST /api/bff/frontdesk/shift-change": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 2_048)) ?? {};
      const input = shiftInput(said, false);
      if (typeof said.id !== "string" || !UUID.test(said.id) || !input) throw bad();
      await asUser(req, res, `/api/v1/workflows/hotel-shifts/${said.id}`, input, "PUT");
      return { ok: true };
    },
    "POST /api/bff/frontdesk/shift-remove": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 1_024)) ?? {};
      if (typeof said.id !== "string" || !UUID.test(said.id)) throw bad();
      await asUser(req, res, `/api/v1/workflows/hotel-shifts/${said.id}`, {}, "DELETE");
      return { ok: true };
    },
    /** The property's tasks. */
    "GET /api/bff/frontdesk/tasks": async (req: IncomingMessage, res: ServerResponse) => {
      const id = await property(req, res);
      return taskRows((await asUser(req, res, "/api/v1/tickets/by-type/TASK")) ?? [], id);
    },
    /** Sets a task's status, priority or assignee. */
    "POST /api/bff/frontdesk/task-change": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 2_048)) ?? {};
      const change = taskChange(said);
      if (typeof said.id !== "string" || !UUID.test(said.id) || !change) throw bad();
      await orRefuse(async () => {
        if (change.status) await asUser(req, res, `/api/v1/tickets/${said.id}/status?status=${change.status}`, {}, "PATCH");
        if (change.priority) await asUser(req, res, `/api/v1/tickets/${said.id}/priority?priority=${change.priority}`, {}, "PATCH");
        if (change.assignee === null) await asUser(req, res, `/api/v1/tickets/${said.id}/unassign`, {});
        else if (change.assignee) await asUser(req, res, `/api/v1/tickets/${said.id}/assign/${change.assignee}`, {});
      }, refuse, "task");
      return { ok: true };
    },
    "GET /api/bff/frontdesk/task-comments": async (req: IncomingMessage, res: ServerResponse) => {
      const id = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("id");
      if (!id || !UUID.test(id)) throw bad();
      return taskComments((await asUser(req, res, `/api/v1/ticket-comments/by-ticket/${id}`)) ?? []);
    },
    "POST /api/bff/frontdesk/task-comment": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 4_096)) ?? {};
      const text = typeof said.text === "string" ? said.text.trim() : "";
      if (typeof said.id !== "string" || !UUID.test(said.id) || !text || text.length > 1000) throw bad();
      // The core API keeps a comment's author only when the request names one (it does not take it from the sign-in), so the comment
      // is made in the signed-in person's name; without it the comment reads "Someone".
      const me = await asUser(req, res, "/api/v1/workflows/auth/me");
      const author = typeof me?.userId === "string" && UUID.test(me.userId) ? me.userId : undefined;
      await asUser(req, res, "/api/v1/ticket-comments", { ticketId: said.id, content: text, internalNote: true, ...(author && { authorId: author }) }, "POST");
      return { ok: true };
    },
    /** The property's maintenance work orders. */
    "GET /api/bff/frontdesk/maintenance": async (req: IncomingMessage, res: ServerResponse) => {
      const id = await property(req, res);
      const [orders, blocks] = await Promise.all([asUser(req, res, `/api/v1/work-orders/property/${id}?size=200&sort=createdAt,desc`), blocksOf(req, res, id)]);
      return maintenanceRows(orders, blocks);
    },
    /** The rooms that are or will be out of service. */
    "GET /api/bff/frontdesk/report-housekeeping": async (req: IncomingMessage, res: ServerResponse) => {
      const id = await property(req, res);
      const [units, bookings, tickets, orders, blocks] = await Promise.all([
        asUser(req, res, `/api/v1/property-units/by-property/${id}`),
        bookingsOf(req, res, id),
        asUser(req, res, "/api/v1/tickets/by-type/TASK"),
        asUser(req, res, `/api/v1/work-orders/property/${id}?size=200&sort=createdAt,desc`),
        blocksOf(req, res, id),
      ]);
      return housekeepingReport(roomsOf(units ?? [], bookings), taskRows(tickets ?? [], id), maintenanceRows(orders, blocks), blocks, new Date().toISOString().slice(0, 10));
    },
    /** The stores, read the way Stockly reads them; a person who may not read stock is told so, not shown zeros. */
    "GET /api/bff/frontdesk/report-inventory": async (req: IncomingMessage, res: ServerResponse) => {
      try {
        return inventoryReport(await asUser(req, res, "/api/v1/workflows/stock/snapshot?limit=1"));
      } catch (e) {
        if ((e as { status?: number }).status === 403) return { ...inventoryReport(null), allowed: false };
        throw e;
      }
    },
    "GET /api/bff/frontdesk/room-blocks": async (req: IncomingMessage, res: ServerResponse) => blockRows(await blocksOf(req, res, await property(req, res))),
    /** Takes a room out of service between two dates (the second is the day it is back), for a reason of its own rather than a job. */
    "POST /api/bff/frontdesk/room-block": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 2_048)) ?? {};
      const dates = blockDates(said);
      const reason = typeof said.reason === "string" ? said.reason.trim() : "";
      const notes = typeof said.notes === "string" ? said.notes.trim() : "";
      if (typeof said.room !== "string" || !UUID.test(said.room) || !dates || !reason || reason.length > 200 || notes.length > 500) throw refuse(400, "BAD_REQUEST", "Choose the room, the day it goes out of service and the day it is back, and give a reason.");
      const made = await asUser(req, res, "/api/v1/workflows/hotel-room-blocks", { unitId: said.room, startsOn: dates.from, endsOn: dates.to, reason, ...(notes && { notes }) }, "POST");
      return { id: String(made?.id ?? "") };
    },
    /** Puts a room back in service now. */
    "POST /api/bff/frontdesk/room-block-release": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 1_024)) ?? {};
      if (typeof said.id !== "string" || !UUID.test(said.id)) throw bad();
      await asUser(req, res, `/api/v1/workflows/hotel-room-blocks/${said.id}`, undefined, "DELETE");
      return { ok: true };
    },
    "POST /api/bff/frontdesk/maintenance": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 8_192)) ?? {};
      if (said.property !== undefined && (typeof said.property !== "string" || !UUID.test(said.property))) throw bad();
      const chosen = typeof said.property === "string" ? { id: said.property } : chooseProperty(await asUser(req, res, "/api/v1/properties?size=50"));
      if (!chosen) throw refuse(404, "NOT_FOUND", "No property has been set up for this hotel yet.");
      const order = newWorkOrder(said, String(chosen.id));
      if (!order) throw refuse(400, "BAD_REQUEST", "Give the job a name and a priority; a room, a day and who does it are optional.");
      const dates = said.blockFrom || said.blockTo ? blockDates({ from: said.blockFrom, to: said.blockTo }) : undefined;
      if ((said.blockFrom || said.blockTo) && (!dates || !said.room)) throw refuse(400, "BAD_REQUEST", "To take the room out of service, choose the room, the day it goes out and the day it is back.");
      // A job that blocks a room is checked first, so a stay in the way is refused before anything is made.
      const made = await asUser(req, res, "/api/v1/work-orders", order, "POST");
      if (!dates) return { id: String(made?.id ?? "") };
      // The job exists from here on: a block that can't be made is a warning, not a failure that invites adding the job twice.
      try {
        await asUser(req, res, "/api/v1/workflows/hotel-room-blocks", { unitId: said.room, startsOn: dates.from, endsOn: dates.to, reason: order.title, workOrderId: made?.id }, "POST");
        return { id: String(made?.id ?? "") };
      } catch (e) {
        return { id: String(made?.id ?? ""), warning: `The job was added, but the room couldn't be taken out of service: ${(e as { message?: string }).message ?? "try again from the room blocks."}` };
      }
    },
    /** Moves a work order on: start, hold, complete or cancel. */
    "POST /api/bff/frontdesk/maintenance-change": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 1_024)) ?? {};
      if (typeof said.id !== "string" || !UUID.test(said.id) || !["assign", "start", "hold", "complete", "cancel"].includes(said.action)) throw bad();
      if (said.action === "assign" && (typeof said.assignee !== "string" || !UUID.test(said.assignee))) throw bad();
      await orRefuse(() => asUser(req, res, `/api/v1/work-orders/${said.id}/${said.action === "assign" ? `assign/${said.assignee}` : said.action}`, {}), refuse, "job");
      // A job that is finished or called off no longer keeps its room out of service.
      if (said.action === "complete" || said.action === "cancel") await asUser(req, res, `/api/v1/workflows/hotel-room-blocks/by-work-order/${said.id}`, undefined, "DELETE").catch(() => undefined);
      return { ok: true };
    },
    "GET /api/bff/frontdesk/report": async (req: IncomingMessage, res: ServerResponse) => {
      const q = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
      const from = q.get("from");
      const to = q.get("to");
      if (!isoDay(from) || !isoDay(to) || to < from || (Date.parse(to) - Date.parse(from)) / 86_400_000 > 365) throw bad();
      return reportOf(await asUser(req, res, `/api/v1/workflows/statistics/hotel/${await property(req, res)}/report?from=${from}&to=${to}`));
    },
    /** What the signed-in person may change among the rooms, so the screen leaves out what would only be refused. If it can't be read, everything is offered and the server still decides. */
    "GET /api/bff/frontdesk/access": async (req: IncomingMessage, res: ServerResponse) => {
      const said = await asUser(req, res, "/api/v1/workflows/hotel-access").catch(() => null);
      return { moveRooms: said?.moveRooms !== false, editRooms: said?.editRooms !== false, addRooms: said?.addRooms !== false };
    },
    "GET /api/bff/frontdesk/account": async (req: IncomingMessage, res: ServerResponse) => accountOf(await asUser(req, res, "/api/v1/users/me")),
    "POST /api/bff/frontdesk/account": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const change = profileChange((await body(req, 4_096)) ?? {});
      if (!change) throw refuse(400, "BAD_REQUEST", "Give a first and last name; a phone number is up to 20 characters.");
      const me = await asUser(req, res, "/api/v1/users/me");
      return accountOf(await asUser(req, res, `/api/v1/users/${me.id}`, change, "PUT"));
    },
    "POST /api/bff/frontdesk/account-password": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const checked = passwordChange((await body(req, 4_096)) ?? {});
      if (!checked.ok) throw refuse(400, "BAD_REQUEST", checked.message);
      const me = await asUser(req, res, "/api/v1/users/me");
      await asUser(req, res, `/api/v1/credentials/user/${me.id}/change-password`, checked.change);
      return { changed: true };
    },
    "GET /api/bff/frontdesk/hotel": async (req: IncomingMessage, res: ServerResponse) => hotelOf(await asUser(req, res, `/api/v1/properties/${await property(req, res)}`)),
    "POST /api/bff/frontdesk/hotel": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 16_384)) ?? {};
      if (said.property !== undefined && (typeof said.property !== "string" || !UUID.test(said.property))) throw bad();
      const checked = hotelChange(said);
      if (!checked.ok) throw refuse(400, "BAD_REQUEST", checked.message);
      const id = typeof said.property === "string" ? said.property : await property(req, res);
      const current = await asUser(req, res, `/api/v1/properties/${id}`);
      let addressId: string | undefined = current.addressId ?? undefined;
      if (checked.address) {
        // An address already on the property is changed in place; a hotel with none gets one.
        if (addressId) await asUser(req, res, `/api/v1/addresses/${addressId}`, checked.address, "PUT");
        else addressId = String((await asUser(req, res, "/api/v1/addresses", { ...checked.address, addressType: "WORK", primaryAddress: true }))?.id ?? "") || undefined;
      }
      return hotelOf(await asUser(req, res, `/api/v1/properties/${id}`, { ...checked.property, ...(addressId && { addressId }) }, "PUT"));
    },
    "GET /api/bff/frontdesk/staff": async (req: IncomingMessage, res: ServerResponse) => asUser(req, res, "/api/v1/workflows/hotel-staff"),
    "POST /api/bff/frontdesk/staff-invite": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 4_096)) ?? {};
      const checked = staffInvite(said);
      if (!checked.ok) throw refuse(400, "BAD_REQUEST", checked.message);
      return asUser(req, res, `/api/v1/workflows/hotel-staff/${await propertyOf(req, res, said)}/invite`, checked.invite);
    },
    "POST /api/bff/frontdesk/staff-resend": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 1_024)) ?? {};
      if (typeof said.user !== "string" || !UUID.test(said.user)) throw bad();
      await asUser(req, res, `/api/v1/workflows/hotel-staff/users/${said.user}/resend-invite`, {});
      return { sent: true };
    },
    "POST /api/bff/frontdesk/staff-roles": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 4_096)) ?? {};
      const roles = roleNames(said.roles);
      if (typeof said.user !== "string" || !UUID.test(said.user) || !roles) throw bad();
      return asUser(req, res, `/api/v1/workflows/hotel-staff/${await propertyOf(req, res, said)}/users/${said.user}/roles`, { roles }, "PUT");
    },
    "POST /api/bff/frontdesk/staff-active": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 1_024)) ?? {};
      if (typeof said.user !== "string" || !UUID.test(said.user) || typeof said.active !== "boolean") throw bad();
      return asUser(req, res, `/api/v1/workflows/hotel-staff/${await propertyOf(req, res, said)}/users/${said.user}/active`, { active: said.active }, "PUT");
    },
    "GET /api/bff/frontdesk/hotel-roles": async (req: IncomingMessage, res: ServerResponse) => asUser(req, res, "/api/v1/workflows/hotel-staff/roles"),
    "POST /api/bff/frontdesk/hotel-role": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 4_096)) ?? {};
      const levels = roleLevels(said.levels);
      if (typeof said.name !== "string" || !/^HOTEL_[A-Z_]{2,40}$/.test(said.name) || !levels) throw bad();
      return asUser(req, res, `/api/v1/workflows/hotel-staff/roles/${said.name}`, { levels }, "PUT");
    },
    "GET /api/bff/frontdesk/room-type-list": async (req: IncomingMessage, res: ServerResponse) => kindRows((await asUser(req, res, `/api/v1/property-units/by-property/${await property(req, res)}`)) ?? []),
    "POST /api/bff/frontdesk/room-type-new": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 4_096)) ?? {};
      const id = await propertyOf(req, res, said);
      const units: Json[] = (await asUser(req, res, `/api/v1/property-units/by-property/${id}`)) ?? [];
      const checked = newKind(id, said, units);
      if (!checked.ok) throw refuse(400, "BAD_REQUEST", checked.message);
      return { id: String((await asUser(req, res, "/api/v1/property-units", checked.unit))?.id ?? "") };
    },
    "POST /api/bff/frontdesk/room-type-rename": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 4_096)) ?? {};
      const name = typeof said.name === "string" ? said.name.trim().replace(/\s+/g, " ") : "";
      if (typeof said.id !== "string" || !UUID.test(said.id) || !name || name.length > 150) throw bad();
      const units: Json[] = (await asUser(req, res, `/api/v1/property-units/by-property/${await propertyOf(req, res, said)}`)) ?? [];
      if (!units.some((u) => String(u.id) === said.id && u.unitType === "ROOM_TYPE")) throw refuse(404, "NOT_FOUND", "That room type doesn't exist.");
      if (units.some((u) => u.unitType === "ROOM_TYPE" && String(u.id) !== said.id && u.active !== false && String(u.name).toLowerCase() === name.toLowerCase())) throw refuse(409, "ROOM_EXISTS", `There is already a room type called ${name}.`);
      await asUser(req, res, `/api/v1/property-units/${said.id}`, { name }, "PUT");
      return { ok: true };
    },
    /** Removes a room type that holds no rooms, with the rates kept for it. */
    "POST /api/bff/frontdesk/room-type-delete": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 1_024)) ?? {};
      if (typeof said.id !== "string" || !UUID.test(said.id)) throw bad();
      const propertyOfKind = await propertyOf(req, res, said);
      const units: Json[] = (await asUser(req, res, `/api/v1/property-units/by-property/${propertyOfKind}`)) ?? [];
      const kind = units.find((u) => String(u.id) === said.id && u.unitType === "ROOM_TYPE");
      if (!kind) throw refuse(404, "NOT_FOUND", "That room type doesn't exist.");
      const held = units.filter((u) => String(u.parentUnitId) === said.id && u.active !== false).length;
      if (held > 0) throw refuse(409, "IN_USE", `${kind.name} still has ${held} room${held === 1 ? "" : "s"}. Move or remove ${held === 1 ? "it" : "them"} first.`);
      for (const r of (((await asUser(req, res, `/api/v1/property-rates/by-property/${propertyOfKind}`).catch(() => [])) ?? []) as Json[]).filter((x) => String(x.unitId) === said.id)) await asUser(req, res, `/api/v1/property-rates/${r.id}`, undefined, "DELETE");
      await asUser(req, res, `/api/v1/property-units/${said.id}`, undefined, "DELETE");
      return { ok: true };
    },
    "GET /api/bff/frontdesk/rates": async (req: IncomingMessage, res: ServerResponse) => {
      const id = await property(req, res);
      const units: Json[] = (await asUser(req, res, `/api/v1/property-units/by-property/${id}`)) ?? [];
      // Rates made here always carry the property, so one read finds them all.
      return rateRows((await asUser(req, res, `/api/v1/property-rates/by-property/${id}`)) ?? [], units);
    },
    "POST /api/bff/frontdesk/rate-save": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 4_096)) ?? {};
      if (said.id !== undefined && (typeof said.id !== "string" || !UUID.test(said.id))) throw bad();
      const id = await propertyOf(req, res, said);
      const units: Json[] = (await asUser(req, res, `/api/v1/property-units/by-property/${id}`)) ?? [];
      const checked = rateInput(id, said, units);
      if (!checked.ok) throw refuse(400, "BAD_REQUEST", checked.message);
      // A rate keeps the room type it was made for; to change that, make a new one.
      const { propertyId: _p, unitId: _u, ...change } = checked.rate;
      const saved = said.id ? await asUser(req, res, `/api/v1/property-rates/${said.id}`, change, "PUT") : await asUser(req, res, "/api/v1/property-rates", checked.rate);
      return { id: String(saved?.id ?? said.id) };
    },
    "POST /api/bff/frontdesk/rate-delete": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 1_024)) ?? {};
      if (typeof said.id !== "string" || !UUID.test(said.id)) throw bad();
      await asUser(req, res, `/api/v1/property-rates/${said.id}`, undefined, "DELETE");
      return { ok: true };
    },
    "GET /api/bff/frontdesk/guest-emails": async (req: IncomingMessage, res: ServerResponse) => guestEmailsOf(await asUser(req, res, "/api/v1/workflows/workspace/frontdesk")),
    /** Administrators only: the core API refuses anyone else. */
    "POST /api/bff/frontdesk/guest-emails": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const input = guestEmailsInput((await body(req, 1_024)) ?? {});
      if (!input) throw bad();
      await asUser(req, res, "/api/v1/workflows/workspace/frontdesk/booking-emails", input, "PUT");
      return input;
    },
    "GET /api/bff/frontdesk/guest-texts": async (req: IncomingMessage, res: ServerResponse) => guestTextsOf(await asUser(req, res, "/api/v1/workflows/hotel-texts")),
    /** Administrators only: the core API refuses anyone else. */
    "POST /api/bff/frontdesk/guest-texts": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const input = guestTextsInput((await body(req, 1_024)) ?? {});
      if (!input) throw bad();
      await asUser(req, res, "/api/v1/workflows/hotel-texts", input, "PUT");
      return input;
    },
    "GET /api/bff/frontdesk/cancellation-rule": async (req: IncomingMessage, res: ServerResponse) => cancellationRuleNow(req, res),
    /** Administrators only: the core API refuses anyone else. Bookings already made keep the deadline they were given. */
    "POST /api/bff/frontdesk/cancellation-rule": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const input = cancellationRuleInput((await body(req, 1_024)) ?? {});
      if (!input) throw refuse(400, "BAD_REQUEST", "Give the free hours (0 to 720), the refund share (0 to 100) and the check-in hour (0 to 23) as whole numbers.");
      await asUser(req, res, "/api/v1/workflows/workspace/frontdesk/cancellation", input, "PUT");
      return input;
    },
    "GET /api/bff/frontdesk/cancellation-policy": async (req: IncomingMessage, res: ServerResponse) => policyPage(((await asUser(req, res, "/api/v1/admin/storefront/pages")) ?? []).find((x: Json) => x.slug === "cancellation-policy")),
    /** The words only: what is refunded stays the rule above, whatever the page says. */
    "POST /api/bff/frontdesk/cancellation-policy": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const input = policyInput((await body(req, 65_536)) ?? {});
      if (!input) throw refuse(400, "BAD_REQUEST", "Give each section a title and some text.");
      return policyPage(await asUser(req, res, "/api/v1/admin/storefront/pages/cancellation-policy", input, "PUT"));
    },
    "GET /api/bff/frontdesk/loyalty": async (req: IncomingMessage, res: ServerResponse) => loyaltyView(await asUser(req, res, "/api/v1/workflows/hotel-loyalty/program")),
    /** Administrators only: the core API refuses anyone else. */
    "POST /api/bff/frontdesk/loyalty": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const checked = loyaltyInput((await body(req, 65_536)) ?? {});
      if (!checked.ok) throw refuse(400, "BAD_REQUEST", checked.message);
      return loyaltyView(await asUser(req, res, "/api/v1/workflows/hotel-loyalty/program", checked.program, "PUT"));
    },
    "GET /api/bff/frontdesk/loyalty-members": async (req: IncomingMessage, res: ServerResponse) => memberRows((await asUser(req, res, "/api/v1/workflows/hotel-loyalty/members")) ?? []),
    "GET /api/bff/frontdesk/booking-loyalty": async (req: IncomingMessage, res: ServerResponse) => {
      const id = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("id") ?? "";
      if (!UUID.test(id)) throw bad();
      return bookingLoyalty(await asUser(req, res, `/api/v1/workflows/hotel-loyalty/bookings/${id}`));
    },
    "POST /api/bff/frontdesk/booking-loyalty-redeem": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 1_024)) ?? {};
      if (typeof said.id !== "string" || !UUID.test(said.id) || typeof said.reward !== "string" || !UUID.test(said.reward)) throw bad();
      return bookingLoyalty(await asUser(req, res, `/api/v1/workflows/hotel-loyalty/bookings/${said.id}/redeem`, { rewardId: said.reward }, "POST"));
    },
    "GET /api/bff/frontdesk/staff-directory": async (req: IncomingMessage, res: ServerResponse) => staffDirectory(await asUser(req, res, "/api/v1/workflows/hotel-directory")),
    /** A person's HR details: made the first time, changed after. Who may is the core API's to say. */
    "POST /api/bff/frontdesk/staff-profile": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 2_048)) ?? {};
      if (typeof said.user !== "string" || !UUID.test(said.user)) throw bad();
      if (said.profile !== undefined && said.profile !== "" && (typeof said.profile !== "string" || !UUID.test(said.profile))) throw bad();
      const directory = await asUser(req, res, "/api/v1/workflows/hotel-directory");
      const person = ((directory?.people ?? []) as Json[]).find((p) => String(p.userId) === said.user);
      if (!person) throw refuse(404, "NOT_FOUND", "That person isn't on the staff list.");
      const checked = staffProfileInput(said, directory?.departments ?? [], day(new Date()), person);
      if (!checked.ok) throw refuse(400, "BAD_REQUEST", checked.message);
      // The profile the core API holds is the one that counts, whatever the page said.
      if (person.profileId) await asUser(req, res, `/api/v1/hr/employment-profiles/${person.profileId}`, checked.change, "PUT");
      else await asUser(req, res, "/api/v1/hr/employment-profiles", { userId: said.user, employmentStatus: "ACTIVE", ...checked.change });
      return { ok: true };
    },
    "GET /api/bff/frontdesk/attendance": async (req: IncomingMessage, res: ServerResponse) => {
      const q = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
      const from = q.get("from");
      const to = q.get("to");
      if (!isoDay(from) || !isoDay(to) || to < from) throw bad();
      if ((Date.parse(to) - Date.parse(from)) / 86_400_000 > 92) throw refuse(400, "BAD_REQUEST", "Choose at most 92 days at a time.");
      // The screen reads a list; whether the core API cut it short is not shown yet.
      return attendanceRows(await asUser(req, res, `/api/v1/workflows/hotel-attendance?from=${from}&to=${to}`)).rows;
    },
    /** Clocks someone in or out: the signed-in person unless a user is named. */
    "POST /api/bff/frontdesk/attendance-clock": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 1_024)) ?? {};
      if (said.action !== "in" && said.action !== "out") throw bad();
      if (said.user !== undefined && (typeof said.user !== "string" || !UUID.test(said.user))) throw bad();
      const user = said.user ?? (await asUser(req, res, "/api/v1/workflows/auth/me"))?.userId;
      if (!user) throw refuse(401, "UNAUTHENTICATED", "Sign in again to clock in or out.");
      await asUser(req, res, `/api/v1/hr/attendance/clock-${said.action}?userId=${user}`, {}, "POST");
      return { ok: true };
    },
    "GET /api/bff/frontdesk/booking-options": async (req: IncomingMessage, res: ServerResponse) => {
      const q = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
      const from = q.get("checkIn");
      const to = q.get("checkOut");
      if ((from || to) && !(isoDay(from) && isoDay(to) && to > from)) throw bad();
      const id = await property(req, res);
      const [units, bookings] = await Promise.all([asUser(req, res, `/api/v1/property-units/by-property/${id}`), bookingsOf(req, res, id)]);
      const window = from && to ? { from, to } : undefined;
      return bookingOptions(units ?? [], bookings, window, window ? await ratesOf(req, res, id, units ?? []) : [], window ? await blocksOf(req, res, id) : []);
    },
    /** Takes a booking: finds or adds the guest, then makes the booking with a stay in each room. The core API refuses a clash again if one slipped in. */
    "POST /api/bff/frontdesk/booking-new": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 16_384)) ?? {};
      const booking = newBooking(said);
      if (!booking) throw refuse(400, "BAD_REQUEST", "Check the dates, rooms, and the guest's name and phone number.");
      if (said.property !== undefined && (typeof said.property !== "string" || !UUID.test(said.property))) throw bad();
      const chosen = typeof said.property === "string" ? { id: said.property } : chooseProperty(await asUser(req, res, "/api/v1/properties?size=50"));
      if (!chosen) throw refuse(404, "NOT_FOUND", "No property has been set up for this hotel yet.");
      const propertyId = String(chosen.id);
      const [units, bookings] = await Promise.all([asUser(req, res, `/api/v1/property-units/by-property/${propertyId}`), bookingsOf(req, res, propertyId)]);
      const rates = await ratesOf(req, res, propertyId, units ?? []);
      const problem = bookingProblem(booking, units ?? [], bookings, propertyId, rates);
      if (problem) throw refuse(409, "NOT_AVAILABLE", problem);
      const guest = await asUser(req, res, "/api/v1/bookings/guests", { ...booking.guest, email: booking.guest.email || standInEmail(booking.guest.phone), phoneNumber: booking.guest.phone });
      const made = await asUser(req, res, "/api/v1/bookings", bookingPayload(booking, units ?? [], propertyId, String(guest.id), rates, await cancellationRuleNow(req, res)));
      // A booking the desk takes is confirmed; if the core API kept it pending, confirm it.
      if (made?.status !== "CONFIRMED") await asUser(req, res, `/api/v1/bookings/${made.id}/confirm`, {}, "POST");
      return { id: String(made.id), number: String(made.bookingNumber ?? ""), guest: `${booking.guest.firstName} ${booking.guest.lastName}`, newGuest: guest.created === true };
    },
    "GET /api/bff/frontdesk/guest-directory": async (req: IncomingMessage, res: ServerResponse) => guestDirectory(await bookingsOf(req, res, await property(req, res))),
    "GET /api/bff/frontdesk/guest-detail": async (req: IncomingMessage, res: ServerResponse) => {
      const id = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("id") ?? "";
      if (!UUID.test(id)) throw bad();
      const propertyId = await property(req, res);
      const theirs = (await bookingsOf(req, res, propertyId)).filter((b: Json) => String(b.guestId) === id);
      // Only someone with a booking here is a guest of this desk; anyone else's account is not looked up.
      if (!theirs.length) throw refuse(404, "NOT_FOUND", "This guest has no booking at this property.");
      // The account adds an address; a desk that may not read accounts still gets the rest.
      const [units, account] = await Promise.all([asUser(req, res, `/api/v1/property-units/by-property/${propertyId}`), asUser(req, res, `/api/v1/users/${id}`).catch(() => undefined)]);
      // The address is read on its own to show it part by part; a desk that may not read it keeps the summary line.
      const place = account?.addressId ? await asUser(req, res, `/api/v1/addresses/${account.addressId}`).catch(() => undefined) : undefined;
      return guestDetail(id, theirs, units ?? [], account, undefined, place);
    },
    "GET /api/bff/frontdesk/room-types": async (req: IncomingMessage, res: ServerResponse) => roomTypes((await asUser(req, res, `/api/v1/property-units/by-property/${await property(req, res)}`)) ?? []),
    /** Adds a room of one of the property's room types. */
    "POST /api/bff/frontdesk/room-new": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { property: asked, kind, name, floor, status = "AVAILABLE", housekeeping = "CLEAN" } = (await body(req)) ?? {};
      const title = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
      if (typeof asked !== "string" || !UUID.test(asked) || typeof kind !== "string" || !UUID.test(kind) || !title || title.length > 150) throw bad();
      if (floor !== undefined && (!Number.isInteger(floor) || floor < -5 || floor > 200)) throw bad();
      if (!["AVAILABLE", "MAINTENANCE"].includes(status) || !HOUSEKEEPING.has(housekeeping)) throw bad();
      const units: Json[] = (await asUser(req, res, `/api/v1/property-units/by-property/${asked}`)) ?? [];
      const type = units.find((u) => String(u.id) === kind && u.unitType === "ROOM_TYPE");
      if (!type) throw refuse(404, "NOT_FOUND", "That room type doesn't exist.");
      if (units.some((u) => u.unitType !== "ROOM_TYPE" && String(u.name).toLowerCase() === title.toLowerCase())) throw refuse(409, "ROOM_EXISTS", `There is already a room called ${title}.`);
      const made = await asUser(req, res, "/api/v1/property-units", newRoom(asked, type, units, title, floor, status));
      // The room exists from here on: a housekeeping state that can't be set is a warning, not a failure that invites adding it twice.
      let warning = "";
      if (housekeeping !== "CLEAN") {
        try {
          await asUser(req, res, `/api/v1/property-units/${made.id}/housekeeping?status=${housekeeping}`, {}, "PATCH");
        } catch {
          warning = "The room was added, but its housekeeping status couldn't be set.";
        }
      }
      return { id: String(made.id), ...(warning && { warning }) };
    },
    "GET /api/bff/frontdesk/bookings": async (req: IncomingMessage, res: ServerResponse) => {
      const propertyId = await property(req, res);
      const [bookings, units] = await Promise.all([bookingsOf(req, res, propertyId), asUser(req, res, `/api/v1/property-units/by-property/${propertyId}`)]);
      return bookingRows(bookings, undefined, units ?? []);
    },
    "POST /api/bff/frontdesk/booking": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, action } = (await body(req)) ?? {};
      if (typeof id !== "string" || !UUID.test(id) || !BOOKING_ACTIONS[action]) throw bad();
      await asUser(req, res, `/api/v1/bookings/${id}/${BOOKING_ACTIONS[action]}`, {}, "POST");
      return { ok: true };
    },
    "POST /api/bff/frontdesk/room": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, status } = (await body(req)) ?? {};
      if (typeof id !== "string" || !UUID.test(id) || !ROOM_STATUSES.has(status)) throw bad();
      await asUser(req, res, `/api/v1/property-units/${id}/status?status=${status}`, {}, "PATCH");
      return { ok: true };
    },
    /** A room's cleaning priority and note. */
    "POST /api/bff/frontdesk/housekeeping-details": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const said = (await body(req, 2_048)) ?? {};
      const details = housekeepingDetailsInput(said);
      if (typeof said.id !== "string" || !UUID.test(said.id) || !details) throw bad();
      await asUser(req, res, `/api/v1/property-units/${said.id}/housekeeping-details`, details, "PATCH");
      return { ok: true };
    },
    "POST /api/bff/frontdesk/housekeeping": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, status } = (await body(req)) ?? {};
      if (typeof id !== "string" || !UUID.test(id) || !HOUSEKEEPING.has(status)) throw bad();
      await asUser(req, res, `/api/v1/property-units/${id}/housekeeping?status=${status}`, {}, "PATCH");
      return { ok: true };
    },
  };
}
