import { expect, test } from "vitest";
import { bookingRows, chooseProperty, propertiesOf, roomDetail, roomsOf } from "../src/frontdesk.ts";

const unit = (over: object = {}) => ({ id: "u1", name: "Suite 101", code: "101", unitType: "ROOM", floorNumber: 1, status: "AVAILABLE", active: true, ...over });
const booking = (over: object = {}) => ({ id: "b1", bookingNumber: "12270", guestName: "John Smith", checkInDate: "2025-06-10", checkOutDate: "2025-06-12", currency: "GHS", totalAmount: 1234.5, source: "WEBSITE", status: "CONFIRMED", units: [{ unitId: "u1", unitName: "Luxury suite", unitCode: "101" }], ...over });

test("a hotel is chosen by its type or subtype, and the first property is the fallback", () => {
  expect(chooseProperty({ content: [{ id: "a", propertyType: "HOUSE" }, { id: "b", propertyType: "HOTELS_AND_RENTALS" }] })?.id).toBe("b");
  expect(chooseProperty({ content: [{ id: "a", propertyType: "OFFICE" }, { id: "b", propertyType: "OFFICE", propertySubtype: "INN" }] })?.id).toBe("b");
  expect(chooseProperty([{ id: "a" }, { id: "b" }])?.id).toBe("a");
  expect(chooseProperty({ content: [] })).toBeUndefined();
});

test("floors and room types are not rooms; a room's type is the room type it sits under", () => {
  const rooms = roomsOf(
    [
      unit({ id: "f", unitType: "FLOOR", name: "Floor 1" }),
      unit({ id: "t", unitType: "ROOM_TYPE", name: "1-Bedroom Premier" }),
      unit({ name: "Aura I", parentUnitId: "t" }),
      unit({ id: "u2", name: "Room 102", status: "MAINTENANCE", parentUnitId: "f" }),
      unit({ id: "u3", name: "Room 103", unitType: "STUDIO" }),
      unit({ id: "u4", name: "Room 104", active: false }),
    ],
    [],
  );
  expect(rooms.map((r) => [r.number, r.type, r.status])).toEqual([
    ["Aura I", "1-Bedroom Premier", "available"],
    ["Room 102", "Room", "maintenance"],
    ["Room 103", "Studio", "available"],
  ]);
});

test("an empty room that is dirty or being cleaned reads as cleaning; occupied and out-of-service come first", () => {
  const rooms = roomsOf(
    [
      unit({ id: "a", name: "A", housekeepingStatus: "DIRTY" }),
      unit({ id: "b", name: "B", housekeepingStatus: "CLEANING" }),
      unit({ id: "c", name: "C", housekeepingStatus: "CLEAN" }),
      unit({ id: "d", name: "D", housekeepingStatus: "INSPECTED" }),
      unit({ id: "e", name: "E", housekeepingStatus: "DIRTY", status: "MAINTENANCE" }),
      unit({ id: "f", name: "F", housekeepingStatus: "DIRTY" }),
    ],
    [booking({ status: "CHECKED_IN", units: [{ unitId: "f", unitName: "x", unitCode: "f" }] })],
  );
  expect(rooms.map((r) => [r.number, r.status])).toEqual([["A", "cleaning"], ["B", "cleaning"], ["C", "available"], ["D", "available"], ["E", "maintenance"], ["F", "occupied"]]);
});

test("a room with a checked-in booking is occupied, and says who and until when", () => {
  const rooms = roomsOf([unit()], [booking({ status: "CHECKED_IN" })]);
  expect(rooms[0]).toMatchObject({ status: "occupied", guest: "John Smith", checkoutDate: "Jun 12, 2025" });
});

test("a booking reads as the desk reads it", () => {
  const [row] = bookingRows([booking()], "2025-06-01");
  expect([row.id, row.bookingId, row.name, row.roomNumber, row.amount, row.source, row.status]).toEqual(["12270", "b1", "John Smith", "101", "GH₵1,234.50", "Website", "Confirmed"]);
});

test("arrivals and departures today are called due in and due out; the rest follow the booking", () => {
  const rows = bookingRows([booking(), booking({ status: "CHECKED_IN" }), booking({ status: "CHECKED_IN", checkOutDate: "2025-06-10" }), booking({ status: "NO_SHOW" }), booking({ status: "PENDING" }), booking({ status: "COMPLETED" })], "2025-06-10");
  expect(rows.map((r) => r.status)).toEqual(["Due in", "Check in", "Due out", "Cancelled", "Awaiting confirmation", "Checked out"]);
});

import { frontdeskRoutes } from "../src/frontdesk.ts";

const ID = "00000000-0000-4000-8000-000000000001";
function desk(replies: Record<string, unknown>, said: unknown = {}) {
  const calls: { path: string; send?: unknown; method?: string }[] = [];
  const routes = frontdeskRoutes({
    asUser: async (_req, _res, path, send, method) => (calls.push({ path, send, method }), replies[path]),
    body: async () => said,
    requireOwnPage: () => {},
    refuse: (status, code, message) => Object.assign(new Error(message), { status, code }),
  });
  return { calls, routes };
}
const at = (r: ReturnType<typeof desk>["routes"], key: keyof ReturnType<typeof desk>["routes"]) => r[key]({} as never, {} as never);

test("the rooms are read from the hotel's property, with who is in the house", async () => {
  const { calls, routes } = desk({
    "/api/v1/properties?size=50": { content: [{ id: "p1", propertyType: "HOTELS_AND_RENTALS" }] },
    "/api/v1/property-units/by-property/p1": [unit()],
    "/api/v1/bookings/property/p1": [booking({ status: "CHECKED_IN" })],
  });
  const rooms = (await at(routes, "GET /api/bff/frontdesk/rooms")) as { status: string }[];
  expect(rooms.map((r) => r.status)).toEqual(["occupied"]);
  expect(calls.map((c) => c.path)).toContain("/api/v1/property-units/by-property/p1");
});

test("a hotel that has no property yet is told so", async () => {
  const { routes } = desk({ "/api/v1/properties?size=50": { content: [] } });
  await expect(at(routes, "GET /api/bff/frontdesk/bookings")).rejects.toMatchObject({ status: 404 });
});

test("a booking action goes to its own address, and nothing else is accepted", async () => {
  const ok = desk({}, { id: ID, action: "check-in" });
  await at(ok.routes, "POST /api/bff/frontdesk/booking");
  expect(ok.calls).toEqual([{ path: `/api/v1/bookings/${ID}/check-in`, send: {}, method: "POST" }]);
  for (const said of [{ id: ID, action: "delete" }, { id: "../../users", action: "confirm" }, {}]) {
    const bad = desk({}, said);
    await expect(at(bad.routes, "POST /api/bff/frontdesk/booking")).rejects.toMatchObject({ status: 400 });
    expect(bad.calls).toEqual([]);
  }
});

test("a room can be put in or out of service, but not given a status the desk doesn't set", async () => {
  const ok = desk({}, { id: ID, status: "MAINTENANCE" });
  await at(ok.routes, "POST /api/bff/frontdesk/room");
  expect(ok.calls).toEqual([{ path: `/api/v1/property-units/${ID}/status?status=MAINTENANCE`, send: {}, method: "PATCH" }]);
  const bad = desk({}, { id: ID, status: "OCCUPIED" });
  await expect(at(bad.routes, "POST /api/bff/frontdesk/room")).rejects.toMatchObject({ status: 400 });
});

test("housekeeping can mark a room cleaning, clean or inspected, but not dirty: check-out does that", async () => {
  const ok = desk({}, { id: ID, status: "CLEANING" });
  await at(ok.routes, "POST /api/bff/frontdesk/housekeeping");
  expect(ok.calls).toEqual([{ path: `/api/v1/property-units/${ID}/housekeeping?status=CLEANING`, send: {}, method: "PATCH" }]);
  const bad = desk({}, { id: ID, status: "DIRTY" });
  await expect(at(bad.routes, "POST /api/bff/frontdesk/housekeeping")).rejects.toMatchObject({ status: 400 });
});

test("the properties to switch between are the organisation's stays, or all of them if it has none", () => {
  const page = { content: [{ id: "a", name: "Head office", code: "HO", propertyType: "OFFICE" }, { id: "b", name: "Elysium Suites", code: "ELY", propertyType: "HOTELS_AND_RENTALS", propertySubtype: "HOTEL" }, { id: "c", name: "Elysium Annex", code: "ANX", propertySubtype: "SHORT_TERM" }] };
  expect(propertiesOf(page)).toEqual([{ id: "b", name: "Elysium Suites", code: "ELY", kind: "Hotel" }, { id: "c", name: "Elysium Annex", code: "ANX", kind: "Short term" }]);
  expect(propertiesOf({ content: [{ id: "a", name: "Head office", code: "HO" }] }).map((p) => p.name)).toEqual(["Head office"]);
});

test("rooms and bookings are read from the property asked for, and a property that isn't an id is refused", async () => {
  const P = "00000000-0000-4000-8000-0000000000aa";
  const asked = desk({ [`/api/v1/property-units/by-property/${P}`]: [unit()], [`/api/v1/bookings/property/${P}`]: [] });
  const rooms = (await asked.routes["GET /api/bff/frontdesk/rooms"]({ url: `/api/bff/frontdesk/rooms?property=${P}` } as never, {} as never)) as unknown[];
  expect(rooms).toHaveLength(1);
  expect(asked.calls.map((c) => c.path)).not.toContain("/api/v1/properties?size=50");
  await expect(desk({}).routes["GET /api/bff/frontdesk/rooms"]({ url: "/api/bff/frontdesk/rooms?property=../x" } as never, {} as never)).rejects.toMatchObject({ status: 400 });
});

test("a room's page takes its photos, amenities and rate from its room type, and names who is in it", () => {
  const type = unit({ id: "t", unitType: "ROOM_TYPE", name: "Studio Suites", basePrice: 1200, currency: "GHS", bedConfiguration: { "Twin-size": 1 }, images: [{ url: "https://x/1.jpg" }, { url: "https://x/2.jpg" }], attributes: { slogan: "Smart", amenities: [{ category: "Bathroom", items: ["Walk-in shower"] }, { category: "Empty", items: [] }], highlights: ["Full-glass wall"] } });
  const room = unit({ id: "r", name: "Chara I", parentUnitId: "t", maxGuests: 2 });
  const stay = booking({ id: "b", status: "CHECKED_IN", units: [{ unitId: "r" }], guests: [{ primaryGuest: true, fullName: "Ama Mensah", email: "ama@x.com", phone: "024" }], guestName: undefined });
  const detail = roomDetail(room, type, [stay]);
  expect(detail).toMatchObject({ number: "Chara I", type: "Studio Suites", status: "occupied", rate: "GH₵1,200.00 a night", bed: "Twin-size bed", maxGuests: 2, slogan: "Smart", highlights: ["Full-glass wall"] });
  expect(detail.images).toEqual(["https://x/1.jpg", "https://x/2.jpg"]);
  expect(detail.amenities).toEqual([{ category: "Bathroom", items: ["Walk-in shower"] }]);
  expect(detail.stay).toMatchObject({ name: "Ama Mensah", email: "ama@x.com", phone: "024" });
  expect(roomDetail(room, type, []).stay).toBeUndefined();
  expect(roomDetail(unit({ id: "r2", images: [{ url: "own.jpg" }] }), undefined, []).images).toEqual(["own.jpg"]);
});
