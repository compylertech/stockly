import { expect, test } from "vitest";
import { policyPage, policyInput, kindRows, newKind, rateRows, rateInput, loyaltyView, loyaltyInput, memberRows, bookingLoyalty, attendanceRows, staffDirectory, staffProfileInput, taskRows, taskChange, taskComments, maintenanceRows, newWorkOrder, orRefuse, shiftRoster, shiftInput, housekeepingDetailsInput, isBlocked, blockRows, blockDates, housekeepingReport, inventoryReport, guestEmailsOf, guestEmailsInput, guestTextsOf, guestTextsInput, guestDirectory } from "../src/frontdesk.ts";
import { stayPrice } from "../src/pricing.ts";
import { dashboardOf, reportOf, hotelOf, hotelChange, accountOf, staffInvite, roleNames, roleLevels, profileChange, passwordChange, newTask, calendarOf, paymentRow, paymentSummary, newRoom, roomTypes, amenityCatalog, amenityGroups, bookingDetail, bookingOptions, cancellationDeadline, cancellationOutcome, cancellationRuleOf, cancellationRuleInput, cancellationPolicyText, bookingPayload, bookingProblem, bookingRows, chooseProperty, isTaken, newBooking, clockTime, realEmail, standInEmail, propertiesOf, roomDetail, roomTypeEdit, roomsOf } from "../src/frontdesk.ts";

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

import { guestDetail, frontdeskRoutes } from "../src/frontdesk.ts";

const ID = "00000000-0000-4000-8000-000000000001";
function desk(replies: Record<string, unknown>, said: unknown = {}) {
  const calls: { path: string; send?: unknown; method?: string }[] = [];
  const routes = frontdeskRoutes({
    asUser: async (_req, _res, path, send, method) => (calls.push({ path, send, method }), replies[path]),
    body: async () => said,
    raw: async () => Buffer.from("x"),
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

const catalog = [
  { id: "a1", name: "Walk-in shower", category: "BATHROOM", active: true },
  { id: "a2", name: "Blackout curtains", category: "BEDROOM", active: true },
  { id: "a3", name: "Premium linen", category: "BEDROOM", active: true },
  { id: "a4", name: "Retired thing", category: "BEDROOM", active: false },
];

test("amenities are grouped by the catalog's categories, in a fixed order, and sorted by name", () => {
  expect(amenityGroups([{ id: "a1" }, { id: "a2" }, { id: "a3" }], catalog)).toEqual([
    { category: "Bedroom", items: ["Blackout curtains", "Premium linen"] },
    { category: "Bathroom", items: ["Walk-in shower"] },
  ]);
  expect(amenityGroups([{ id: "x", name: "Something new" }], catalog)).toEqual([{ category: "Living", items: ["Something new"] }]);
  expect(amenityGroups(undefined, null)).toEqual([]);
  expect(amenityCatalog(catalog).map((a) => a.name)).toEqual(["Blackout curtains", "Premium linen", "Walk-in shower"]);
});

test("a room's page takes its photos, amenities and rate from its room type, and names who is in it", () => {
  const type = unit({
    id: "t", unitType: "ROOM_TYPE", name: "Studio Suites", description: "The type's words", basePrice: 1200, currency: "GHS", maxGuests: 2, bedConfiguration: { "Twin-size": 1 },
    images: [{ id: "p1", url: "https://x/1.jpg" }, { id: "p2", url: "https://x/2.jpg" }], amenities: [{ id: "a1" }, { id: "a2" }],
    attributes: { slogan: "Smart", highlights: ["Full-glass wall"] },
  });
  const room = unit({ id: "r", name: "Chara I", parentUnitId: "t", basePrice: 999, maxGuests: 1, description: "stale copy" });
  const stay = booking({ id: "b", status: "CHECKED_IN", units: [{ unitId: "r" }], guests: [{ primaryGuest: true, fullName: "Ama Mensah", email: "ama@x.com", phone: "024" }], guestName: undefined });
  const detail = roomDetail(room, type, [stay], catalog);
  // What the kind shares is read from the kind, not from the room's own copy.
  expect(detail).toMatchObject({ number: "Chara I", type: "Studio Suites", status: "occupied", rate: "GH₵1,200.00 a night", bed: "Twin-size bed", maxGuests: 2, slogan: "Smart", highlights: ["Full-glass wall"], description: "The type's words" });
  expect(detail.images).toEqual([{ id: "p1", url: "https://x/1.jpg" }, { id: "p2", url: "https://x/2.jpg" }]);
  expect(detail.amenities).toEqual([{ category: "Bedroom", items: ["Blackout curtains"] }, { category: "Bathroom", items: ["Walk-in shower"] }]);
  expect(detail.kind).toMatchObject({ id: "t", name: "Studio Suites", amenityIds: ["a1", "a2"], basePrice: 1200, maxGuests: 2, slogan: "Smart" });
  expect(detail.stay).toMatchObject({ name: "Ama Mensah", email: "ama@x.com", phone: "024" });
  expect(roomDetail(room, type, [], catalog).stay).toBeUndefined();
  const alone = roomDetail(unit({ id: "r2", images: [{ id: "o", url: "own.jpg" }] }), undefined, []);
  expect(alone.images).toEqual([{ id: "o", url: "own.jpg" }]);
  expect(alone.kind).toBeUndefined();
});

test("a room type's edit is checked: text lengths, price, guests and amenity ids; fields left out stay out", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  expect(roomTypeEdit({ description: "  Nice  ", basePrice: 1500.456, maxGuests: 3, highlights: ["a", " ", "b"], amenityIds: [id, id] })).toEqual({ description: "Nice", basePrice: 1500.46, maxGuests: 3, highlights: ["a", "b"], amenityIds: [id] });
  expect(roomTypeEdit({})).toEqual({});
  for (const bad of [{ basePrice: -1 }, { basePrice: "5" }, { maxGuests: 0 }, { maxGuests: 1.5 }, { maxGuests: 51 }, { description: "x".repeat(2001) }, { slogan: 5 }, { highlights: "a" }, { highlights: new Array(11).fill("a") }, { amenityIds: ["nope"] }, { amenityIds: "x" }, null])
    expect(roomTypeEdit(bad as any)).toBeUndefined();
});

const KIND = "00000000-0000-4000-8000-0000000000aa";
const A1 = "00000000-0000-4000-8000-0000000000b1";
const A2 = "00000000-0000-4000-8000-0000000000b2";
const A3 = "00000000-0000-4000-8000-0000000000b3";
const kindUnit = (over: object = {}) => ({ id: KIND, unitType: "ROOM_TYPE", name: "Studio Suites", attributes: { source: "site", slogan: "old" }, amenities: [{ id: A1 }, { id: A2 }], images: [], ...over });

test("editing a room type saves its fields (keeping the other attributes), moves its rooms with it, and changes only the amenities that differ", async () => {
  const { calls, routes } = desk(
    { [`/api/v1/property-units/${KIND}`]: kindUnit(), [`/api/v1/property-units/by-parent/${KIND}`]: [{ id: "r1" }, { id: "r2" }] },
    { id: KIND, description: "New words", slogan: "new", highlights: ["One"], basePrice: 1500, maxGuests: 3, amenityIds: [A2, A3] },
  );
  await at(routes, "POST /api/bff/frontdesk/room-type");
  expect(calls.map((c) => [c.method ?? "GET", c.path, c.send])).toEqual([
    ["GET", `/api/v1/property-units/${KIND}`, undefined],
    ["PUT", `/api/v1/property-units/${KIND}`, { description: "New words", basePrice: 1500, maxGuests: 3, attributes: { source: "site", slogan: "new", highlights: ["One"] } }],
    ["GET", `/api/v1/property-units/by-parent/${KIND}`, undefined],
    ["PUT", "/api/v1/property-units/r1", { basePrice: 1500, maxGuests: 3 }],
    ["PUT", "/api/v1/property-units/r2", { basePrice: 1500, maxGuests: 3 }],
    ["POST", `/api/v1/property-units/${KIND}/amenities`, [A3]],
    ["DELETE", `/api/v1/property-units/${KIND}/amenities`, [A1]],
  ]);
});

test("only a room type is edited as one, and nothing out of range is sent on", async () => {
  const room = desk({ [`/api/v1/property-units/${KIND}`]: kindUnit({ unitType: "STUDIO" }) }, { id: KIND, description: "x" });
  await expect(at(room.routes, "POST /api/bff/frontdesk/room-type")).rejects.toMatchObject({ status: 404 });
  expect(room.calls.some((c) => c.method === "PUT")).toBe(false);
  const bad = desk({}, { id: KIND, basePrice: -5 });
  await expect(at(bad.routes, "POST /api/bff/frontdesk/room-type")).rejects.toMatchObject({ status: 400 });
  expect(bad.calls).toEqual([]);
});

test("a room's name and floor are changed on the room; a group is not a room", async () => {
  const ok = desk({ [`/api/v1/property-units/${ID}`]: unit() }, { id: ID, name: " Chara I ", floor: 2 });
  await at(ok.routes, "POST /api/bff/frontdesk/room-edit");
  expect(ok.calls.at(-1)).toEqual({ path: `/api/v1/property-units/${ID}`, send: { name: "Chara I", floorNumber: 2 }, method: "PUT" });
  for (const said of [{ id: ID, name: "" }, { id: ID, floor: 1.5 }, { id: ID, floor: 999 }]) {
    const bad = desk({ [`/api/v1/property-units/${ID}`]: unit() }, said);
    await expect(at(bad.routes, "POST /api/bff/frontdesk/room-edit")).rejects.toMatchObject({ status: 400 });
  }
  const group = desk({ [`/api/v1/property-units/${ID}`]: unit({ unitType: "FLOOR" }) }, { id: ID, name: "x" });
  await expect(at(group.routes, "POST /api/bff/frontdesk/room-edit")).rejects.toMatchObject({ status: 404 });
});

test("a photo is removed after another takes its place as the main one, and the last photo stays", async () => {
  const P1 = "00000000-0000-4000-8000-0000000000c1";
  const P2 = "00000000-0000-4000-8000-0000000000c2";
  const two = kindUnit({ primaryImageId: P1, images: [{ id: P1, url: "a" }, { id: P2, url: "b" }] });
  const ok = desk({ [`/api/v1/property-units/${KIND}`]: two }, { id: KIND, photo: P1 });
  await at(ok.routes, "POST /api/bff/frontdesk/room-type-photo-remove");
  expect(ok.calls.map((c) => [c.method ?? "GET", c.path, c.send])).toEqual([
    ["GET", `/api/v1/property-units/${KIND}`, undefined],
    ["PUT", `/api/v1/property-units/${KIND}`, { primaryImageId: P2 }],
    ["DELETE", `/api/v1/media/${P1}`, {}],
  ]);
  const last = desk({ [`/api/v1/property-units/${KIND}`]: kindUnit({ primaryImageId: P1, images: [{ id: P1, url: "a" }] }) }, { id: KIND, photo: P1 });
  await expect(at(last.routes, "POST /api/bff/frontdesk/room-type-photo-remove")).rejects.toMatchObject({ status: 409 });
  expect(last.calls.some((c) => c.method === "DELETE")).toBe(false);
});

test("a room type's bed is one kind and a count, checked, and its rooms follow", async () => {
  expect(roomTypeEdit({ bed: { name: " King-size ", count: 2 } })).toEqual({ bed: { name: "King-size", count: 2 } });
  for (const bad of [{ bed: { name: "", count: 1 } }, { bed: { name: "x", count: 0 } }, { bed: { name: "x", count: 1.5 } }, { bed: { name: "x", count: 11 } }, { bed: null }]) expect(roomTypeEdit(bad as any)).toBeUndefined();
  const { calls, routes } = desk({ [`/api/v1/property-units/${KIND}`]: kindUnit(), [`/api/v1/property-units/by-parent/${KIND}`]: [{ id: "r1" }] }, { id: KIND, bed: { name: "Queen-size", count: 1 } });
  await at(routes, "POST /api/bff/frontdesk/room-type");
  expect(calls.filter((c) => c.method === "PUT").map((c) => [c.path, c.send])).toEqual([
    [`/api/v1/property-units/${KIND}`, { bedConfiguration: { "Queen-size": 1 }, attributes: { source: "site", slogan: "old" } }],
    ["/api/v1/property-units/r1", { bedConfiguration: { "Queen-size": 1 } }],
  ]);
});

test("a room moves to another room type of its own property, taking on that type's rate, guests and bed", async () => {
  const OTHER = "00000000-0000-4000-8000-0000000000dd";
  const room = unit({ id: ID, propertyId: "p1", parentUnitId: KIND });
  const other = { id: OTHER, unitType: "ROOM_TYPE", propertyId: "p1", basePrice: 1900, maxGuests: 2, bedConfiguration: { "King-size": 1 } };
  const ok = desk({ [`/api/v1/property-units/${ID}`]: room, [`/api/v1/property-units/${OTHER}`]: other }, { id: ID, kind: OTHER });
  await at(ok.routes, "POST /api/bff/frontdesk/room-edit");
  expect(ok.calls.at(-1)).toEqual({ path: `/api/v1/property-units/${ID}`, send: { parentUnitId: OTHER, basePrice: 1900, maxGuests: 2, bedConfiguration: { "King-size": 1 } }, method: "PUT" });
  const elsewhere = desk({ [`/api/v1/property-units/${ID}`]: room, [`/api/v1/property-units/${OTHER}`]: { ...other, propertyId: "p2" } }, { id: ID, kind: OTHER });
  await expect(at(elsewhere.routes, "POST /api/bff/frontdesk/room-edit")).rejects.toMatchObject({ status: 404 });
  const notAType = desk({ [`/api/v1/property-units/${ID}`]: room, [`/api/v1/property-units/${OTHER}`]: { ...other, unitType: "STUDIO" } }, { id: ID, kind: OTHER });
  await expect(at(notAType.routes, "POST /api/bff/frontdesk/room-edit")).rejects.toMatchObject({ status: 404 });
  const same = desk({ [`/api/v1/property-units/${ID}`]: room }, { id: ID, kind: KIND, name: "A" });
  await at(same.routes, "POST /api/bff/frontdesk/room-edit");
  expect(same.calls.at(-1)?.send).toEqual({ name: "A" });
});

const U1 = "00000000-0000-4000-8000-000000000e01";
const U2 = "00000000-0000-4000-8000-000000000e02";
const U3 = "00000000-0000-4000-8000-000000000e03";
const TYPE = "00000000-0000-4000-8000-000000000e99";
const stayIn = (unitId: string, from: string, to: string, over: object = {}) => ({ id: "bk", status: "CONFIRMED", checkInDate: from, checkOutDate: to, units: [{ unitId, checkInDate: from, checkOutDate: to, status: "CONFIRMED" }], ...over });
const rooms = [
  { id: TYPE, unitType: "ROOM_TYPE", name: "Studio Suites", basePrice: 1200, currency: "GHS", maxGuests: 2, propertyId: "p1" },
  { id: U1, unitType: "STUDIO", name: "Chara I", parentUnitId: TYPE, propertyId: "p1", status: "AVAILABLE", bookable: true, basePrice: 1200, maxGuests: 2, currency: "GHS" },
  { id: U2, unitType: "STUDIO", name: "Chara II", parentUnitId: TYPE, propertyId: "p1", status: "AVAILABLE", bookable: true, basePrice: 1200, maxGuests: 2, currency: "GHS" },
  { id: U3, unitType: "STUDIO", name: "Chara III", parentUnitId: TYPE, propertyId: "p1", status: "MAINTENANCE", bookable: true, basePrice: 1200, maxGuests: 2, currency: "GHS" },
];

test("a room clashes with a stay that is not cancelled and overlaps the dates, the core API's own rule (a same-day turnover too)", () => {
  const b = [stayIn(U1, "2027-03-10", "2027-03-12")];
  expect(isTaken(b, U1, "2027-03-11", "2027-03-13")).toBe(true);
  expect(isTaken(b, U1, "2027-03-12", "2027-03-14")).toBe(true);
  expect(isTaken(b, U1, "2027-03-13", "2027-03-14")).toBe(false);
  expect(isTaken(b, U1, "2027-03-08", "2027-03-09")).toBe(false);
  expect(isTaken(b, U2, "2027-03-11", "2027-03-13")).toBe(false);
  expect(isTaken([stayIn(U1, "2027-03-10", "2027-03-12", { status: "CANCELLED" })], U1, "2027-03-11", "2027-03-13")).toBe(false);
  expect(isTaken([stayIn(U1, "2027-03-10", "2027-03-12", { units: [{ unitId: U1, checkInDate: "2027-03-10", checkOutDate: "2027-03-12", status: "CANCELLED" }] })], U1, "2027-03-11", "2027-03-13")).toBe(false);
});

test("the form offers each room type's bookable rooms, and which are free in the dates; out-of-service rooms are not offered", () => {
  const b = [stayIn(U1, "2027-03-10", "2027-03-12")];
  expect(bookingOptions(rooms, b)).toEqual([{ id: TYPE, name: "Studio Suites", rate: 1200, currency: "GHS", maxGuests: 2, rooms: [{ id: U1, name: "Chara I", free: true, occupied: false }, { id: U2, name: "Chara II", free: true, occupied: false }] }]);
  expect(bookingOptions(rooms, b, { from: "2027-03-11", to: "2027-03-13" })[0].rooms).toEqual([{ id: U1, name: "Chara I", free: false, occupied: false }, { id: U2, name: "Chara II", free: true, occupied: false }]);
  // With no dates yet, a room with a guest in it now is not offered; with dates it is judged by the dates alone.
  const inHouse = [stayIn(U1, "2027-03-10", "2027-03-12", { status: "CHECKED_IN" })];
  expect(bookingOptions(rooms, inHouse)[0].rooms).toEqual([{ id: U1, name: "Chara I", free: false, occupied: true }, { id: U2, name: "Chara II", free: true, occupied: false }]);
  expect(bookingOptions(rooms, inHouse, { from: "2027-03-20", to: "2027-03-22" })[0].rooms[0]).toMatchObject({ free: true, occupied: true });
  // A room out of service for any night of the stay is not offered, though the day it is back is a free arrival day, as a checkout day is.
  const blocks = [{ id: "k1", unitId: U2, startsOn: "2027-03-12", endsOn: "2027-03-15" }];
  expect(bookingOptions(rooms, b, { from: "2027-03-13", to: "2027-03-14" }, [], blocks)[0].rooms).toEqual([{ id: U1, name: "Chara I", free: true, occupied: false }, { id: U2, name: "Chara II", free: false, occupied: false }]);
  expect(bookingOptions(rooms, b, { from: "2027-03-15", to: "2027-03-17" }, [], blocks)[0].rooms.find((r) => r.id === U2)?.free).toBe(true);
  expect(bookingOptions(rooms, b, { from: "2027-03-10", to: "2027-03-12" }, [], blocks)[0].rooms.find((r) => r.id === U2)?.free).toBe(true);
  expect(bookingOptions([{ id: "x", unitType: "STUDIO", name: "Annex", status: "AVAILABLE", bookable: true, propertyId: "p1" }], [])[0]).toMatchObject({ id: "none", name: "Other rooms" });
});

test("a new booking is checked: dates, rooms, guests and the guest's details", () => {
  const ok = { checkIn: "2027-03-10", checkOut: "2027-03-12", rooms: [{ unitId: U1, adults: 2 }], guest: { firstName: " Ama ", lastName: "Mensah", email: "ama@example.com", phone: "024 123 4567" }, specialRequests: " late arrival " };
  expect(newBooking(ok, "2027-03-01")).toEqual({ checkIn: "2027-03-10", checkOut: "2027-03-12", checkInTime: "14:00", checkOutTime: "12:00", rooms: [{ unitId: U1, adults: 2 }], guest: { firstName: "Ama", lastName: "Mensah", email: "ama@example.com", phone: "024 123 4567", address: "", city: "", region: "", postalCode: "", country: "" }, specialRequests: "late arrival" });
  const bad = (change: object) => newBooking({ ...ok, ...change }, "2027-03-01");
  for (const change of [
    { checkIn: "2027-02-28", checkOut: "2027-03-02" }, { checkOut: "2027-03-10" }, { checkOut: "2027-03-09" }, { checkIn: "2027-02-30" }, { checkOut: "2027-06-30" },
    { rooms: [] }, { rooms: [{ unitId: "nope", adults: 1 }] }, { rooms: [{ unitId: U1, adults: 0 }] }, { rooms: [{ unitId: U1, adults: 1 }, { unitId: U1, adults: 1 }] },
    { guest: { ...ok.guest, lastName: "" } }, { guest: { ...ok.guest, email: "not an email" } }, { guest: { ...ok.guest, phone: "" } }, { guest: { ...ok.guest, address: "x".repeat(256) } }, { guest: { ...ok.guest, postalCode: "x".repeat(21) } }, { checkInTime: "25:00" }, { checkOutTime: "noon" }, { guest: { ...ok.guest, phone: "x".repeat(21) } }, { guest: null }, { specialRequests: "x".repeat(1001) },
  ])
    expect(bad(change)).toBeUndefined();
  // The email is optional, and the hotel's usual times stand when none are given; the desk's own times are kept.
  expect(newBooking({ ...ok, guest: { ...ok.guest, email: "" }, checkInTime: "16:30" }, "2027-03-01")).toMatchObject({ guest: { email: "", phone: "024 123 4567", address: "", city: "", region: "", postalCode: "", country: "" }, checkInTime: "16:30", checkOutTime: "12:00" });
  expect(newBooking({ ...ok, guest: { ...ok.guest, address: " 12 Ring Road, Accra " } }, "2027-03-01")?.guest.address).toBe("12 Ring Road, Accra");
  expect(newBooking(null)).toBeUndefined();
});

test("the real times of arriving and leaving are read as the desk reads them", () => {
  expect(clockTime("2026-12-23T14:32:10Z")).toBe("23 Dec 2026, 14:32");
  expect(clockTime(null)).toBe("");
  expect(clockTime("nonsense")).toBe("");
});

test("a guest taken without an email is kept under a stand-in address that is never shown", () => {
  expect(standInEmail("+233 24-123 4567")).toBe("phone-233241234567@guest.invalid");
  expect(realEmail("phone-233241234567@guest.invalid")).toBe("");
  expect(realEmail("ama@example.com")).toBe("ama@example.com");
  expect(realEmail(undefined)).toBe("");
});

test("a booking is refused, in words, for a room that is clashing, out of service, too small or in another property", () => {
  const make = (rooms: { unitId: string; adults: number }[]) => newBooking({ checkIn: "2027-03-11", checkOut: "2027-03-13", rooms, guest: { firstName: "A", lastName: "B", email: "a@b.co", phone: "024" } }, "2027-03-01")!;
  const b = [stayIn(U1, "2027-03-10", "2027-03-12")];
  expect(bookingProblem(make([{ unitId: U2, adults: 2 }]), rooms, b, "p1")).toBeUndefined();
  expect(bookingProblem(make([{ unitId: U1, adults: 1 }]), rooms, b, "p1")).toBe("Chara I is already booked in those dates.");
  expect(bookingProblem(make([{ unitId: U3, adults: 1 }]), rooms, [], "p1")).toBe("One of the rooms can't be booked.");
  expect(bookingProblem(make([{ unitId: U2, adults: 3 }]), rooms, [], "p1")).toBe("Chara II sleeps 2.");
  expect(bookingProblem(make([{ unitId: U2, adults: 1 }]), rooms, [], "p2")).toBe("One of the rooms can't be booked.");
});

test("the booking sent to the core API: a stay in each room at that room's rate, confirmed, with the guest as its primary guest", () => {
  const booking = newBooking({ checkIn: "2027-03-11", checkOut: "2027-03-13", rooms: [{ unitId: U1, adults: 2 }, { unitId: U2, adults: 1 }], guest: { firstName: "Ama", lastName: "Mensah", email: "ama@example.com", phone: "024" }, specialRequests: "Quiet" }, "2027-03-01")!;
  expect(bookingPayload(booking, rooms, "p1", "g1")).toEqual({
    propertyId: "p1", guestId: "g1", checkInDate: "2027-03-11", checkOutDate: "2027-03-13", checkInTime: "14:00", checkOutTime: "12:00", adults: 3, status: "CONFIRMED", source: "DIRECT", currency: "GHS", specialRequests: "Quiet",
    cancellationPolicy: "Free until 48 hours before check-in", cancellationDeadline: "2027-03-09T14:00:00.000Z",
    units: [
      { unitId: U1, checkInDate: "2027-03-11", checkOutDate: "2027-03-13", adults: 2, ratePerNight: 1200, basePrice: 2400, currency: "GHS" },
      { unitId: U2, checkInDate: "2027-03-11", checkOutDate: "2027-03-13", adults: 1, ratePerNight: 1200, basePrice: 2400, currency: "GHS" },
    ],
    guests: [{ userId: "g1", guestType: "PRIMARY", primaryGuest: true, firstName: "Ama", lastName: "Mensah", email: "ama@example.com", phone: "024" }],
  });
});

test("taking a booking finds or adds the guest, makes the booking, and confirms it if the core API left it pending", async () => {
  const mk = (status: string) => ({
    "/api/v1/properties?size=50": { content: [{ id: "p1", propertyType: "HOTELS_AND_RENTALS" }] },
    "/api/v1/property-units/by-property/p1": rooms,
    "/api/v1/bookings/property/p1": [],
    "/api/v1/bookings/guests": { id: "g1", created: true },
    "/api/v1/bookings": { id: "b1", bookingNumber: "12345", status },
  });
  const said = { checkIn: "2099-03-11", checkOut: "2099-03-13", rooms: [{ unitId: U1, adults: 2 }], guest: { firstName: "Ama", lastName: "Mensah", email: "ama@example.com", phone: "024" } };
  const pending = desk(mk("PENDING"), said);
  const result = await at(pending.routes, "POST /api/bff/frontdesk/booking-new");
  expect(result).toEqual({ id: "b1", number: "12345", guest: "Ama Mensah", newGuest: true });
  expect(pending.calls.map((c) => [c.method ?? (c.send ? "POST" : "GET"), c.path])).toEqual([
    ["GET", "/api/v1/properties?size=50"], ["GET", "/api/v1/property-units/by-property/p1"], ["GET", "/api/v1/bookings/property/p1"], ["GET", "/api/v1/property-rates/by-property/p1/active"],
    ["POST", "/api/v1/bookings/guests"], ["GET", "/api/v1/workflows/workspace/frontdesk"], ["POST", "/api/v1/bookings"], ["POST", "/api/v1/bookings/b1/confirm"],
  ]);
  const confirmed = desk(mk("CONFIRMED"), said);
  await at(confirmed.routes, "POST /api/bff/frontdesk/booking-new");
  expect(confirmed.calls.some((c) => c.path.endsWith("/confirm"))).toBe(false);
});

test("a clash or a bad booking is refused before the guest or the booking is made", async () => {
  const replies = { "/api/v1/properties?size=50": { content: [{ id: "p1", propertyType: "HOTELS_AND_RENTALS" }] }, "/api/v1/property-units/by-property/p1": rooms, "/api/v1/bookings/property/p1": [stayIn(U1, "2099-03-10", "2099-03-12")] };
  const clash = desk(replies, { checkIn: "2099-03-11", checkOut: "2099-03-13", rooms: [{ unitId: U1, adults: 1 }], guest: { firstName: "A", lastName: "B", email: "a@b.co", phone: "024" } });
  await expect(at(clash.routes, "POST /api/bff/frontdesk/booking-new")).rejects.toMatchObject({ status: 409, message: "Chara I is already booked in those dates." });
  expect(clash.calls.some((c) => c.path === "/api/v1/bookings/guests" || c.path === "/api/v1/bookings")).toBe(false);
  const bad = desk(replies, { checkIn: "2099-03-13", checkOut: "2099-03-11", rooms: [], guest: {} });
  await expect(at(bad.routes, "POST /api/bff/frontdesk/booking-new")).rejects.toMatchObject({ status: 400 });
  expect(bad.calls).toEqual([]);
});

const full = (over: object = {}) => ({
  id: "bk1", bookingNumber: "12270", confirmationCode: "ABC123", status: "CONFIRMED", guestName: "Ama Mensah", guestEmail: "ama@example.com", currency: "GHS", source: "DIRECT",
  checkInDate: "2027-03-11", checkOutDate: "2027-03-13", nights: 2, adults: 2, children: 0, basePrice: 2400, addOnsTotal: 0, cleaningFee: 0, serviceFee: 50, taxAmount: 0, discountAmount: 100, discountCode: "WELCOME",
  totalAmount: 2350, amountPaid: 1000, balanceDue: 1350, paymentStatus: "PARTIAL", specialRequests: "Quiet room", internalNotes: "", cancellationPolicy: "Flexible", units: [], ...over,
});

test("a booking's page: the guest, the dates, what is owed, and a stay in each room with its room type; rows of zero are left out", () => {
  const detail = bookingDetail(
    full(),
    [{ primaryGuest: true, firstName: "Ama", lastName: "Mensah", email: "ama@example.com", phone: "+233 0244" }],
    [{ id: "st1", unitId: U1, unitName: "Chara I", checkInDate: "2027-03-11", checkOutDate: "2027-03-13", nights: 2, adults: 2, children: 0, ratePerNight: 1200, currency: "GHS", status: "CONFIRMED" }],
    rooms,
    [full()],
  );
  expect(detail).toMatchObject({ id: "bk1", number: "12270", confirmationCode: "ABC123", status: "Confirmed", checkIn: "Mar 11, 2027", checkOut: "Mar 13, 2027", nights: 2, source: "Walk-in", cancellationPolicy: "Flexible", specialRequests: "Quiet room" });
  expect(detail.guest).toEqual({ firstName: "Ama", lastName: "Mensah", email: "ama@example.com", phone: "+233 0244" });
  expect(detail.payment).toEqual({
    status: "Part paid",
    lines: [{ label: "Rooms (2 nights)", amount: "GH₵2,400.00" }, { label: "Service fee", amount: "GH₵50.00" }, { label: "Discount (WELCOME)", amount: "-GH₵100.00" }],
    total: "GH₵2,350.00", paid: "GH₵1,000.00", balance: "GH₵1,350.00", owing: true,
  });
  expect(detail.stays).toEqual([{ id: "st1", room: "Chara I", roomType: "Studio Suites", dates: "Mar 11, 2027 - Mar 13, 2027", nights: 2, adults: 2, children: 0, rate: "GH₵1,200.00 a night", status: "Confirmed", arrived: "", left: "", moveTo: [{ id: U2, name: "Chara II", roomType: "Studio Suites" }] }]);
  expect(detail.canEmail).toBe(true);
});

test("a booking with no guest rows falls back to the booking's own guest name; one that is paid is not owing", () => {
  const detail = bookingDetail(full({ guestName: "Kofi Boateng Jr", balanceDue: 0, amountPaid: 2350, paymentStatus: "PAID" }), [], [], []);
  expect(detail.guest).toMatchObject({ firstName: "Kofi", lastName: "Boateng Jr", email: "ama@example.com", phone: "" });
  expect(detail.payment).toMatchObject({ status: "Paid", owing: false, balance: "GH₵0.00" });
});

test("a booking's page is read by its id, from the lists the core API really has, and nothing else is accepted", async () => {
  const ok = desk(
    {
      [`/api/v1/bookings/${ID}/details`]: full({ propertyId: "p1" }),
      [`/api/v1/booking-guests/booking/${ID}`]: [{ primaryGuest: true, firstName: "Ama", lastName: "Mensah", email: "ama@example.com", phone: "024" }],
      [`/api/v1/booking-units/booking/${ID}`]: [],
      "/api/v1/property-units/by-property/p1": rooms,
      "/api/v1/bookings/property/p1": [],
    },
  );
  const asked = { url: `/api/bff/frontdesk/booking-detail?id=${ID}` } as never;
  expect(await ok.routes["GET /api/bff/frontdesk/booking-detail"](asked, {} as never)).toMatchObject({ number: "12270", guest: { phone: "024" } });
  const bad = desk({});
  await expect(bad.routes["GET /api/bff/frontdesk/booking-detail"]({ url: "/api/bff/frontdesk/booking-detail?id=12270" } as never, {} as never)).rejects.toMatchObject({ status: 400 });
  expect(bad.calls).toEqual([]);
  const gone = desk({ [`/api/v1/bookings/${ID}/details`]: null });
  await expect(gone.routes["GET /api/bff/frontdesk/booking-detail"](asked, {} as never)).rejects.toMatchObject({ status: 404 });
});

test("the cancellation deadline is check-in day 14:00 less 48 hours", () => {
  expect(cancellationDeadline("2027-03-11")).toBe("2027-03-09T14:00:00.000Z");
  expect(cancellationDeadline("2027-01-01")).toBe("2026-12-30T14:00:00.000Z");
});

test("cancelling before the deadline refunds all that was paid; after it, half is kept; with no deadline it is never late", () => {
  const booking = { amountPaid: 1000, cancellationDeadline: "2027-03-09T14:00:00.000Z" };
  expect(cancellationOutcome(booking, new Date("2027-03-09T13:59:59Z"))).toEqual({ late: false, paid: 1000, refund: 1000, kept: 0 });
  expect(cancellationOutcome(booking, new Date("2027-03-09T14:00:01Z"))).toEqual({ late: true, paid: 1000, refund: 500, kept: 500 });
  expect(cancellationOutcome({ amountPaid: 333.33, cancellationDeadline: "2027-03-09T14:00:00.000Z" }, new Date("2027-03-10"))).toEqual({ late: true, paid: 333.33, refund: 166.67, kept: 166.66 });
  expect(cancellationOutcome({ amountPaid: 1000 }, new Date("2030-01-01"))).toEqual({ late: false, paid: 1000, refund: 1000, kept: 0 });
  expect(cancellationOutcome({ amountPaid: null, cancellationDeadline: "2027-03-09T14:00:00.000Z" }, new Date("2027-03-10"))).toEqual({ late: true, paid: 0, refund: 0, kept: 0 });
});

test("a booking's page offers cancelling while it can be cancelled, with what it would do now; a stay that has started cannot be moved", () => {
  const early = bookingDetail(full({ cancellationDeadline: "2027-03-09T14:00:00.000Z" }), [], [{ id: "st1", unitId: U1, unitName: "Chara I", checkInDate: "2027-03-11", checkOutDate: "2027-03-13", status: "CONFIRMED" }], rooms, [], new Date("2027-03-01T00:00:00Z"));
  expect(early.cancellation).toEqual({ policy: "Flexible", deadline: "9 Mar 2027, 14:00", late: false, hasPaid: true, paid: "GH₵1,000.00", refund: "GH₵1,000.00", kept: "GH₵0.00" });
  const late = bookingDetail(full({ cancellationDeadline: "2027-03-09T14:00:00.000Z" }), [], [], rooms, [], new Date("2027-03-10T00:00:00Z"));
  expect(late.cancellation).toMatchObject({ late: true, refund: "GH₵500.00", kept: "GH₵500.00" });
  expect(bookingDetail(full({ amountPaid: 0 }), [], [], rooms).cancellation).toMatchObject({ hasPaid: false, refund: "GH₵0.00" });
  expect(bookingDetail(full({ status: "CHECKED_IN" }), [], [], rooms).cancellation).toBeUndefined();
  expect(bookingDetail(full({ status: "CANCELLED" }), [], [], rooms).cancellation).toBeUndefined();
  const started = bookingDetail(full({ status: "CHECKED_IN" }), [], [{ id: "st1", unitId: U1, unitName: "Chara I", checkInDate: "2027-03-11", checkOutDate: "2027-03-13", status: "CHECKED_IN" }], rooms);
  expect(started.stays[0].moveTo).toEqual([]);
});

test("a stay can only move to a room that is free in its dates; this booking's own stay is not a clash, other bookings are", () => {
  const stay = [{ id: "st1", unitId: U1, unitName: "Chara I", checkInDate: "2027-03-11", checkOutDate: "2027-03-13", status: "CONFIRMED" }];
  const mine = full({ id: "bk1", units: [{ unitId: U1, checkInDate: "2027-03-11", checkOutDate: "2027-03-13", status: "CONFIRMED" }] });
  const theirs = stayIn(U2, "2027-03-12", "2027-03-14", { id: "other" });
  expect(bookingDetail(mine, [], stay, rooms, [mine, theirs]).stays[0].moveTo).toEqual([]);
  expect(bookingDetail(mine, [], stay, rooms, [mine]).stays[0].moveTo.map((r) => r.name)).toEqual(["Chara II"]);
});

const BK = "00000000-0000-4000-8000-0000000000b0";
const ST1 = "00000000-0000-4000-8000-0000000000c1";
const ST2 = "00000000-0000-4000-8000-0000000000c2";
const cancellable = (over: object = {}) => ({ id: BK, status: "CONFIRMED", currency: "GHS", amountPaid: 1000, cancellationPolicy: "Free until 48 hours before check-in", cancellationDeadline: "2000-01-01T00:00:00.000Z", units: [], ...over });
const HELD = { [`/api/v1/booking-units/booking/${BK}`]: [{ id: ST1, unitName: "Chara I", status: "CONFIRMED" }, { id: ST2, unitName: "Chara II", status: "CANCELLED" }] };

test("cancelling records what is refunded and kept under the policy, lets go of each room still held, and leaves the guest's email to the core API unless told not to", async () => {
  const { calls, routes } = desk({ ...HELD, [`/api/v1/bookings/${BK}`]: cancellable(), "/api/v1/workflows/auth/me": { userId: "u1" } }, { id: BK, reason: "GUEST_REQUEST", details: " Flight cancelled ", notify: true });
  const result = await at(routes, "POST /api/bff/frontdesk/booking-cancel");
  expect(result).toEqual({ cancelled: true, late: true, refundDue: true, refund: "GH₵500.00", kept: "GH₵500.00", emailed: true, warnings: [] });
  expect(calls.filter((c) => c.send !== undefined).map((c) => [c.method ?? "POST", c.path, c.send])).toEqual([
    ["POST", "/api/v1/booking-cancellations", { bookingId: BK, reason: "GUEST_REQUEST", reasonDetails: "Flight cancelled", cancelledById: "u1", initiatedBy: "STAFF", cancellationFee: 0, refundAmount: 500, penaltyAmount: 500, refundPolicy: "Free until 48 hours before check-in", requiresApproval: false, notifyGuest: true }],
    ["POST", `/api/v1/booking-units/${ST1}/cancel`, {}],
  ]);
});

test("a cancellation with the guest not to be told sends no email; one that is not late refunds in full", async () => {
  const { calls, routes } = desk({ ...HELD, [`/api/v1/bookings/${BK}`]: cancellable({ cancellationDeadline: "2999-01-01T00:00:00.000Z" }), "/api/v1/workflows/auth/me": { userId: "u1" } }, { id: BK, reason: "OTHER", notify: false });
  expect(await at(routes, "POST /api/bff/frontdesk/booking-cancel")).toMatchObject({ late: false, refundDue: true, refund: "GH₵1,000.00", kept: "GH₵0.00", emailed: false, warnings: [] });
  const unpaid = desk({ [`/api/v1/bookings/${BK}`]: cancellable({ amountPaid: 0 }), "/api/v1/workflows/auth/me": { userId: "u1" } }, { id: BK, reason: "OTHER" });
  expect(await at(unpaid.routes, "POST /api/bff/frontdesk/booking-cancel")).toMatchObject({ refundDue: false, refund: "GH₵0.00" });
  expect(calls.some((c) => c.path.endsWith("/email"))).toBe(false);
});

test("if a room fails to let go after the cancellation is recorded, the desk is told, and the booking still reads as cancelled", async () => {
  const calls: string[] = [];
  const routes = frontdeskRoutes({
    asUser: async (_req, _res, path, _send, method) => {
      calls.push(`${method ?? "GET"} ${path}`);
      if (path === `/api/v1/bookings/${BK}`) return cancellable();
      if (path === `/api/v1/booking-units/booking/${BK}`) return HELD[path];
      if (path === "/api/v1/workflows/auth/me") return { userId: "u1" };
      if (path.endsWith("/cancel") || path.endsWith("/email")) throw new Error("down");
      return {};
    },
    body: async () => ({ id: BK, reason: "OTHER", notify: true }),
    raw: async () => Buffer.from("x"),
    requireOwnPage: () => {},
    refuse: (status, code, message) => Object.assign(new Error(message), { status, code }),
  });
  const result = (await at(routes, "POST /api/bff/frontdesk/booking-cancel")) as { cancelled: boolean; warnings: string[] };
  expect(result.cancelled).toBe(true);
  expect(result.warnings).toEqual(["Chara I couldn't be let go: it may still show as booked."]);
});

test("only a booking that has not started can be cancelled, for a reason the core API knows; nothing is sent otherwise", async () => {
  const started = desk({ [`/api/v1/bookings/${BK}`]: cancellable({ status: "CHECKED_IN" }) }, { id: BK, reason: "OTHER" });
  await expect(at(started.routes, "POST /api/bff/frontdesk/booking-cancel")).rejects.toMatchObject({ status: 409 });
  expect(started.calls.some((c) => c.path === "/api/v1/booking-cancellations")).toBe(false);
  for (const said of [{ id: BK, reason: "BECAUSE" }, { id: "x", reason: "OTHER" }, { id: BK, reason: "OTHER", details: "x".repeat(501) }, { id: BK, reason: "OTHER", notify: "yes" }]) {
    const bad = desk({}, said);
    await expect(at(bad.routes, "POST /api/bff/frontdesk/booking-cancel")).rejects.toMatchObject({ status: 400 });
    expect(bad.calls).toEqual([]);
  }
});

test("a stay is moved and a guest is emailed through the core API, and nothing else is accepted", async () => {
  const move = desk({}, { stay: ST1, unit: U2 });
  await at(move.routes, "POST /api/bff/frontdesk/booking-move");
  expect(move.calls).toEqual([{ path: `/api/v1/booking-units/${ST1}/move?unitId=${U2}`, send: {}, method: "POST" }]);
  const email = desk({ [`/api/v1/bookings/${BK}/email`]: { to: "ama@example.com" } }, { id: BK, kind: "RECEIPT" });
  expect(await at(email.routes, "POST /api/bff/frontdesk/booking-email")).toEqual({ ok: true, to: "ama@example.com" });
  for (const [key, said] of [["booking-move", { stay: "x", unit: U2 }], ["booking-email", { id: BK, kind: "CANCELLATION" }], ["booking-email", { id: BK, kind: "SPAM" }]] as const) {
    const bad = desk({}, said);
    await expect((bad.routes as Record<string, (req: never, res: never) => Promise<unknown>>)[`POST /api/bff/frontdesk/${key}`]({} as never, {} as never)).rejects.toMatchObject({ status: 400 });
    expect(bad.calls).toEqual([]);
  }
});

test("a booking row names every room type it holds, once, for the list's filter", () => {
  const units = [
    { id: "t1", unitType: "ROOM_TYPE", name: "Studio Suites" },
    { id: "a", parentUnitId: "t1" },
    { id: "b", parentUnitId: "t1" },
    { id: "c" },
  ];
  const [held, unknown] = bookingRows([{ id: "x", units: [{ unitId: "a" }, { unitId: "b" }, { unitId: "c" }] }, { id: "y" }], "2027-01-01", units);
  expect(held.roomTypes).toEqual(["Studio Suites"]);
  expect(unknown.roomTypes).toEqual([]);
});

test("a guest's page shows the stay in house, else the next to come, else the last, with all their bookings newest first", () => {
  const units = [{ id: "t1", unitType: "ROOM_TYPE", name: "Studio Suites" }, { id: "a", parentUnitId: "t1", name: "Chara I" }];
  const b = (id: string, status: string, checkInDate: string, checkOutDate: string) => ({
    id, bookingNumber: id, status, checkInDate, checkOutDate, currency: "GHS", totalAmount: 100, adults: 2, createdAt: "2027-01-01T10:00:00Z",
    guests: [{ primaryGuest: true, firstName: "Ama", lastName: "Mensah", email: "ama@example.com" }], units: [{ unitId: "a", unitName: "Chara I" }],
  });
  const past = b("old", "CHECKED_OUT", "2027-01-05", "2027-01-06");
  const soon = b("soon", "CONFIRMED", "2027-03-01", "2027-03-02");
  const later = b("later", "CONFIRMED", "2027-05-01", "2027-05-02");
  const shown = (list: object[]) => guestDetail("g", list, units, { phoneNumber: "024", addressSummary: "Accra" }, "2027-02-01");
  const all = shown([past, later, soon]);
  expect(all.stay).toMatchObject({ number: "soon", room: "Chara I", roomType: "Studio Suites" });
  expect(all.bookings.map((x) => x.id)).toEqual(["later", "soon", "old"]);
  expect(all).toMatchObject({ name: "Ama Mensah", email: "ama@example.com", phone: "024", address: "Accra" });
  expect(all.bookings[0]).toMatchObject({ bookedOn: "2027-01-01", guests: 2 });
  // The saved address is shown part by part when it could be read; otherwise the account's summary line stands.
  const place = { address1: "12 Ring Road", address2: "Block B", cityName: "Accra", regionName: "Greater Accra", postalCode: "GA1", countryName: "Ghana" };
  expect(guestDetail("g", [soon], units, { phoneNumber: "024", addressSummary: "Accra" }, "2027-02-01", place)).toMatchObject({ address: "12 Ring Road, Block B", city: "Accra", region: "Greater Accra", postalCode: "GA1", country: "Ghana" });
  expect(all).toMatchObject({ city: "", region: "", postalCode: "", country: "" });
  expect(shown([soon, b("here", "CHECKED_IN", "2027-01-30", "2027-02-03")]).stay.number).toBe("here");
  expect(shown([past]).stay.number).toBe("old");
});

test("only someone with a booking at the property is looked up as its guest", async () => {
  const G = "00000000-0000-4000-8000-0000000000e1";
  const asked = { url: `/api/bff/frontdesk/guest-detail?id=${G}&property=${ID}` } as never;
  const none = desk({ [`/api/v1/bookings/property/${ID}`]: [] });
  await expect(none.routes["GET /api/bff/frontdesk/guest-detail"](asked, {} as never)).rejects.toMatchObject({ status: 404 });
  expect(none.calls.some((c) => c.path.startsWith("/api/v1/users/"))).toBe(false);
  const bad = desk({});
  await expect(bad.routes["GET /api/bff/frontdesk/guest-detail"]({ url: "/api/bff/frontdesk/guest-detail?id=12270" } as never, {} as never)).rejects.toMatchObject({ status: 400 });
});

const HOTEL_TYPE = "00000000-0000-4000-8000-00000000000a";
const HOTEL = [
  { id: HOTEL_TYPE, unitType: "ROOM_TYPE", name: "Studio Suites", code: "STUDIO", basePrice: 1200, currency: "GHS", maxGuests: 2, bedConfiguration: { "Twin-size": 1 } },
  { id: "r1", parentUnitId: HOTEL_TYPE, unitType: "STUDIO", name: "Chara I", code: "CHARA-I", bedrooms: 1, bathrooms: 1 },
];

test("a new room takes its type's rate, guests and bed, is the same kind of unit as the others, and gets a code of its own", () => {
  expect(roomTypes(HOTEL)).toEqual([{ id: HOTEL_TYPE, name: "Studio Suites", rate: "GH₵1,200.00 a night", maxGuests: 2, bed: "Twin-size" }]);
  expect(newRoom("p1", HOTEL[0], HOTEL, "Chara III", 2, "AVAILABLE")).toEqual({ propertyId: "p1", parentUnitId: HOTEL_TYPE, code: "CHARA-III", name: "Chara III", unitType: "STUDIO", status: "AVAILABLE", floorNumber: 2, basePrice: 1200, currency: "GHS", maxGuests: 2, bedConfiguration: { "Twin-size": 1 }, bedrooms: 1, bathrooms: 1 });
  expect(newRoom("p1", HOTEL[0], HOTEL, "Chara  I!", undefined, "AVAILABLE").code).toBe("CHARA-I-2");
});

test("adding a room files it once under a type of the property, and refuses a name already taken or a type that isn't one", async () => {
  const P = ID;
  const said = { property: P, kind: HOTEL_TYPE, name: " Chara III ", housekeeping: "INSPECTED" };
  const ok = desk({ [`/api/v1/property-units/by-property/${P}`]: HOTEL, "/api/v1/property-units": { id: "new1" } }, said);
  expect(await at(ok.routes, "POST /api/bff/frontdesk/room-new")).toEqual({ id: "new1" });
  expect(ok.calls.map((c) => c.path)).toEqual([`/api/v1/property-units/by-property/${P}`, "/api/v1/property-units", "/api/v1/property-units/new1/housekeeping?status=INSPECTED"]);
  for (const [change, status] of [[{ name: "chara i" }, 409], [{ kind: "00000000-0000-4000-8000-00000000000b" }, 404], [{ name: " " }, 400], [{ floor: 1.5 }, 400], [{ status: "GONE" }, 400]] as const) {
    const no = desk({ [`/api/v1/property-units/by-property/${P}`]: HOTEL }, { ...said, ...change });
    await expect(at(no.routes, "POST /api/bff/frontdesk/room-new")).rejects.toMatchObject({ status });
    expect(no.calls.some((c) => c.send !== undefined)).toBe(false);
  }
});

test("the calendar has each room under its type, and the stays that still count", () => {
  const units = [
    { id: "k", unitType: "ROOM_TYPE", name: "Studio Suites" },
    { id: "a", unitType: "STUDIO", name: "Chara II", parentUnitId: "k", status: "AVAILABLE" },
    { id: "b", unitType: "STUDIO", name: "Chara I", parentUnitId: "k", status: "AVAILABLE" },
    { id: "c", unitType: "STUDIO", name: "Annex", status: "MAINTENANCE" },
  ];
  const stay = (id: string, unitId: string, from: string, to: string, status = "CONFIRMED") => ({ id, unitId, checkInDate: from, checkOutDate: to, status, adults: 2, children: 0 });
  const bookings = [
    { id: "b1", status: "CONFIRMED", guestName: "Ama Mensah", source: "WEBSITE", units: [stay("s1", "a", "2027-03-11", "2027-03-13")] },
    { id: "b2", status: "CHECKED_IN", guestName: "Kofi Boateng", source: "DIRECT", units: [stay("s2", "b", "2027-03-12", "2027-03-14", "CHECKED_IN")] },
    { id: "b3", status: "CANCELLED", guestName: "Gone", units: [stay("s3", "a", "2027-03-20", "2027-03-22")] },
  ];
  const calendar = calendarOf(units, bookings);
  expect(calendar.types).toEqual([
    { name: "Other rooms", rooms: [{ id: "c", name: "Annex" }] },
    { name: "Studio Suites", rooms: [{ id: "b", name: "Chara I" }, { id: "a", name: "Chara II" }] },
  ]);
  // A room out of service and one taken in those dates are not offered; a stay that has started stays put.
  expect(calendar.stays).toEqual([
    { id: "s1", bookingId: "b1", roomId: "a", guest: "Ama Mensah", adults: 2, children: 0, from: "2027-03-11", to: "2027-03-13", status: "confirmed", channel: "Website", moveTo: [] },
    { id: "s2", bookingId: "b2", roomId: "b", guest: "Kofi Boateng", adults: 2, children: 0, from: "2027-03-12", to: "2027-03-14", status: "checked-in", channel: "Walk-in", moveTo: [] },
  ]);
  expect(calendarOf(units, [bookings[0]]).stays[0].moveTo).toEqual([{ id: "b", name: "Chara I" }]);
});

test("a booking payment reads in the desk's words, and only a https checkout is linked", () => {
  const made = { id: "a", number: "PAY-1", bookingId: "b", bookingNumber: "12270", guest: "Ama", amount: 300, currency: "GHS", provider: "PAYSTACK", method: null, status: "PENDING", createdAt: "2027-03-01T10:00:00Z", checkoutUrl: "https://checkout.paystack.com/x" };
  expect(paymentRow(made)).toMatchObject({ amount: "GH₵300.00", method: "Paystack", status: "Not paid yet", date: "2027-03-01", online: true, checkoutUrl: "https://checkout.paystack.com/x" });
  expect(paymentRow({ ...made, checkoutUrl: "javascript:alert(1)" })).not.toHaveProperty("checkoutUrl");
  expect(paymentRow({ ...made, provider: "MANUAL", method: "MOBILE_MONEY", status: "COMPLETED" })).toMatchObject({ method: "Mobile money", status: "Received", online: false });
  expect(paymentSummary({ balance: -5, currency: "GHS", onlineEnabled: false, payments: [] })).toMatchObject({ owed: 0, onlineEnabled: false, payments: [] });
});

test("the dashboard of the core API reads as the screen draws it", () => {
  const d = dashboardOf({
    currency: "GHS",
    rooms: { total: 11, available: 6, occupied: 3, outOfService: 2, housekeepingClean: 8, housekeepingPending: 1 },
    bookings: { arrivalsToday: 2, awaiting: 1, confirmed: 4, inHouse: 3, departedLastWeek: 5 },
    money: { receivedToday: 150, receivedByMonth: [0, 0, 10], owing: 300, owingFromPastStays: 20 },
    channels: [{ source: "BOOKING_COM", count: 3 }, { source: "AIRBNB", count: 1 }, { source: "WEBSITE", count: 2 }, { source: "PHONE", count: 1 }, { source: "WALK_IN", count: 2 }],
    reviews: { average: 4.5, count: 2, recent: [{ guest: "Ama", text: "Lovely" }] },
    tasks: { open: 1, items: [{ id: "t1", title: "Fix AC", status: "IN_PROGRESS", priority: "CRITICAL", dueDate: "2027-03-01T23:59:59Z" }] },
  });
  expect(d.rooms).toEqual({ total: 11, available: 6, occupied: 3, outOfService: 2, clean: 8, pending: 1 });
  expect(d.money).toEqual({ today: "GH₵150.00", months: [0, 0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0], owing: "GH₵300.00", owingPast: "GH₵20.00" });
  expect(d.channels.map((c) => [c.key, c.value])).toEqual([["ota", 4], ["walkin", 3], ["website", 2]]);
  expect(d.tasks.items).toEqual([{ id: "t1", title: "Fix AC", status: "in progress", priority: "high", due: "2027-03-01" }]);
  // A property with nothing yet reads as zeros and no reviews.
  expect(dashboardOf({})).toMatchObject({ rooms: { total: 0 }, reviews: { average: null, count: 0, recent: [] }, tasks: { open: 0, items: [] } });
});

test("a task typed at the desk becomes a ticket of the property", () => {
  const P = "00000000-0000-4000-8000-0000000000aa";
  expect(newTask({ title: " Fix AC ", description: "Room 4", priority: "high", due: "2027-03-01" }, P)).toEqual({ title: "Fix AC", description: "Room 4", type: "TASK", priority: "HIGH", referenceType: "PROPERTY", referenceId: P, dueDate: "2027-03-01T23:59:59Z" });
  expect(newTask({ title: "Restock", priority: "low" }, P)).not.toHaveProperty("dueDate");
  for (const bad of [{ title: "", priority: "low" }, { title: "x", priority: "urgent" }, { title: "x", priority: "low", due: "2027-02-30" }, { title: "x".repeat(121), priority: "low" }]) expect(newTask(bad, P)).toBeUndefined();
});

test("the hotel report works out rates, changes and profit, and an empty one is all zeros", () => {
  const months = [100, 200, ...Array(10).fill(0)];
  const r = reportOf({
    currency: "GHS", from: "2026-03-01", to: "2026-03-31", year: 2026, rooms: 10,
    revenue: { total: 3000, previous: 2000, byMonth: months, byMonthLastYear: [], byChannel: [{ name: "BOOKING_COM", amount: 2000 }, { name: "DIRECT", amount: 1000 }, { name: "PHONE", amount: 0 }], byRoomType: [{ name: "Deluxe", amount: 3000 }] },
    occupancy: { nightsSold: 155, nightsAvailable: 310, previousNightsSold: 62, stays: 20, averageStay: 2.5, soldByMonth: [31, ...Array(11).fill(0)], soldByMonthLastYear: [], days: [{ date: "2026-03-01", sold: 5, arrivals: 2, departures: 1 }], byRoomType: [{ type: "Deluxe", rooms: 6, nightsSold: 93, nightsAvailable: 186 }, { type: "", rooms: 4, nightsSold: 62, nightsAvailable: 124 }], byWeekday: [50, 0, 0, 0, 0, 0, 0] },
    expenses: { total: 1200, previous: 0, byMonth: [], byCategory: [{ name: "ELECTRICITY", amount: 1200 }] },
  });
  expect(r.revenue).toMatchObject({ total: "GH₵3,000.00", change: 50, adr: expect.stringContaining("19.35"), revpar: expect.stringContaining("9.68") });
  expect(r.revenue.channels).toEqual([{ name: "Booking.com", value: 2000 }, { name: "Direct", value: 1000 }]);
  expect(r.revenue.months.slice(0, 3)).toEqual([100, 200, 0]);
  expect(r.occupancy).toMatchObject({ rate: 50, change: 150, stays: 20, averageStay: 2.5 });
  expect(r.occupancy.months[0]).toBe(10);
  expect(r.occupancy.days[0]).toMatchObject({ rate: 50, arrivals: 2 });
  expect(r.occupancy.roomTypes).toEqual([{ name: "Deluxe", rooms: 6, sold: 93, rate: 50 }, { name: "Other rooms", rooms: 4, sold: 62, rate: 50 }]);
  expect(r.expenses).toMatchObject({ change: null, categories: [{ name: "Electricity", value: 1200 }] });
  expect(r.profit).toMatchObject({ value: 1800, margin: 60 });
  expect(reportOf({})).toMatchObject({ revenue: { value: 0, change: null }, occupancy: { rate: 0 }, profit: { margin: null } });
});

test("the account shows the signed-in person, and only a name and phone can be changed about them", () => {
  expect(accountOf({ id: "u1", firstName: "Ama", lastName: "Mensah", email: "ama@elysium.example", phoneNumber: "0244", roleIds: [{ id: "r0", name: "AUTH_REGULAR_USER" }, { id: "r1", name: "STOCKLY_REC" }, { id: "r2", name: "ADMIN" }] })).toEqual({ id: "u1", firstName: "Ama", lastName: "Mensah", email: "ama@elysium.example", phone: "0244", role: "Reception, Administrator", admin: true, manager: false });
  expect(accountOf({ roleIds: [{ name: "HOTEL_MANAGER" }] }).manager).toBe(true);
  expect(accountOf({})).toEqual({ id: "", firstName: "", lastName: "", email: "", phone: "", role: "", admin: false, manager: false });
  expect(profileChange({ firstName: " Ama ", lastName: "Mensah", phone: "", email: "x@y.z", roleIds: ["r"] })).toEqual({ firstName: "Ama", lastName: "Mensah", phoneNumber: "" });
  expect(profileChange({ firstName: "", lastName: "Mensah" })).toBeUndefined();
  expect(profileChange({ firstName: "Ama", lastName: "Mensah", phone: "1".repeat(21) })).toBeUndefined();
});

test("a password change needs the current one, 8 or more characters, a matching confirmation, and a different password", () => {
  expect(passwordChange({ currentPassword: "old-pass-1", newPassword: "new-pass-22", confirmPassword: "new-pass-22" })).toEqual({ ok: true, change: { currentPassword: "old-pass-1", newPassword: "new-pass-22", confirmPassword: "new-pass-22" } });
  for (const [said, message] of [
    [{ newPassword: "new-pass-22", confirmPassword: "new-pass-22" }, "Enter your current password."],
    [{ currentPassword: "a", newPassword: "short", confirmPassword: "short" }, "Use at least 8 characters for the new password."],
    [{ currentPassword: "a", newPassword: "new-pass-22", confirmPassword: "other-pass" }, "The new password and its confirmation are not the same."],
    [{ currentPassword: "same-pass-1", newPassword: "same-pass-1", confirmPassword: "same-pass-1" }, "Choose a password different from the current one."],
  ] as const) expect(passwordChange(said)).toEqual({ ok: false, message });
});

test("Hotel Information reads the property and asks for only what it can change", () => {
  expect(hotelOf({ id: "p1", name: "Elysium Suites", description: null, addressId: "a1", addressLine1: "5 Palm Rd", city: "Accra", region: "Greater Accra", country: "Ghana", postalCode: "GA1", contactPhone: "+233 30 000", contactEmail: "desk@elysium.example" })).toEqual({
    id: "p1", name: "Elysium Suites", description: "", address1: "5 Palm Rd", address2: "", city: "Accra", state: "Greater Accra", country: "Ghana", postalCode: "GA1", phone: "+233 30 000", email: "desk@elysium.example", hasAddress: true,
  });
  expect(hotelOf({}).hasAddress).toBe(false);
  expect(hotelChange({ name: " Elysium ", description: "", address1: "5 Palm Rd", city: "Accra", state: "", country: "Ghana", postalCode: "", phone: "+233 30 000", email: "", id: "x", status: "ARCHIVED" })).toEqual({
    ok: true,
    property: { name: "Elysium", description: "", contactPhone: "+233 30 000", contactEmail: "" },
    address: { address1: "5 Palm Rd", address2: "", postalCode: "", cityName: "Accra", regionName: "", countryName: "Ghana" },
  });
  // no address typed at all leaves the property's address alone
  expect(hotelChange({ name: "Elysium" })).toMatchObject({ ok: true, address: undefined });
  for (const [said, message] of [
    [{ name: "" }, "Give the hotel a name."],
    [{ name: "E", email: "not-an-email" }, "Give a valid email address, or leave it blank."],
    [{ name: "E", city: "Accra" }, "Give the street address."],
    [{ name: "E", postalCode: "1".repeat(21), address1: "x" }, "The postal code can be up to 20 characters."],
    [{ name: 5 }, "The hotel name couldn't be read."],
  ] as const) expect(hotelChange(said)).toEqual({ ok: false, message });
});

test("staffInvite checks the person and their roles", () => {
  const ok = staffInvite({ firstName: " Ama ", lastName: "Mensah", email: "Ama@Elysium.example", phone: "", roles: ["HOTEL_FRONT_DESK", "HOTEL_FRONT_DESK"] });
  expect(ok).toEqual({ ok: true, invite: { firstName: "Ama", lastName: "Mensah", email: "ama@elysium.example", phone: "", roles: ["HOTEL_FRONT_DESK"] } });
  expect(staffInvite({ firstName: "Ama", lastName: "", email: "a@b.co", roles: ["HOTEL_MANAGER"] }).ok).toBe(false);
  expect(staffInvite({ firstName: "Ama", lastName: "M", email: "nope", roles: ["HOTEL_MANAGER"] }).ok).toBe(false);
  expect(staffInvite({ firstName: "Ama", lastName: "M", email: "a@b.co", roles: [] }).ok).toBe(false);
  expect(staffInvite({ firstName: "Ama", lastName: "M", email: "a@b.co", phone: "1".repeat(21), roles: ["HOTEL_MANAGER"] }).ok).toBe(false);
});

test("roleNames and roleLevels refuse anything that is not a role list or a set of levels", () => {
  expect(roleNames(["HOTEL_MANAGER", "STOCKLY_REC"])).toEqual(["HOTEL_MANAGER", "STOCKLY_REC"]);
  expect(roleNames(["hotel manager"])).toBeUndefined();
  expect(roleNames("HOTEL_MANAGER")).toBeUndefined();
  expect(roleLevels({ bookings: "edit", settings: "none" })).toEqual({ bookings: "edit", settings: "none" });
  expect(roleLevels({ bookings: "admin" })).toBeUndefined();
  expect(roleLevels([])).toBeUndefined();
});

const RATE = (o: Record<string, unknown>) => ({ active: true, priceUnit: "per_night", priority: 0, startDate: "2027-03-01T00:00:00Z", endDate: "2027-03-31T00:00:00Z", applicableDays: [], ...o });

test("a night is priced by the rate that covers it: higher priority first, then the later start; a room's, then its type's, then the property's, then the base", () => {
  const rates = [
    RATE({ unitId: null, price: 900, name: "hotel-wide" }),
    RATE({ unitId: "kind", price: 1000, priority: 1 }),
    RATE({ unitId: "kind", price: 1100, priority: 1, startDate: "2027-03-10T00:00:00Z" }),
    RATE({ unitId: "room", price: 1500, startDate: "2027-03-20T00:00:00Z", endDate: "2027-03-20T00:00:00Z" }),
    RATE({ unitId: "kind", price: 5, active: false }),
    RATE({ unitId: "kind", price: 7000, priceUnit: "per_week" }),
  ];
  const p = stayPrice(rates, { room: "room", kind: "kind" }, 800, "2027-03-09", "2027-03-12");
  expect(p.nights).toEqual([1000, 1100, 1100]);
  expect(p.total).toBe(3200);
  expect(p.average).toBe(1066.67);
  expect(p.fromRates).toBe(true);
  expect(stayPrice(rates, { room: "room", kind: "kind" }, 800, "2027-03-20", "2027-03-21").nights).toEqual([1500]);
  expect(stayPrice(rates, { kind: "other" }, 800, "2027-03-05", "2027-03-06").nights).toEqual([900]);
  const none = stayPrice([], { kind: "kind" }, 800, "2027-03-05", "2027-03-07");
  expect(none).toMatchObject({ nights: [800, 800], total: 1600, fromRates: false, minStay: 0 });
});

test("a rate for certain days applies only on them, and its minimum stay is the first night's", () => {
  const weekend = RATE({ unitId: "kind", price: 2000, priority: 5, applicableDays: ["FRIDAY", "SATURDAY"], minStayNights: 2 });
  // 2027-03-05 is a Friday.
  const p = stayPrice([weekend], { kind: "kind" }, 1000, "2027-03-04", "2027-03-07");
  expect(p.nights).toEqual([1000, 2000, 2000]);
  expect(p.minStay).toBe(0);
  expect(stayPrice([weekend], { kind: "kind" }, 1000, "2027-03-05", "2027-03-06").minStay).toBe(2);
  expect(bookingProblem(newBooking({ checkIn: "2099-03-05", checkOut: "2099-03-06", rooms: [{ unitId: U1, adults: 1 }], guest: { firstName: "A", lastName: "B", email: "a@b.co", phone: "024" } })!, rooms, [], "p1", [RATE({ unitId: null, price: 1, startDate: "2099-01-01T00:00:00Z", endDate: "2099-12-31T00:00:00Z", minStayNights: 3 })])).toBe("Chara I needs at least 3 nights from 2099-03-05.");
});

test("the room types offered with dates carry what the rates make of them", () => {
  const kinds = bookingOptions(rooms, [], { from: "2027-03-11", to: "2027-03-13" }, [RATE({ unitId: null, price: 1500 })]);
  expect(kinds[0]).toMatchObject({ rate: 1500, total: 3000 });
  expect(bookingOptions(rooms, [])[0]).toMatchObject({ rate: 1200 });
});

const TYPES = [
  { id: "k1", unitType: "ROOM_TYPE", name: "Studio Suites", code: "RS1", basePrice: 1200, currency: "GHS", maxGuests: 2 },
  { id: "k2", unitType: "ROOM_TYPE", name: "Penthouse", code: "RS2", basePrice: 5500, currency: "GHS", maxGuests: 4 },
  { id: "r1", unitType: "STUDIO", name: "Chara I", code: "C1", parentUnitId: "k1" },
  { id: "r2", unitType: "STUDIO", name: "Old", code: "C2", parentUnitId: "k1", active: false },
];

test("room types are listed with the rooms under them, not counting removed ones", () => {
  expect(kindRows(TYPES)).toEqual([
    { id: "k2", name: "Penthouse", rooms: 0, rate: 5500, currency: "GHS", maxGuests: 4 },
    { id: "k1", name: "Studio Suites", rooms: 1, rate: 1200, currency: "GHS", maxGuests: 2 },
  ]);
});

test("a new room type needs a name, a rate and guests, and a name no other type has; its code is made from the name", () => {
  const ok = newKind("p1", { name: " Garden  Suite ", rate: 2100, maxGuests: 3 }, TYPES);
  expect(ok).toEqual({ ok: true, unit: { propertyId: "p1", code: "GARDEN-SUITE", name: "Garden Suite", unitType: "ROOM_TYPE", status: "AVAILABLE", basePrice: 2100, currency: "GHS", priceUnit: "NIGHT", maxGuests: 3 } });
  expect(newKind("p1", { name: "penthouse", rate: 1, maxGuests: 1 }, TYPES)).toMatchObject({ ok: false });
  expect(newKind("p1", { name: "X", rate: 0, maxGuests: 1 }, TYPES)).toMatchObject({ ok: false });
  expect(newKind("p1", { name: "X", rate: 10, maxGuests: 1.5 }, TYPES)).toMatchObject({ ok: false });
  expect(newKind("p1", { name: "", rate: 10, maxGuests: 1 }, TYPES)).toMatchObject({ ok: false });
});

test("rates are listed with the type they are for, and typed rates are checked before they are kept", () => {
  const rows = rateRows([{ id: "a", name: "Peak", unitId: "k1", startDate: "2027-12-01T00:00:00Z", endDate: "2027-12-31T00:00:00Z", applicableDays: ["SATURDAY", "FRIDAY"], price: 1800, currency: "GHS", priceUnit: "per_night", minStayNights: 1, priority: 2, active: true }, { id: "b", name: "Hotel", price: 900, startDate: "2027-01-01T00:00:00Z", endDate: "2027-01-31T00:00:00Z", priceUnit: "per_week" }], TYPES);
  expect(rows[0]).toMatchObject({ id: "b", kindName: "All rooms", nightly: false, days: [], minStay: 0 });
  expect(rows[1]).toMatchObject({ id: "a", kind: "k1", kindName: "Studio Suites", from: "2027-12-01", to: "2027-12-31", days: ["FRIDAY", "SATURDAY"], minStay: 0, nightly: true });
  const said = { name: "Peak", kind: "k1", from: "2027-12-01", to: "2027-12-31", price: 1800, days: ["FRIDAY"], minStay: 2, priority: 3 };
  expect(rateInput("p1", said, TYPES)).toEqual({ ok: true, rate: { propertyId: "p1", unitId: "k1", name: "Peak", startDate: "2027-12-01T00:00:00Z", endDate: "2027-12-31T00:00:00Z", applicableDays: ["FRIDAY"], price: 1800, currency: "GHS", priceUnit: "per_night", minStayNights: 2, priority: 3, active: true } });
  expect(rateInput("p1", { ...said, kind: "" , days: [] }, TYPES)).toMatchObject({ ok: true, rate: { applicableDays: [], minStayNights: 2 } });
  for (const bad of [{ name: "" }, { to: "2027-11-30" }, { price: 0 }, { kind: "nope" }, { days: ["FUNDAY"] }, { minStay: 0 }, { priority: 1.5 }, { from: "2027-02-30" }])
    expect(rateInput("p1", { ...said, ...bad }, TYPES)).toMatchObject({ ok: false });
});

test("the cancellation policy page shows what is saved, or the desk's own wording; only titled sections are kept", () => {
  expect(policyPage(null)).toMatchObject({ saved: false });
  expect(policyPage(undefined).sections[0].body).toContain("48 hours");
  expect(policyPage({ sections: [{ title: "A", body: "B" }] })).toEqual({ saved: true, sections: [{ title: "A", body: "B" }] });
  expect(policyInput({ sections: [{ title: " A ", body: " B " }] })).toEqual({ sections: [{ title: "A", body: "B" }] });
  expect(policyInput({ sections: [] })).toBeUndefined();
  expect(policyInput({ sections: [{ title: "", body: "x" }] })).toBeUndefined();
  expect(policyInput({})).toBeUndefined();
});

// ==================== LOYALTY ====================

const CORE_PROGRAM = {
  set: true,
  active: true,
  name: "Elysium Rewards",
  earningText: "Earn on every stay.",
  terms: "Points expire after two years.",
  earn: { pointsPerCurrency: 0.1, minSpend: 500, maxPoints: 2000, currency: "GHS" },
  tiers: [{ id: "t1", name: "Silver", threshold: 1000, multiplier: 1.5, perks: "Late check-out" }],
  rewards: [{ id: "r1", name: "GH₵50 off", pointsCost: 500, value: 50, currency: "GHS", redeemed: 3 }, { id: "r2", name: "Late check-out", pointsCost: 200, value: null, currency: "GHS", redeemed: 0 }],
  stats: { members: 4, pointsIssued: 9000, pointsRedeemed: 1500, mostPopularReward: "GH₵50 off" },
};

test("the loyalty programme is shown with its earning rule in a sentence", () => {
  const view = loyaltyView(CORE_PROGRAM);
  expect(view.set).toBe(true);
  expect(view.name).toBe("Elysium Rewards");
  expect(view.earningLine).toBe("0.1 points for every GH₵1 paid for a stay, on stays of GH₵500.00 or more, up to 2,000 points a stay.");
  expect(view.tiers).toEqual([{ id: "t1", name: "Silver", threshold: 1000, multiplier: 1.5, perks: "Late check-out" }]);
  expect(view.rewards.map((r) => [r.name, r.cost, r.worthText, r.redeemed])).toEqual([["GH₵50 off", 500, "GH₵50.00 off", 3], ["Late check-out", 200, "No discount", 0]]);
  expect(view.stats).toEqual({ members: 4, issued: 9000, redeemed: 1500, popular: "GH₵50 off" });
});

test("a programme nobody has set up is shown empty and off", () => {
  const view = loyaltyView({ set: false, active: false, name: "", earn: { currency: "GHS" }, tiers: [], rewards: [], stats: { members: 0 } });
  expect(view).toMatchObject({ set: false, active: false, perCurrency: null, earningLine: "", tiers: [], rewards: [] });
});

const SAID = { name: " Elysium Rewards ", active: true, perCurrency: "0.1", minSpend: "", cap: "", earningText: "Earn on stays", terms: "", tiers: [{ name: "Silver", threshold: "1000", multiplier: "1.5", perks: "Late check-out" }], rewards: [{ name: "GH₵50 off", cost: "500", worth: "50" }, { name: "Late check-out", cost: 200, worth: "" }] };

test("the programme typed at the desk becomes what the core API keeps", () => {
  const checked = loyaltyInput(SAID);
  expect(checked.ok).toBe(true);
  if (!checked.ok) return;
  expect(checked.program).toEqual({
    name: "Elysium Rewards",
    earningText: "Earn on stays",
    terms: "",
    active: true,
    earn: { pointsPerCurrency: 0.1, minSpend: null, maxPoints: null, currency: "GHS" },
    tiers: [{ name: "Silver", threshold: 1000, multiplier: 1.5, perks: "Late check-out" }],
    rewards: [{ name: "GH₵50 off", pointsCost: 500, value: 50, freeNight: false, expiresOn: null }, { name: "Late check-out", pointsCost: 200, value: null, freeNight: false, expiresOn: null }],
  });
});

test("a programme with nothing to earn, a bad tier or a bad reward is refused in words", () => {
  const message = (change: object) => {
    const checked = loyaltyInput({ ...SAID, ...change });
    return checked.ok ? "ok" : checked.message;
  };
  expect(message({ name: " " })).toMatch(/name/);
  expect(message({ perCurrency: "0" })).toMatch(/switch the programme off/);
  expect(message({ perCurrency: "" })).toMatch(/how many points/);
  expect(message({ perCurrency: "0", active: false })).toBe("ok");
  expect(message({ tiers: [{ name: "A", threshold: "10" }, { name: "B", threshold: "10" }] })).toMatch(/same number of points/);
  expect(message({ tiers: [{ name: "A", threshold: "10" }, { name: "a", threshold: "20" }] })).toMatch(/same name/);
  expect(message({ tiers: [{ name: "A", threshold: "-1" }] })).toMatch(/whole number from 0/);
  expect(message({ tiers: [{ name: "A", threshold: "5", multiplier: "0.5" }] })).toMatch(/multiplier/);
  expect(message({ rewards: [{ name: "Free night", cost: "0" }] })).toMatch(/points cost/);
  expect(message({ rewards: [{ name: "Free night", cost: "10", worth: "-5" }] })).toMatch(/can't be negative/);
  expect(message({ rewards: [{ name: "x", cost: 5, id: "nope" }] })).toMatch(/couldn't be read/);
  expect(message({ earningText: "x".repeat(1001) })).toMatch(/1,000/);
});

test("members are listed with their tier and points", () => {
  expect(memberRows([{ id: "a1", name: "Ama Mensah", email: "ama@example.com", tier: null, points: 120, lifetime: 900, status: "ACTIVE" }]))
    .toEqual([{ id: "a1", name: "Ama Mensah", email: "ama@example.com", tier: "-", points: 120, lifetime: 900, status: "Active" }]);
});

test("a booking's guest shows what they have and what they could spend", () => {
  const view = bookingLoyalty({
    bookingId: "b1", currency: "GHS", guest: "Ama Mensah", programOn: true, member: true, points: 600, lifetime: 600, tier: "Silver", nextTier: "Gold", toNextTier: 400, willEarn: 0, earned: true,
    rewards: [{ id: "r1", name: "GH₵50 off", pointsCost: 500, value: 50, canUse: true, why: null }, { id: "r2", name: "Free night", pointsCost: 5000, value: 400, canUse: false, why: "Needs 4400 more points." }],
  });
  expect(view).toMatchObject({ member: true, points: 600, tier: "Silver", nextTier: "Gold", toNextTier: 400, earned: true });
  expect(view.rewards).toEqual([
    { id: "r1", name: "GH₵50 off", cost: 500, worthText: "GH₵50.00 off", canUse: true, why: "" },
    { id: "r2", name: "Free night", cost: 5000, worthText: "GH₵400.00 off", canUse: false, why: "Needs 4400 more points." },
  ]);
});

// ==================== ATTENDANCE ====================

test("attendance reads Working while a stretch is open, Check Out once it is closed, and a day recorded whole as what it was", () => {
  const { rows, truncated } = attendanceRows(
    {
    truncated: true,
    rows: [
      { id: "a1", userId: "11111111-1111-4111-8111-111111111111", number: "798", name: "Pearl Adzoko", email: "p@x.com", role: "Hotel Manager", date: "2026-12-07", clockIn: "2026-12-07T22:59:01Z", clockOut: null, minutes: 95, status: "PRESENT", source: "KIOSK", notes: null },
      { id: "a2", userId: "11111111-1111-4111-8111-111111111111", number: "798", name: "Pearl Adzoko", email: "p@x.com", role: "Hotel Manager", date: "2026-12-06", clockIn: "2026-12-06T08:00:00Z", clockOut: "2026-12-06T16:30:00Z", minutes: 510, status: "PRESENT", source: "WEB", notes: "Covered a shift" },
      { id: "a3", userId: "22222222-2222-4222-8222-222222222222", number: null, name: "Kofi Boateng", email: "k@x.com", role: "", date: "2026-12-05", clockIn: null, clockOut: null, minutes: null, status: "ON_LEAVE", source: null, notes: null },
      { id: "a4", userId: "22222222-2222-4222-8222-222222222222", number: "9", name: "Kofi Boateng", email: "k@x.com", role: "", date: "2026-12-01", clockIn: "2026-12-01T08:00:00Z", clockOut: null, minutes: 29000, status: "PRESENT", source: "KIOSK", notes: null },
    ],
  },
    "2026-12-07",
  );
  expect(truncated).toBe(true);
  expect(rows.map((r) => [r.status, r.checkIn, r.checkOut, r.stayTime])).toEqual([["Working", "10:59 PM", "--", "1h 35m"], ["Check Out", "08:00 AM", "04:30 PM", "8h 30m"], ["On leave", "--", "--", "--"], ["Not closed", "08:00 AM", "--", "--"]]);
  expect(rows[0]).toMatchObject({ staffId: "798", name: "Pearl Adzoko", role: "Hotel Manager", date: "Dec 7, 2026", day: "2026-12-07", source: "Kiosk" });
  expect(rows[1].notes).toBe("Covered a shift");
  expect(rows[2].staffId).toBe("22222222");
});

test("no attendance is an empty list", () => {
  expect(attendanceRows(null)).toEqual({ truncated: false, rows: [] });
  // The route hands the screen the list itself, which is what its hook reads.
  expect(Array.isArray(attendanceRows({ rows: [] }).rows)).toBe(true);
});

// ==================== STAFF ====================

test("staff are listed with their HR details, and someone with none is said to have none", () => {
  const { departments, people } = staffDirectory({
    departments: [{ id: "d1", name: "Housekeeping" }],
    people: [
      { userId: "11111111-1111-4111-8111-111111111111", profileId: "p1", number: "003", name: "Ama Mensah", email: "a@x.com", phone: "024", role: "General Manager", active: true, departmentId: "d1", department: "Housekeeping", jobTitle: "Head", type: "FULL_TIME", status: "ON_LEAVE", hireDate: "2026-01-05" },
      { userId: "22222222-2222-4222-8222-222222222222", profileId: null, number: null, name: "Kofi Boateng", email: "k@x.com", phone: null, role: "", active: false, departmentId: null, department: null, jobTitle: null, type: null, status: null, hireDate: null },
    ],
  });
  expect(departments).toEqual([{ id: "d1", name: "Housekeeping" }]);
  expect(people[0]).toMatchObject({ profileId: "p1", staffId: "003", department: "Housekeeping", jobTitle: "Head", typeName: "Full time", status: "ON_LEAVE", statusName: "On leave", hired: "Jan 5, 2026", signIn: true });
  expect(people[1]).toMatchObject({ profileId: "", staffId: "22222222", statusName: "No HR details yet", hired: "-", signIn: false, department: "", jobTitle: "" });
});

test("HR details typed at the desk become what the core API keeps; empty fields are left alone", () => {
  const departments = [{ id: "11111111-1111-4111-8111-111111111111" }];
  const ok = staffProfileInput({ user: "x", department: "11111111-1111-4111-8111-111111111111", jobTitle: " Head cleaner ", type: "PART_TIME", status: "ON_LEAVE", hireDate: "2026-01-05" }, departments, "2026-12-21");
  expect(ok).toEqual({ ok: true, change: { departmentId: "11111111-1111-4111-8111-111111111111", jobTitle: "Head cleaner", employmentType: "PART_TIME", employmentStatus: "ON_LEAVE", hireDate: "2026-01-05" } });
  expect(staffProfileInput({ user: "x", jobTitle: "" }, departments, "2026-12-21")).toEqual({ ok: true, change: {} });
  // A blank box over something that is set takes it away; over nothing it does nothing; a box that was not sent is left alone.
  const set = { departmentId: "11111111-1111-4111-8111-111111111111", jobTitle: "Head cleaner", hireDate: "2026-01-05" };
  expect(staffProfileInput({ user: "x", department: "", jobTitle: "", hireDate: "" }, departments, "2026-12-21", set)).toEqual({ ok: true, change: { jobTitle: "", clearDepartment: true, clearHireDate: true } });
  expect(staffProfileInput({ user: "x", department: "", jobTitle: "", hireDate: "" }, departments, "2026-12-21", {})).toEqual({ ok: true, change: {} });
  expect(staffProfileInput({ user: "x", status: "ON_LEAVE" }, departments, "2026-12-21", set)).toEqual({ ok: true, change: { employmentStatus: "ON_LEAVE" } });
  expect(staffProfileInput({ user: "x", status: "TERMINATED" }, departments, "2026-12-21")).toEqual({ ok: true, change: { employmentStatus: "TERMINATED", terminationDate: "2026-12-21" } });
});

test("HR details that make no sense are refused in words", () => {
  const message = (said: object) => {
    const checked = staffProfileInput({ user: "x", ...said }, [{ id: "11111111-1111-4111-8111-111111111111" }], "2026-12-21");
    return checked.ok ? "ok" : checked.message;
  };
  expect(message({ department: "22222222-2222-4222-8222-222222222222" })).toMatch(/department/);
  expect(message({ type: "SLAVE" })).toMatch(/kind of work/);
  expect(message({ status: "FIRED" })).toMatch(/status/);
  expect(message({ hireDate: "2027-01-01" })).toMatch(/no later than today/);
  expect(message({ hireDate: "yesterday" })).toMatch(/no later than today/);
  expect(message({ jobTitle: "x".repeat(151) })).toMatch(/150/);
});

const PROP = "00000000-0000-4000-8000-0000000000aa";
const PERSON = "00000000-0000-4000-8000-0000000000b1";

test("a task may carry a room, a kind and someone to do it", () => {
  expect(newTask({ title: "Turn down 101", priority: "low", room: " 101 ", kind: "Housekeeping", assignee: PERSON }, PROP)).toEqual({
    title: "Turn down 101", description: "", type: "TASK", priority: "LOW", referenceType: "PROPERTY", referenceId: PROP, assigneeId: PERSON, metadata: { room: "101", kind: "Housekeeping" },
  });
  for (const bad of [{ kind: "Spa" }, { room: "x".repeat(21) }, { room: 5 }, { assignee: "nobody" }]) expect(newTask({ title: "x", priority: "low", ...bad }, PROP)).toBeUndefined();
});

test("tasks are the property's own, open first and soonest due first", () => {
  const t = (over: object) => ({ id: "t", ticketNumber: "T-1", type: "TASK", referenceId: PROP, title: "x", status: "OPEN", priority: "MEDIUM", ...over });
  const rows = taskRows([
    t({ id: "a", ticketNumber: "T-1", status: "RESOLVED" }),
    t({ id: "b", ticketNumber: "T-2", dueDate: "2027-03-05T23:59:59Z", priority: "CRITICAL", assigneeId: PERSON, assigneeName: "Kofi", metadata: { room: "101", kind: "Guest Services" }, commentCount: 2 }),
    t({ id: "c", ticketNumber: "T-3", dueDate: "2027-03-02T23:59:59Z", status: "IN_PROGRESS" }),
    t({ id: "d", referenceId: "other" }),
    t({ id: "e", type: "SUPPORT" }),
  ], PROP);
  expect(rows.map((r) => r.id)).toEqual(["c", "b", "a"]);
  expect(rows[0]).toMatchObject({ status: "In progress", due: "2027-03-02", kind: "Task", priority: "medium" });
  expect(rows[1]).toMatchObject({ room: "101", kind: "Guest Services", priority: "high", assignee: "Kofi", assigneeId: PERSON, comments: 2 });
  expect(rows[2].status).toBe("Done");
});

test("a task change is a status, a priority or an assignee, and nothing else", () => {
  expect(taskChange({ status: "In progress" })).toEqual({ status: "IN_PROGRESS" });
  expect(taskChange({ status: "Done", priority: "high", assignee: PERSON })).toEqual({ status: "RESOLVED", priority: "HIGH", assignee: PERSON });
  expect(taskChange({ assignee: "" })).toEqual({ assignee: null });
  for (const bad of [{}, { status: "Closed" }, { priority: "urgent" }, { assignee: "nobody" }]) expect(taskChange(bad)).toBeUndefined();
});

test("comments read oldest first", () => {
  expect(taskComments([{ id: "2", content: "b", createdAt: "2027-01-02T00:00:00Z", authorName: "Ama" }, { id: "1", content: "a", createdAt: "2027-01-01T00:00:00Z" }]).map((c) => [c.text, c.author])).toEqual([["a", "Someone"], ["b", "Ama"]]);
});

test("work orders read with what can be done next, open ones first", () => {
  const w = (over: object) => ({ id: "w", woNumber: "WO-1", title: "Fix AC", status: "OPEN", priority: "HIGH", ...over });
  const rows = maintenanceRows({ content: [w({ id: "a", status: "COMPLETED", completedAt: "2027-03-01T10:00:00Z" }), w({ id: "b", status: "IN_PROGRESS", unitId: PROP, unitName: "101", scheduledAt: "2027-03-04T08:00:00Z", assignedToUserId: PERSON, assignedToName: "Kofi" }), w({ id: "c", status: "ON_HOLD" })] });
  expect(rows.map((r) => r.id)).toEqual(["b", "c", "a"]);
  expect(rows[0]).toMatchObject({ status: "In progress", room: "101", roomId: PROP, scheduled: "2027-03-04", assignee: "Kofi", priority: "high", actions: ["hold", "complete", "cancel"] });
  expect(rows[1]).toMatchObject({ status: "On hold", actions: ["start", "cancel"] });
  expect(rows[2]).toMatchObject({ status: "Done", completed: "2027-03-01", actions: [] });
  expect(maintenanceRows({ content: [w({ status: "OPEN" }), w({ status: "ASSIGNED" })] }).map((r) => r.actions)).toEqual([["assign", "cancel"], ["start", "complete", "cancel"]]);
  expect(maintenanceRows(null)).toEqual([]);
});

test("a work order needs a name and a priority; room, day and person are checked when given", () => {
  expect(newWorkOrder({ title: " Fix AC ", priority: "high", room: PROP, scheduled: "2027-03-04", assignee: PERSON }, PROP)).toEqual({ title: "Fix AC", description: "", priority: "HIGH", propertyId: PROP, unitId: PROP, scheduledAt: "2027-03-04T08:00:00Z", assignedToUserId: PERSON });
  expect(newWorkOrder({ title: "Fix AC", priority: "low" }, PROP)).not.toHaveProperty("unitId");
  for (const bad of [{ title: "", priority: "low" }, { title: "x", priority: "urgent" }, { title: "x", priority: "low", room: "101" }, { title: "x", priority: "low", scheduled: "2027-02-30" }, { title: "x", priority: "low", assignee: "me" }]) expect(newWorkOrder(bad, PROP)).toBeUndefined();
});

test("a change the core API can't make from where the thing stands is told in words, but a sign-out is not hidden", async () => {
  const refuse = (status: number, code: string, message: string) => Object.assign(new Error(message), { status, code });
  await expect(orRefuse(async () => { throw Object.assign(new Error("x"), { status: 502 }); }, refuse, "job")).rejects.toMatchObject({ status: 409, message: "That job can't be changed that way from where it stands." });
  await expect(orRefuse(async () => { throw Object.assign(new Error("x"), { status: 401 }); }, refuse, "job")).rejects.toMatchObject({ status: 401 });
  await expect(orRefuse(async () => 5, refuse, "job")).resolves.toBe(5);
});

const WHO = "00000000-0000-4000-8000-0000000000b1";

test("the roster reads people, and shifts with their kind in words and hours as HH:MM", () => {
  const r = shiftRoster({ from: "2027-03-01", to: "2027-03-31", people: [{ userId: WHO, name: "Kofi", role: "Front Desk" }], shifts: [{ id: "s1", userId: WHO, date: "2027-03-02", kind: "EVENING", start: "23:00:00", end: "07:00", notes: null }] });
  expect(r.people).toEqual([{ id: WHO, name: "Kofi", role: "Front Desk" }]);
  expect(r.shifts).toEqual([{ id: "s1", userId: WHO, date: "2027-03-02", kind: "Evening", start: "23:00", end: "07:00", notes: "" }]);
  expect(shiftRoster(null).shifts).toEqual([]);
});

test("a shift is a person, days, a kind and hours that come as a pair", () => {
  expect(shiftInput({ user: WHO, from: "2027-03-01", to: "2027-03-05", kind: "Morning" }, true)).toEqual({ userId: WHO, from: "2027-03-01", to: "2027-03-05", kind: "MORNING", notes: "" });
  expect(shiftInput({ user: WHO, from: "2027-03-01", kind: "Evening", start: "22:00", end: "06:00", notes: " cover " }, true)).toEqual({ userId: WHO, from: "2027-03-01", to: "2027-03-01", kind: "EVENING", start: "22:00", end: "06:00", notes: "cover" });
  expect(shiftInput({ kind: "Afternoon", start: "14:00", end: "22:00" }, false)).toEqual({ kind: "AFTERNOON", start: "14:00", end: "22:00", notes: "" });
  for (const bad of [{ kind: "Night" }, { kind: "Morning", start: "09:00" }, { kind: "Morning", start: "9am", end: "17:00" }, { kind: "Morning", start: "09:00", end: "09:00" }, { kind: "Morning", notes: "x".repeat(256) }]) expect(shiftInput({ user: WHO, from: "2027-03-01", ...bad }, true)).toBeUndefined();
  expect(shiftInput({ user: "me", from: "2027-03-01", kind: "Morning" }, true)).toBeUndefined();
  expect(shiftInput({ user: WHO, from: "2027-03-05", to: "2027-03-01", kind: "Morning" }, true)).toBeUndefined();
});

test("a room's cleaning priority and note: either may be left out, both are replaced, and anything else is refused", () => {
  expect(housekeepingDetailsInput({ priority: "HIGH", note: "  VIP in at 2pm " })).toEqual({ priority: "HIGH", note: "VIP in at 2pm" });
  expect(housekeepingDetailsInput({})).toEqual({ priority: null, note: "" });
  expect(housekeepingDetailsInput({ priority: "", note: "" })).toEqual({ priority: null, note: "" });
  expect(housekeepingDetailsInput({ priority: "URGENT" })).toBeUndefined();
  expect(housekeepingDetailsInput({ priority: 1 })).toBeUndefined();
  expect(housekeepingDetailsInput({ note: "x".repeat(501) })).toBeUndefined();
  expect(housekeepingDetailsInput({ note: 5 })).toBeUndefined();
});

test("a block: a room is out of service for its nights only, the day it is back is free, and the dates must run forward", () => {
  const blocks = [{ unitId: "r1", startsOn: "2027-03-12", endsOn: "2027-03-15" }];
  expect(isBlocked(blocks, "r1", "2027-03-11", "2027-03-13")).toBe(true);
  expect(isBlocked(blocks, "r1", "2027-03-14", "2027-03-16")).toBe(true);
  expect(isBlocked(blocks, "r1", "2027-03-15", "2027-03-17")).toBe(false);
  expect(isBlocked(blocks, "r1", "2027-03-10", "2027-03-12")).toBe(false);
  expect(isBlocked(blocks, "r2", "2027-03-12", "2027-03-14")).toBe(false);
  expect(isBlocked([], "r1", "2027-03-12", "2027-03-14")).toBe(false);
  expect(blockDates({ from: "2027-03-12", to: "2027-03-15" })).toEqual({ from: "2027-03-12", to: "2027-03-15" });
  expect(blockDates({ from: "2027-03-12", to: "2027-03-12" })).toBeUndefined();
  expect(blockDates({ from: "2027-03-15", to: "2027-03-12" })).toBeUndefined();
  expect(blockDates({ from: "soon", to: "2027-03-12" })).toBeUndefined();
  expect(blockRows([{ id: "b", unitId: "r1", room: "102", startsOn: "2027-04-01", endsOn: "2027-04-03", reason: "Repaint" }, { id: "a", unitId: "r2", room: "101", startsOn: "2027-03-12", endsOn: "2027-03-15", reason: "Leak", notes: "Ceiling", workOrderId: "w1" }]).map((r) => [r.id, r.room, r.from, r.to, r.reason, r.notes, r.workOrderId])).toEqual([
    ["a", "101", "2027-03-12", "2027-03-15", "Leak", "Ceiling", "w1"],
    ["b", "102", "2027-04-01", "2027-04-03", "Repaint", "", ""],
  ]);
  // A job shows the stretch its room is out of service for.
  const rows = maintenanceRows({ content: [{ id: "w1", woNumber: "WO-1", title: "Leak", status: "OPEN", priority: "HIGH" }, { id: "w2", woNumber: "WO-2", title: "Paint", status: "OPEN", priority: "LOW" }] }, [{ workOrderId: "w1", startsOn: "2027-03-12", endsOn: "2027-03-15" }]);
  expect(rows.find((r) => r.id === "w1")).toMatchObject({ blockFrom: "2027-03-12", blockTo: "2027-03-15" });
  expect(rows.find((r) => r.id === "w2")?.blockFrom).toBeUndefined();
});

test("the cancellation rule is saved figures or Elysium's own; the deadline and the late refund follow it", () => {
  expect(cancellationRuleOf({})).toEqual({ freeHours: 48, lateRefundPercent: 50, checkInHour: 14 });
  expect(cancellationRuleOf({ cancellation: { freeHours: 24, lateRefundPercent: 0 } })).toEqual({ freeHours: 24, lateRefundPercent: 0, checkInHour: 14 });
  expect(cancellationRuleOf({ cancellation: { freeHours: -1, lateRefundPercent: 101 } })).toEqual({ freeHours: 48, lateRefundPercent: 50, checkInHour: 14 });
  const rule = { freeHours: 24, lateRefundPercent: 25, checkInHour: 12 };
  expect(cancellationDeadline("2027-03-11", rule)).toBe("2027-03-10T12:00:00.000Z");
  expect(cancellationPolicyText(rule)).toBe("Free until 24 hours before check-in");
  expect(cancellationPolicyText({ freeHours: 0, lateRefundPercent: 0, checkInHour: 14 })).toBe("Free until check-in");
  expect(cancellationOutcome({ amountPaid: 1000, cancellationDeadline: "2027-03-10T14:00:00.000Z" }, new Date("2027-03-11"), rule)).toEqual({ late: true, paid: 1000, refund: 250, kept: 750 });
  expect(cancellationRuleInput({ freeHours: 72, lateRefundPercent: 10 })).toEqual({ freeHours: 72, lateRefundPercent: 10, checkInHour: 14 });
  expect(cancellationRuleInput({ freeHours: 72, lateRefundPercent: 10, checkInHour: 15 })).toEqual({ freeHours: 72, lateRefundPercent: 10, checkInHour: 15 });
  expect(cancellationRuleInput({ freeHours: 72, lateRefundPercent: 10, checkInHour: 24 })).toBeUndefined();
  expect(cancellationRuleInput({ freeHours: 72.5, lateRefundPercent: 10 })).toBeUndefined();
  expect(cancellationRuleInput({ freeHours: 1000, lateRefundPercent: 10 })).toBeUndefined();
  expect(cancellationRuleInput({ freeHours: "7", lateRefundPercent: 10 })).toBeUndefined();
});

test("a reward can be a free night and can stop being offered on a day; both are checked", () => {
  const ok = loyaltyInput({ ...SAID, rewards: [{ name: "A free night", cost: 5000, worth: "", freeNight: true, expiresOn: "2027-12-31" }] });
  expect(ok.ok && ok.program.rewards).toEqual([{ name: "A free night", pointsCost: 5000, value: null, freeNight: true, expiresOn: "2027-12-31" }]);
  const both = loyaltyInput({ ...SAID, rewards: [{ name: "Night", cost: 5000, worth: "50", freeNight: true }] });
  expect(both.ok).toBe(false);
  const badDay = loyaltyInput({ ...SAID, rewards: [{ name: "Night", cost: 5000, worth: "", expiresOn: "31/12/2027" }] });
  expect(badDay.ok).toBe(false);
  const view = loyaltyView({ ...CORE_PROGRAM, rewards: [{ id: "r1", name: "A free night", pointsCost: 5000, value: null, currency: "GHS", redeemed: 0, freeNight: true, expiresOn: "2027-12-31" }] });
  expect(view.rewards[0]).toMatchObject({ worthText: "One free night", freeNight: true, expiresOn: "2027-12-31" });
});

test("the housekeeping report counts rooms by state and priority, housekeeping tasks and maintenance jobs", () => {
  const room = (over: object) => ({ id: "r", number: "1", type: "", floor: 1, status: "available", housekeeping: "CLEAN", ...over }) as never;
  const task = (over: object) => ({ id: "t", number: "", room: "", kind: "Housekeeping", title: "", description: "", due: "", assigneeId: "", assignee: "Ama", priority: "medium", status: "Pending", comments: 0, ...over }) as never;
  const job = (status: string) => ({ status }) as never;
  const report = housekeepingReport(
    [room({ housekeeping: "DIRTY", priority: "HIGH", note: "Extra towels" }), room({ housekeeping: "CLEANING" }), room({}), room({ status: "maintenance", priority: "LOW" })],
    [task({ due: "2027-03-01" }), task({ status: "In progress" }), task({ status: "Done", assignee: "Kojo" }), task({ kind: "Guest Services" }), task({ status: "Cancelled" })],
    [job("Pending"), job("In progress"), job("Done"), job("Done"), job("On hold")],
    [{ startsOn: "2027-03-01", endsOn: "2027-03-05" }, { startsOn: "2027-04-01", endsOn: "2027-04-05" }],
    "2027-03-02",
  );
  expect(report.states).toEqual([{ name: "Dirty", value: 1 }, { name: "Cleaning", value: 1 }, { name: "Cleaned", value: 1 }, { name: "Inspected", value: 0 }, { name: "Out of service", value: 1 }]);
  expect(report.priorities).toEqual([{ name: "High", value: 1 }, { name: "Normal", value: 2 }, { name: "Low", value: 1 }]);
  expect(report).toMatchObject({ rooms: 4, withNotes: 1, outOfService: 1 });
  expect(report.tasks).toMatchObject({ open: 1, inProgress: 1, done: 1, overdue: 1 });
  expect(report.tasks.byAssignee).toEqual([{ name: "Ama", open: 2, done: 0 }, { name: "Kojo", open: 0, done: 1 }]);
  expect(report.maintenance).toEqual({ open: 1, onHold: 1, inProgress: 1, done: 2 });
});

test("the inventory report values stock at cost in the item's own unit and lists what is at or below its reorder level", () => {
  const report = inventoryReport({
    items: [
      { id: "i1", name: "Rice", department: "Kitchen", metadata: { unit: "kg", factor: 1000, reorder: 5, cost: 20 } },
      { id: "i2", name: "Towels", department: "Housekeeping", metadata: { unit: "pcs", factor: 1, reorder: 10, cost: 30 } },
      { id: "i3", name: "Soap", department: "", metadata: {} },
    ],
    stocks: [{ itemId: "i1", locationId: "l1", onHand: 4000 }, { itemId: "i1", locationId: "l2", onHand: 500 }, { itemId: "i2", locationId: "l1", onHand: 40 }],
  });
  expect(report).toMatchObject({ allowed: true, items: 3, value: 1290, valueText: "GH₵1,290.00", low: 1 });
  expect(report.lowItems).toEqual([{ name: "Rice", onHand: 4.5, reorder: 5, unit: "kg" }]);
  expect(report.byDepartment).toEqual([{ name: "Housekeeping", value: 1200 }, { name: "Kitchen", value: 90 }]);
  expect(report.topItems[0]).toEqual({ name: "Towels", value: 1200 });
  expect(inventoryReport(null)).toMatchObject({ items: 0, value: 0, low: 0 });
});

test("the guest emails are all on until the hotel switches one off, and only the five kinds can be saved", () => {
  expect(guestEmailsOf({})).toEqual({ BOOKED: true, CONFIRMED: true, CHECKED_IN: true, CHECKED_OUT: true, CANCELLATION: true });
  expect(guestEmailsOf({ bookingEmails: { CHECKED_IN: false, CONFIRMED: "no" } })).toMatchObject({ CHECKED_IN: false, CONFIRMED: true });
  const all = { BOOKED: true, CONFIRMED: true, CHECKED_IN: false, CHECKED_OUT: true, CANCELLATION: true };
  expect(guestEmailsInput(all)).toEqual(all);
  expect(guestEmailsInput({ ...all, CHECKED_IN: "off" })).toBeUndefined();
  expect(guestEmailsInput({ BOOKED: true })).toBeUndefined();
});

test("a room says when its guest really arrived, and who is due in today and at what hour", () => {
  const units = [{ id: "u1", name: "Chara I", unitType: "STUDIO", status: "OCCUPIED", propertyId: "p1" }, { id: "u2", name: "Chara II", unitType: "STUDIO", status: "AVAILABLE", propertyId: "p1" }, { id: "u3", name: "Chara III", unitType: "STUDIO", status: "AVAILABLE", propertyId: "p1" }];
  const bookings = [
    { id: "b1", status: "CHECKED_IN", guestName: "Kofi Boateng", checkInDate: "2027-03-09", checkOutDate: "2027-03-12", units: [{ unitId: "u1", actualCheckInTime: "2027-03-09T14:32:10Z" }] },
    { id: "b2", status: "CONFIRMED", guestName: "Ama Mensah", checkInDate: "2027-03-10", checkOutDate: "2027-03-12", checkInTime: "15:00:00", units: [{ unitId: "u2" }] },
    { id: "b3", status: "CONFIRMED", guestName: "Esi Quaye", checkInDate: "2027-03-11", checkOutDate: "2027-03-12", units: [{ unitId: "u3" }] },
  ];
  const [a, b, c] = roomsOf(units, bookings, "2027-03-10");
  expect(a).toMatchObject({ guest: "Kofi Boateng", arrived: "9 Mar 2027, 14:32" });
  expect(a.arriving).toBeUndefined();
  expect(b).toMatchObject({ arriving: { guest: "Ama Mensah", time: "15:00" } });
  expect(c.arriving).toBeUndefined();
});

test("guest texts are on until switched off, say whether a provider is connected, and are saved only as two true-or-false switches", () => {
  expect(guestTextsOf({})).toEqual({ ASSIGNED: true, MOVED: true, connected: false });
  expect(guestTextsOf({ ASSIGNED: true, MOVED: false, connected: true })).toEqual({ ASSIGNED: true, MOVED: false, connected: true });
  expect(guestTextsOf({ MOVED: "no", connected: "yes" })).toEqual({ ASSIGNED: true, MOVED: true, connected: false });
  expect(guestTextsInput({ ASSIGNED: false, MOVED: true, connected: true })).toEqual({ ASSIGNED: false, MOVED: true });
  expect(guestTextsInput({ ASSIGNED: "off", MOVED: true })).toBeUndefined();
  expect(guestTextsInput({ MOVED: true })).toBeUndefined();
});

test("the guest directory is one line a person with their name, phone and email, newest details first, and never the stand-in email", () => {
  const b = (guestId: string, checkInDate: string, over: object = {}) => ({ guestId, guestName: "Ama Mensah", checkInDate, guests: [{ primaryGuest: true, phone: "+233 024 000 0000", email: "ama@example.com" }], ...over });
  const list = guestDirectory([
    b("g1", "2027-01-01", { guests: [{ primaryGuest: true, phone: "old", email: "old@example.com" }] }),
    b("g1", "2027-03-01", { guestEmail: "ama@example.com" }),
    b("g2", "2027-02-01", { guestName: "Kofi Boateng", guestEmail: "phone-233200000000@guest.invalid", guests: [{ primaryGuest: true, phone: "0200000000" }] }),
    { guestName: "No id", checkInDate: "2027-01-01" },
  ]);
  expect(list).toEqual([
    { id: "g1", name: "Ama Mensah", email: "ama@example.com", phone: "+233 024 000 0000" },
    { id: "g2", name: "Kofi Boateng", email: "", phone: "0200000000" },
  ]);
});
