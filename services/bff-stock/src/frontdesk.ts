// What Frontdesk's screens read and do, in the shapes the screens already use (the prototype's own), from the core API's properties, rooms and bookings.
// The mapping is plain functions of the core API's replies, so it is tested without a server; the routes at the bottom call the core API as the signed-in person.
import type { IncomingMessage, ServerResponse } from "node:http";

type Json = Record<string, any>;

export interface FrontdeskRoom {
  id: string;
  number: string;
  type: string;
  floor: number;
  status: "available" | "occupied" | "maintenance" | "cleaning";
  /** CLEAN, DIRTY, CLEANING or INSPECTED, as the core API keeps it. */
  housekeeping?: string;
  guest?: string;
  checkoutDate?: string;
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

export function roomsOf(units: Json[], bookings: Json[]): FrontdeskRoom[] {
  const inHouse = new Map<string, Json>();
  for (const b of bookings) {
    if (b.status !== "CHECKED_IN") continue;
    for (const u of b.units ?? []) inHouse.set(String(u.unitId), b);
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
        ...(stay && { guest: stay.guestName, checkoutDate: stay.checkOutDate ? long(stay.checkOutDate) : undefined }),
      };
    })
    .sort((a, b) => a.floor - b.floor || a.number.localeCompare(b.number, undefined, { numeric: true }));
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
  images: string[];
  amenities: { category: string; items: string[] }[];
  highlights: string[];
  /** Who is in the room now, if anyone. */
  stay?: { booking: string; name: string; email: string; phone: string; checkIn: string; checkOut: string };
}

const asList = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);

/** One room, as its page shows it: the room itself, with the photos, amenities and rate of the room type it sits under. */
export function roomDetail(unit: Json, type: Json | undefined, bookings: Json[]): FrontdeskRoomDetail {
  const room = roomsOf([unit, ...(type ? [type] : [])], bookings).find((r) => r.id === String(unit.id));
  if (!room) throw new Error("that is not a room");
  const kind = type?.unitType === "ROOM_TYPE" ? type : undefined;
  const attributes: Json = { ...(kind?.attributes ?? {}), ...(unit.attributes ?? {}) };
  const own = (unit.images ?? []).map((i: Json) => i.url).filter(Boolean);
  const shared = (kind?.images ?? []).map((i: Json) => i.url).filter(Boolean);
  const beds = Object.entries({ ...(kind?.bedConfiguration ?? {}), ...(unit.bedConfiguration ?? {}) }).map(([name, n]) => (Number(n) > 1 ? `${name} bed x ${n}` : `${name} bed`));
  const stayed = bookings.find((b) => b.status === "CHECKED_IN" && (b.units ?? []).some((u: Json) => String(u.unitId) === String(unit.id)));
  const primary = (stayed?.guests ?? []).find((g: Json) => g.primaryGuest) ?? (stayed?.guests ?? [])[0];
  return {
    ...room,
    code: unit.code ?? "",
    description: unit.description ?? kind?.description ?? "",
    ...(attributes.slogan && { slogan: String(attributes.slogan) }),
    rate: `${money(unit.currency ?? kind?.currency, unit.basePrice ?? kind?.basePrice)} a night`,
    maxGuests: unit.maxGuests ?? kind?.maxGuests ?? 0,
    bed: beds.join(", "),
    images: own.length ? own : shared,
    amenities: (Array.isArray(attributes.amenities) ? attributes.amenities : []).map((g: Json) => ({ category: String(g.category ?? ""), items: asList(g.items) })).filter((g: Json) => g.items.length),
    highlights: asList(attributes.highlights),
    ...(stayed && {
      stay: {
        booking: stayed.bookingNumber ?? String(stayed.id),
        name: stayed.guestName ?? primary?.fullName ?? "Guest",
        email: stayed.guestEmail ?? primary?.email ?? "",
        phone: stayed.guestPhone ?? primary?.phone ?? "",
        checkIn: stayed.checkInDate ? long(stayed.checkInDate) : "",
        checkOut: stayed.checkOutDate ? long(stayed.checkOutDate) : "",
      },
    }),
  };
}

export function bookingRows(bookings: Json[], today = day(new Date())): FrontdeskBooking[] {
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
    };
  });
}

/** What the core API calls each thing a desk does to a booking. */
export const BOOKING_ACTIONS: Record<string, string> = { confirm: "confirm", "check-in": "check-in", "check-out": "check-out", "no-show": "no-show" };
const ROOM_STATUSES = new Set(["AVAILABLE", "MAINTENANCE", "BLOCKED", "INACTIVE"]);
/** What housekeeping sets: check-out makes a room DIRTY by itself, so the desk never does. */
const HOUSEKEEPING = new Set(["CLEANING", "CLEAN", "INSPECTED"]);
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface FrontdeskDeps {
  asUser: (req: IncomingMessage, res: ServerResponse, path: string, send?: unknown, method?: string) => Promise<any>;
  body: (req: IncomingMessage, limit?: number) => Promise<any>;
  requireOwnPage: (req: IncomingMessage) => void;
  refuse: (status: number, code: string, message: string) => Error;
}

export function frontdeskRoutes({ asUser, body, requireOwnPage, refuse }: FrontdeskDeps) {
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
      const [type, bookings] = await Promise.all([unit.parentUnitId ? asUser(req, res, `/api/v1/property-units/${unit.parentUnitId}`) : undefined, bookingsOf(req, res, String(unit.propertyId))]);
      return roomDetail(unit, type, bookings);
    },
    "GET /api/bff/frontdesk/bookings": async (req: IncomingMessage, res: ServerResponse) => bookingRows(await bookingsOf(req, res, await property(req, res))),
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
    "POST /api/bff/frontdesk/housekeeping": async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const { id, status } = (await body(req)) ?? {};
      if (typeof id !== "string" || !UUID.test(id) || !HOUSEKEEPING.has(status)) throw bad();
      await asUser(req, res, `/api/v1/property-units/${id}/housekeeping?status=${status}`, {}, "PATCH");
      return { ok: true };
    },
  };
}
