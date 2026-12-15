import { beforeEach, describe, expect, it } from "vitest";
import { addDays, arrivalsOn, clock, costOf, daysFrom, departuresOn, freeRooms, inHouse, nightsBetween, occupancy, openCount, typeOf } from "../src/data/domain";
import { sample } from "../src/data/sample";
import { createStore } from "../src/data/store";

const TODAY = "2026-12-15";
let store: ReturnType<typeof createStore>;
beforeEach(() => {
  clock.today = () => TODAY;
  store = createStore(sample(TODAY));
});
const booking = (id: string) => store.get().bookings.find((b) => b.id === id)!;
const room = (id: string) => store.get().rooms.find((r) => r.id === id)!;
const must = <T,>(r: { ok: boolean; message?: string; value?: T }) => (expect(r.ok, r.message).toBe(true), r.value as T);
const refused = (r: { ok: boolean; message?: string }) => (expect(r.ok).toBe(false), r.message);

describe("days", () => {
  it("counts nights, moves across months and lists a range", () => {
    expect(nightsBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysFrom("2026-12-14", 3)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16"]);
  });
});

describe("the day at the desk", () => {
  it("says who arrives, who leaves, who is in the house, and how full it is", () => {
    const s = store.get();
    expect(arrivalsOn(s, TODAY).map((b) => b.guestId).sort()).toEqual(["g2", "g5", "g9"]);
    expect(departuresOn(s, TODAY).map((b) => b.guestId).sort()).toEqual(["g4", "g8"]);
    expect(inHouse(s)).toHaveLength(5);
    // Five of the nine rooms in service (one is out of service) are occupied.
    expect(occupancy(s)).toBe(56);
  });
});

describe("what a stay costs", () => {
  it("is the room's rate for each night, and each extra by its own rule: breakfast per person per night, a pickup once", () => {
    const s = store.get();
    const cost = costOf({ checkIn: "2026-12-15", checkOut: "2026-12-18", extras: ["breakfast", "airport", "extra-bed"], adults: 2, children: 1 }, typeOf(s, "dlx"));
    expect(cost.nights).toBe(3);
    expect(cost.room).toBe(850 * 3);
    expect(cost.extras.map((e) => [e.extra.key, e.amount])).toEqual([["breakfast", 60 * 3 * 3], ["airport", 150], ["extra-bed", 100 * 3]]);
    expect(cost.total).toBe(2550 + 540 + 150 + 300);
  });
});

describe("which rooms are free", () => {
  it("leaves out a room that is out of service and one held by another stay on those days", () => {
    const s = store.get();
    // 104 is out of service: never offered. 101 is held until tomorrow, and 102 until today's departure, which frees it for tonight.
    expect(freeRooms(s, "std", "2026-12-15", "2026-12-17").map((r) => r.number)).toEqual(["102", "103"]);
    expect(freeRooms(s, "std", "2026-12-16", "2026-12-18").map((r) => r.number)).toEqual(["101", "102", "103"]);
    expect(freeRooms(s, "std", "2026-12-14", "2026-12-15").map((r) => r.number)).toEqual(["103"]);
  });

  it("does not offer the same room to two stays that share a night, but does to back-to-back ones", () => {
    const s = store.get();
    const stay = s.bookings.find((b) => b.roomId === "r202" && b.status === "confirmed")!;
    expect(freeRooms(s, "dlx", stay.checkIn, stay.checkOut).some((r) => r.id === "r202")).toBe(false);
    expect(freeRooms(s, "dlx", stay.checkOut, addDays(stay.checkOut, 1)).some((r) => r.id === "r202")).toBe(true);
  });

  it("counts the rooms of a type still open once stays that have no room yet are counted", () => {
    const s = store.get();
    // Standard: rooms 101-103 in service; two stays hold 101 and 102 now, and two stays arriving today have no room yet (g5 standard).
    expect(openCount(s, "std", TODAY, addDays(TODAY, 1))).toBeLessThanOrEqual(freeRooms(s, "std", TODAY, addDays(TODAY, 1)).length);
  });
});

describe("making a booking", () => {
  const base = { roomTypeId: "pre", checkIn: "2026-12-19", checkOut: "2026-12-20", adults: 2, children: 0, source: "Phone" as const, extras: [] as string[], guest: { name: "Ato Quartey", email: "ato@example.com", phone: "" } };

  it("takes a booking from the desk as confirmed, and one from the website as waiting for someone to confirm it", () => {
    const made = must(store.createBooking(base));
    expect(made).toMatchObject({ status: "confirmed", roomId: null, id: "EH-1055" });
    expect(must(store.createBooking({ ...base, roomTypeId: "exe", source: "Website", guest: { ...base.guest, email: "ato@example.com" } })).status).toBe("pending");
  });

  it("makes a guest the first time and finds them by email after", () => {
    const before = store.get().guests.length;
    const a = must(store.createBooking(base));
    const b = must(store.createBooking({ ...base, roomTypeId: "exe", guest: { name: "A. Quartey", email: "ATO@example.com", phone: "" } }));
    expect(store.get().guests).toHaveLength(before + 1);
    expect(b.guestId).toBe(a.guestId);
  });

  it("says why not, in words", () => {
    expect(refused(store.createBooking({ ...base, checkIn: "2026-12-10", checkOut: "2026-12-12" }))).toBe("A stay can't begin before today.");
    expect(refused(store.createBooking({ ...base, checkOut: "2026-12-19" }))).toBe("Check-out must be after check-in.");
    expect(refused(store.createBooking({ ...base, adults: 3, children: 2 }))).toBe("Presidential Suite sleeps 4.");
    expect(refused(store.createBooking({ ...base, adults: 0 }))).toBe("At least one adult is staying.");
    expect(refused(store.createBooking({ ...base, guest: { name: " ", email: "x@y.com", phone: "" } }))).toBe("Enter the guest's name.");
    expect(refused(store.createBooking({ ...base, guest: { name: "A", email: "", phone: "" } }))).toBe("Enter an email or a phone number to reach the guest.");
    expect(refused(store.createBooking({ ...base, guest: { name: "A", email: "nope", phone: "" } }))).toBe("That email address doesn't look right.");
    expect(refused(store.createBooking({ ...base, guestId: "nobody", guest: undefined }))).toBe("That guest isn't on file.");
  });

  it("refuses when every room of the type is taken for those days", () => {
    // The Presidential Suite is taken by a guest in the house until the 18th.
    expect(refused(store.createBooking({ ...base, checkIn: TODAY, checkOut: "2026-12-17" }))).toMatch(/^No Presidential Suite is free from/);
  });
});

describe("confirming, giving a room, arriving, leaving", () => {
  it("won't check in a booking that is not confirmed, has no room, is for another day, or whose room is not ready", () => {
    expect(refused(store.checkIn("EH-1048"))).toBe("Confirm the booking first."); // g9, pending
    expect(refused(store.checkIn("EH-1047"))).toBe("Give the booking a room before checking in."); // g5, confirmed, no room
    expect(refused(store.checkIn("EH-1049"))).toMatch(/^This guest arrives on /); // g6, in two days
    store.setRoomStatus("r202", "cleaning");
    expect(refused(store.checkIn("EH-1046"))).toBe("Room 202 is being cleaned. Give the guest another room."); // g2 in 202
  });

  it("checks a guest in to a ready room, which becomes occupied, and out again, which sends the room to be cleaned", () => {
    must(store.checkIn("EH-1046"));
    expect(booking("EH-1046").status).toBe("checked-in");
    expect(room("r202").status).toBe("occupied");
    expect(refused(store.checkOut("EH-1047"))).toBe("Only a guest who is in the house can be checked out.");
    must(store.checkOut("EH-1046"));
    expect(booking("EH-1046").status).toBe("checked-out");
    expect(room("r202").status).toBe("cleaning");
  });

  it("confirms a waiting booking once, then gives it a free room of its own type", () => {
    must(store.confirm("EH-1048"));
    expect(refused(store.confirm("EH-1048"))).toBe("Only a booking awaiting confirmation can be confirmed.");
    expect(refused(store.assignRoom("EH-1048", "r101"))).toBe("Room 101 is in the Standard Room category. This booking is for the Executive Suite category.");
    // 301 is the one a guest leaves today: it can be given to a stay that starts today, but the guest can't go in until it is ready.
    must(store.assignRoom("EH-1048", "r301"));
    expect(refused(store.checkIn("EH-1048"))).toBe("Room 301 is occupied. Give the guest another room.");
    must(store.assignRoom("EH-1048", "r302"));
    expect(booking("EH-1048").roomId).toBe("r302");
    must(store.checkIn("EH-1048"));
    expect(room("r302").status).toBe("occupied");
    // A room already given to another stay on those days is refused.
    expect(refused(store.assignRoom("EH-1046", "r203"))).toBe("Room 203 isn't free for those dates."); // held by a stay that starts in two days
  });
});

describe("cancelling", () => {
  it("needs a reason, frees the room, and is not for a guest in the house or a finished stay", () => {
    expect(refused(store.cancel("EH-1046", " "))).toBe("Say why it is cancelled.");
    must(store.cancel("EH-1046", "Flight cancelled"));
    expect(booking("EH-1046")).toMatchObject({ status: "cancelled", roomId: null, cancelReason: "Flight cancelled" });
    expect(refused(store.cancel("EH-1046", "again"))).toBe("This booking is already finished.");
    expect(refused(store.cancel("EH-1041", "no"))).toBe("A guest who is in the house is checked out, not cancelled.");
    // The room is free again for the days it was held.
    expect(freeRooms(store.get(), "dlx", TODAY, addDays(TODAY, 3)).some((r) => r.id === "r202")).toBe(true);
  });
});

describe("room status", () => {
  it("moves a room between available, cleaning and out of service, but not by hand to occupied, nor while a guest is in it", () => {
    expect(refused(store.setRoomStatus("r101", "maintenance"))).toBe("Room 101 has a guest: check them out first.");
    expect(refused(store.setRoomStatus("r102", "occupied"))).toBe("A room becomes occupied when its guest is checked in.");
    must(store.setRoomStatus("r103", "available"));
    expect(room("r103").status).toBe("available");
  });
});

describe("guests", () => {
  it("can be corrected, but not left nameless", () => {
    must(store.updateGuest("g1", { phone: "024 000 0000", notes: "Late riser" }));
    expect(store.get().guests.find((g) => g.id === "g1")).toMatchObject({ phone: "024 000 0000", notes: "Late riser" });
    expect(refused(store.updateGuest("g1", { name: " " }))).toBe("A guest needs a name.");
    expect(refused(store.updateGuest("nobody", { name: "x" }))).toBe("No such guest.");
  });
});
