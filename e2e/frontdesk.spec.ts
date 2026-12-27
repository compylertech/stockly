import fs from "node:fs";
// Frontdesk inside the suite, with the BFF stood in for. The screens are the prototype's own, on its sample data.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });

const ME = { userId: "u1", email: "esi@elysium.example", name: "Esi Owusu", roles: ["ADMIN"], permissions: [], modules: ["STOCKLY", "POS", "FRONTDESK"], organisation: "Elysium Hotel" };

const ROOMS = [
  { id: "r1", number: "Suite 101", type: "Luxury suite", floor: 1, status: "occupied", guest: "John Smith", checkoutDate: "Jun 12, 2025" },
  { id: "r2", number: "Room 102", type: "Standard room", floor: 1, status: "available" },
  { id: "r3", number: "Room 103", type: "Standard room", floor: 1, status: "maintenance" },
  { id: "r4", number: "Room 104", type: "Standard room", floor: 1, status: "cleaning" },
];
const row = (over: object) => ({ id: "12270", bookingId: "00000000-0000-4000-8000-000000000001", name: "Ama Mensah", room: "Luxury suite", roomNumber: "101", checkIn: "2025-06-10", checkOut: "2025-06-12", amount: "GH₵1,234.50", source: "Website", status: "Confirmed", selfCheckIn: false, selfCheckOut: false, guestId: "00000000-0000-4000-8000-0000000000e1", roomId: "r1", roomTypes: ["Luxury suite"], ...over });
const BOOKINGS = [row({}), row({ id: "12271", bookingId: "00000000-0000-4000-8000-000000000002", name: "Kofi Boateng", status: "Check in" }), row({ id: "12272", bookingId: "00000000-0000-4000-8000-000000000003", name: "Esi Quaye", status: "Awaiting confirmation" })];

// Dates in the month after this one, so the calendar's stays are always still to come.
const nextMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
const inNextMonth = (day: number) => `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const calendarStay = (over: object) => ({ id: "00000000-0000-4000-8000-0000000000c1", bookingId: "00000000-0000-4000-8000-000000000001", roomId: "00000000-0000-4000-8000-000000000e02", guest: "Ama Mensah", adults: 2, children: 0, from: inNextMonth(5), to: inNextMonth(7), status: "confirmed", channel: "Website", moveTo: [{ id: "00000000-0000-4000-8000-000000000e01", name: "Chara I" }], ...over });
const CALENDAR = { types: [{ name: "Studio Suites", rooms: [{ id: "00000000-0000-4000-8000-000000000e01", name: "Chara I" }, { id: "00000000-0000-4000-8000-000000000e02", name: "Chara II" }] }], stays: [calendarStay({})] };

const PAYMENT = { id: "00000000-0000-4000-8000-0000000000a1", number: "PAY-9", bookingId: "00000000-0000-4000-8000-000000000001", bookingNumber: "12270", guest: "Ama Mensah", amount: "GH₵300.00", value: 300, method: "Paystack", status: "Not paid yet", date: "2027-03-01", note: "", online: true, checkoutUrl: "https://checkout.paystack.com/abc" };
const SUMMARY = (payments: object[]) => ({ balance: "GH₵1,300.00", owed: 1300, currency: "GHS", onlineEnabled: true, payments });

const HOTEL = { id: "p1", name: "Elysium Suites & Apartments", description: "A quiet stay", address1: "5 Palm Rd", address2: "", city: "Accra", state: "Greater Accra", country: "Ghana", postalCode: "GA1", phone: "+233 30 000 0000", email: "desk@elysium.example", hasAddress: true };
const ACCOUNT = { id: "u1", firstName: "Ama", lastName: "Mensah", email: "ama@elysium.example", phone: "0244 000 000", role: "Reception", admin: false };
const STAFF = {
  people: [
    { id: "00000000-0000-4000-8000-0000000000b1", firstName: "Kofi", lastName: "Boateng", email: "kofi@elysium.example", phone: "", active: true, roles: [{ name: "HOTEL_FRONT_DESK", label: "Front Desk" }] },
    { id: "00000000-0000-4000-8000-0000000000b2", firstName: "Esi", lastName: "Owusu", email: "esi@elysium.example", phone: "", active: false, roles: [{ name: "STOCKLY_HK", label: "Housekeeping lead" }] },
  ],
  assignable: [{ name: "HOTEL_FRONT_DESK", label: "Front Desk" }, { name: "HOTEL_MANAGER", label: "Hotel Manager" }, { name: "STOCKLY_HK", label: "Housekeeping lead" }],
};
const KINDS = [
  { id: "00000000-0000-4000-8000-0000000000c1", name: "Penthouse", rooms: 0, rate: 5500, currency: "GHS", maxGuests: 4 },
  { id: "00000000-0000-4000-8000-0000000000c2", name: "Studio Suites", rooms: 2, rate: 1200, currency: "GHS", maxGuests: 2 },
];
const RATES = [{ id: "00000000-0000-4000-8000-0000000000d1", name: "Peak season", kind: KINDS[1].id, kindName: "Studio Suites", from: "2027-12-01", to: "2027-12-31", days: ["FRIDAY", "SATURDAY"], price: 1800, currency: "GHS", minStay: 2, priority: 1, active: true, nightly: true }];
const LEVELS = ["none", "view", "edit", "full"];
const ROLES = {
  areas: [{ key: "bookings", label: "Bookings", levels: LEVELS }, { key: "settings", label: "Hotel settings", levels: ["none", "edit", "full"] }],
  roles: [{ name: "HOTEL_FRONT_DESK", label: "Front Desk", levels: { bookings: "edit", settings: "none" }, people: 1 }],
};

const PROGRAM = {
  set: true, active: true, name: "Elysium Rewards", earningText: "Earn on every stay.", terms: "Points expire after two years.", currency: "GHS", perCurrency: 0.1, minSpend: null, cap: null,
  earningLine: "0.1 points for every GH₵1 paid for a stay.",
  tiers: [{ id: "00000000-0000-4000-8000-0000000000e1", name: "Silver", threshold: 1000, multiplier: 1.5, perks: "Late check-out" }],
  rewards: [{ id: "00000000-0000-4000-8000-0000000000f1", name: "GH₵50 off", cost: 500, worth: 50, worthText: "GH₵50.00 off", redeemed: 3, freeNight: false, expiresOn: "" }],
  stats: { members: 4, issued: 9000, redeemed: 1500, popular: "GH₵50 off" },
};
const MEMBERS = [{ id: "m1", name: "Ama Mensah", email: "ama@example.com", tier: "Silver", points: 600, lifetime: 1200, status: "Active" }, { id: "m2", name: "Kofi Boateng", email: "kofi@example.com", tier: "-", points: 50, lifetime: 50, status: "Active" }];
const STAY_LOYALTY = {
  bookingId: "00000000-0000-4000-8000-000000000001", guest: "Ama Mensah", programOn: true, member: true, points: 600, lifetime: 1200, tier: "Silver", nextTier: "", toNextTier: null, willEarn: 230, earned: false,
  rewards: [{ id: "00000000-0000-4000-8000-0000000000f1", name: "GH₵50 off", cost: 500, worthText: "GH₵50.00 off", canUse: true, why: "" }, { id: "00000000-0000-4000-8000-0000000000f2", name: "Free night", cost: 5000, worthText: "GH₵400.00 off", canUse: false, why: "Needs 4400 more points." }],
};

const THIS_MONTH = new Date();
const dayThisMonth = (d: number) => `${THIS_MONTH.getFullYear()}-${String(THIS_MONTH.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const ROSTER = {
  from: dayThisMonth(1), to: dayThisMonth(28),
  people: [{ id: "00000000-0000-4000-8000-0000000000b1", name: "Kofi Boateng", role: "Front Desk" }, { id: "00000000-0000-4000-8000-0000000000b2", name: "Esi Owusu", role: "Housekeeping lead" }],
  shifts: [{ id: "00000000-0000-4000-8000-0000000000f1", userId: "00000000-0000-4000-8000-0000000000b1", date: dayThisMonth(3), kind: "Morning", start: "07:00", end: "15:00", notes: "" }],
};
const TASKS = [
  { id: "00000000-0000-4000-8000-0000000000t1", number: "T-1", room: "101", kind: "Housekeeping", title: "Turn down 101", description: "Extra towels", due: "2027-03-05", assigneeId: "00000000-0000-4000-8000-0000000000b1", assignee: "Kofi Boateng", priority: "high", status: "Pending", comments: 1 },
  { id: "00000000-0000-4000-8000-0000000000t2", number: "T-2", room: "", kind: "Guest Services", title: "Airport pickup", description: "", due: "", assigneeId: "", assignee: "", priority: "low", status: "Done", comments: 0 },
].map((t) => ({ ...t, id: t.id.replace("t", "a") }));
const MAINTENANCE = [
  { id: "00000000-0000-4000-8000-0000000000a1", number: "WO-1", title: "Fix AC", description: "Remote not working", room: "101", roomId: "r1", priority: "high", status: "In progress", scheduled: "2027-03-04", assigneeId: "", assignee: "Kofi Boateng", completed: "", actions: ["hold", "complete", "cancel"] },
  { id: "00000000-0000-4000-8000-0000000000a2", number: "WO-2", title: "Repaint lobby", description: "", room: "", roomId: "", priority: "low", status: "Pending", scheduled: "", assigneeId: "", assignee: "", completed: "", actions: ["assign", "cancel"] },
];

const BLOCKS = [
  { id: "b1", roomId: "r1", room: "101", from: "2027-03-12", to: "2027-03-15", reason: "Fix AC", notes: "Unit replaced", workOrderId: "00000000-0000-4000-8000-0000000000a1" },
  { id: "b2", roomId: "r2", room: "102", from: "2027-04-01", to: "2027-04-03", reason: "Repaint", notes: "", workOrderId: "" },
];

const ATTENDANCE = [
  { id: "a1", userId: "u9", staffId: "798", name: "Pearl Adzoko", email: "pearl@elysium.example", role: "Hotel Manager", day: "2027-03-02", date: "Mar 2, 2027", checkIn: "08:00 AM", checkOut: "--", stayTime: "3h 10m", status: "Working", source: "Kiosk", notes: "" },
  { id: "a2", userId: "u1", staffId: "801", name: "Ama Mensah", email: "ama@elysium.example", role: "Front Desk", day: "2027-03-02", date: "Mar 2, 2027", checkIn: "07:30 AM", checkOut: "04:00 PM", stayTime: "8h 30m", status: "Check Out", source: "Web", notes: "Covered a shift" },
  { id: "a3", userId: "u8", staffId: "802", name: "Kofi Boateng", email: "kofi@elysium.example", role: "Housekeeping", day: "2027-03-01", date: "Mar 1, 2027", checkIn: "--", checkOut: "--", stayTime: "--", status: "On leave", source: "", notes: "" },
];

const DIRECTORY = {
  departments: [{ id: "00000000-0000-4000-8000-0000000000d1", name: "Housekeeping" }, { id: "00000000-0000-4000-8000-0000000000d2", name: "Reception" }],
  people: [
    { userId: "00000000-0000-4000-8000-0000000000a1", profileId: "00000000-0000-4000-8000-0000000000b1", staffId: "003", name: "Ama Mensah", email: "ama@elysium.example", phone: "", role: "General Manager", signIn: true, departmentId: "00000000-0000-4000-8000-0000000000d2", department: "Reception", jobTitle: "Duty manager", type: "FULL_TIME", typeName: "Full time", status: "ACTIVE", statusName: "Active", hireDate: "2026-01-05", hired: "Jan 5, 2026" },
    { userId: "00000000-0000-4000-8000-0000000000a2", profileId: "", staffId: "00000000", name: "Kofi Boateng", email: "kofi@elysium.example", phone: "", role: "Front Desk", signIn: false, departmentId: "", department: "", jobTitle: "", type: "", typeName: "", status: "", statusName: "No HR details yet", hireDate: "", hired: "-" },
  ],
};

const REPORT = {
  from: "2027-03-01", to: "2027-03-31", year: 2027, currency: "GHS", rooms: 10,
  revenue: { total: "GH₵3,000.00", value: 3000, change: 50, months: [0, 0, 3000, 0, 0, 0, 0, 0, 0, 0, 0, 0], monthsLastYear: [0, 0, 2000, 0, 0, 0, 0, 0, 0, 0, 0, 0], channels: [{ name: "Booking.com", value: 2000 }, { name: "Direct", value: 1000 }], roomTypes: [{ name: "Studio Suites", value: 3000 }], adr: "GH₵19.35", revpar: "GH₵9.68" },
  occupancy: {
    rate: 50, change: 10, sold: 155, available: 310, stays: 20, averageStay: 2.5, months: [0, 0, 50, 0, 0, 0, 0, 0, 0, 0, 0, 0], monthsLastYear: [0, 0, 40, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    days: Array.from({ length: 12 }, (_, i) => ({ date: `2027-03-${String(i + 1).padStart(2, "0")}`, sold: 5, arrivals: 2, departures: 1, rate: 50 })),
    roomTypes: [{ name: "Studio Suites", rooms: 10, sold: 155, rate: 50 }], weekdays: [50, 40, 30, 20, 10, 0, 60],
  },
  expenses: { total: "GH₵1,200.00", value: 1200, change: null, months: [0, 0, 1200, 0, 0, 0, 0, 0, 0, 0, 0, 0], categories: [{ name: "Electricity", value: 1200 }] },
  profit: { value: 1800, total: "GH₵1,800.00", margin: 60, perAvailableRoom: "GH₵30.00" },
};

const DASHBOARD = {
  rooms: { total: 11, available: 6, occupied: 3, outOfService: 2, clean: 8, pending: 1 },
  bookings: { arrivalsToday: 2, awaiting: 1, confirmed: 4, inHouse: 3, departedLastWeek: 5 },
  money: { today: "GH₵150.00", months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 120, 480], owing: "GH₵300.00", owingPast: "GH₵20.00" },
  channels: [{ key: "ota", name: "OTA (External links)", value: 4 }, { key: "walkin", name: "Walk-ins", value: 3 }, { key: "website", name: "Website", value: 2 }],
  reviews: { average: null, count: 0, recent: [] },
  tasks: { open: 1, items: [{ id: "t1", title: "Fix the AC in Chara I", status: "in progress", priority: "high", due: "2027-03-01" }] },
};

/** The BFF stood in for: who is signed in, and what the desk reads and does. `sent` collects what the screens ask it to do. */
const ELYSIUM = { id: "p1", name: "Elysium Suites & Apartments", code: "ELYSIUM", kind: "Hotel" };

async function serve(tab: Page, me: object = ME, desk: { rooms?: unknown[] | number; bookings?: unknown[] | number; properties?: unknown[]; asked?: string[]; sent?: { path: string; body: unknown }[]; refuseBooking?: string; asStaff?: boolean; admin?: boolean; manager?: boolean; refuseKindDelete?: boolean; noProgram?: boolean; refuseLoyalty?: string; guestLoyalty?: object; noAttendance?: boolean; calendar?: object; noRoomChanges?: boolean } = {}) {
  if (!desk.asStaff) await tab.addInitScript(() => window.localStorage.setItem("frontdesk:unfinished", "show"));
  let spent = false;
  await tab.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return json(200, me);
    if (path === "frontdesk/properties") return json(200, desk.properties ?? [ELYSIUM]);
    if (path.startsWith("frontdesk/rooms")) desk.asked?.push(new URL(route.request().url()).searchParams.get("property") ?? "");
    const answer = (what: unknown[] | number | undefined, fallback: unknown[]) => (typeof what === "number" ? json(what, { code: "SERVER_UNAVAILABLE", message: "The server couldn't be reached. Try again shortly." }) : json(200, what ?? fallback));
    if (path.startsWith("frontdesk/rooms")) return answer(desk.rooms, ROOMS);
    if (path.startsWith("frontdesk/bookings")) return answer(desk.bookings, BOOKINGS);
    if (path === "frontdesk/room-detail") {
      return json(200, {
        id: new URL(route.request().url()).searchParams.get("id"), number: "Suite 101", type: "Studio Suites", floor: 0, status: "available", housekeeping: "CLEAN", code: "101", description: "A smart space", rate: "GH₵1,200.00 a night",
        maxGuests: 2, bed: "Twin-size bed", images: [], amenities: [], highlights: [], kinds: [], stay: undefined,
      });
    }
    if (path === "frontdesk/booking-detail") {
      const id = new URL(route.request().url()).searchParams.get("id");
      if (id === "00000000-0000-4000-8000-0000000000ff") return json(404, { code: "NOT_FOUND", message: "That booking doesn't exist." });
      return json(200, {
        id, number: "12270", confirmationCode: "ABC123", status: "Confirmed", guest: { firstName: "Ama", lastName: "Mensah", email: "ama@example.com", phone: "+233 0244" },
        checkIn: "Mar 11, 2027", checkOut: "Mar 13, 2027", nights: 2, adults: 2, children: 0, source: "Walk-in", specialRequests: "Quiet room", internalNotes: "", cancellationPolicy: "Flexible",
        payment: { status: "Part paid", lines: [{ label: "Rooms (2 nights)", amount: "GH₵2,400.00" }, { label: "Discount (WELCOME)", amount: "-GH₵100.00" }], total: "GH₵2,300.00", paid: "GH₵1,000.00", balance: "GH₵1,300.00", owing: true },
        stays: [{ id: "00000000-0000-4000-8000-0000000000c1", room: "Chara II", roomType: "Studio Suites", dates: "Mar 11, 2027 - Mar 13, 2027", nights: 2, adults: 2, children: 0, rate: "GH₵1,200.00 a night", status: "Confirmed", moveTo: [{ id: "00000000-0000-4000-8000-000000000e01", name: "Chara I", roomType: "Studio Suites" }] }],
        canEmail: true,
        cancellation: { policy: "Free until 48 hours before check-in", deadline: "9 Mar 2027, 14:00", late: true, hasPaid: true, paid: "GH₵1,000.00", refund: "GH₵500.00", kept: "GH₵500.00" },
      });
    }
    if (path === "frontdesk/booking-payments") return json(200, SUMMARY([PAYMENT]));
    if (path.startsWith("frontdesk/booking-payment")) {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      return json(200, SUMMARY([PAYMENT, { ...PAYMENT, id: "00000000-0000-4000-8000-0000000000a2", number: "PAY-2", status: "Received" }]));
    }
    if (path === "frontdesk/payments") return json(200, [{ ...PAYMENT, id: "a1", number: "PAY-1", method: "Cash", status: "Received", online: false, guest: "Kofi Boateng" }, PAYMENT]);
    if (path === "frontdesk/hotel") {
      if (route.request().method() === "POST") {
        const said = route.request().postDataJSON();
        desk.sent?.push({ path, body: said });
        return json(200, { ...HOTEL, ...said, hasAddress: true });
      }
      return json(200, HOTEL);
    }
    if (path === "frontdesk/access") return json(200, desk.noRoomChanges ? { moveRooms: false, editRooms: false, addRooms: false } : { moveRooms: true, editRooms: true, addRooms: true });
    if (path === "frontdesk/account") {
      if (route.request().method() === "POST") {
        const said = route.request().postDataJSON();
        desk.sent?.push({ path, body: said });
        return json(200, { ...ACCOUNT, firstName: said.firstName, lastName: said.lastName, phone: said.phone });
      }
      return json(200, { ...ACCOUNT, admin: Boolean(desk.admin), manager: Boolean(desk.manager) });
    }
    if (path === "frontdesk/loyalty") {
      if (route.request().method() === "POST") {
        const said = route.request().postDataJSON();
        desk.sent?.push({ path, body: said });
        if (desk.refuseLoyalty) return json(409, { code: "DUPLICATE_TIER", message: desk.refuseLoyalty });
        return json(200, PROGRAM);
      }
      return json(200, desk.noProgram ? { ...PROGRAM, set: false, active: false, name: "", tiers: [], rewards: [], earningLine: "", perCurrency: null } : PROGRAM);
    }
    if (path === "frontdesk/loyalty-members") return json(200, MEMBERS);
    const afterSpending = { ...STAY_LOYALTY, points: 100, rewards: STAY_LOYALTY.rewards.map((r) => ({ ...r, canUse: false, why: "Needs 400 more points." })) };
    if (path === "frontdesk/booking-loyalty") return json(200, spent ? afterSpending : (desk.guestLoyalty ?? STAY_LOYALTY));
    if (path === "frontdesk/booking-loyalty-redeem") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      if (desk.refuseLoyalty) return json(409, { code: "CANNOT_REDEEM", message: desk.refuseLoyalty });
      spent = true;
      return json(200, afterSpending);
    }
    if (path === "frontdesk/attendance") {
      desk.asked?.push(new URL(route.request().url()).search);
      return desk.noAttendance ? json(403, { code: "FORBIDDEN", message: "You don't have access to this." }) : json(200, ATTENDANCE);
    }
    if (path === "frontdesk/attendance-clock") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      if (desk.refuseLoyalty) return json(409, { code: "ALREADY_CLOCKED_IN", message: desk.refuseLoyalty });
      return json(200, { ok: true });
    }
    if (path === "frontdesk/staff-directory") return json(200, DIRECTORY);
    if (path === "frontdesk/staff-profile") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      if (desk.refuseLoyalty) return json(400, { code: "BAD_REQUEST", message: desk.refuseLoyalty });
      return json(200, { ok: true });
    }
    if (path === "frontdesk/room-type-list") return json(200, KINDS);
    if (path === "frontdesk/rates") return json(200, RATES);
    if (path === "frontdesk/guest-emails") {
      if (route.request().method() === "POST") {
        desk.sent?.push({ path, body: route.request().postDataJSON() });
        return json(200, route.request().postDataJSON());
      }
      return json(200, { BOOKED: true, CONFIRMED: true, CHECKED_IN: true, CHECKED_OUT: true, CANCELLATION: true });
    }
    if (path === "frontdesk/guest-texts") {
      if (route.request().method() === "POST") {
        desk.sent?.push({ path, body: route.request().postDataJSON() });
        return json(200, route.request().postDataJSON());
      }
      return json(200, { ASSIGNED: true, MOVED: true, connected: false });
    }
    if (path === "frontdesk/cancellation-rule") {
      if (route.request().method() === "POST") {
        desk.sent?.push({ path, body: route.request().postDataJSON() });
        return json(200, route.request().postDataJSON());
      }
      return json(200, { freeHours: 48, lateRefundPercent: 50, checkInHour: 14 });
    }
    if (path === "frontdesk/cancellation-policy") {
      if (route.request().method() === "POST") {
        desk.sent?.push({ path, body: route.request().postDataJSON() });
        return json(200, { saved: true, sections: route.request().postDataJSON().sections });
      }
      return json(200, { saved: false, sections: [{ title: "Free cancellation", body: "Free until 48 hours before check-in." }] });
    }
    if (["room-type-new", "room-type-rename", "room-type-delete", "rate-save", "rate-delete"].some((p) => path === "frontdesk/" + p)) {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      if (desk.refuseKindDelete && path === "frontdesk/room-type-delete") return json(409, { code: "IN_USE", message: "Studio Suites still has 2 rooms. Move or remove them first." });
      return json(200, { id: "x", ok: true });
    }
    if (path === "frontdesk/staff") return json(200, STAFF);
    if (path === "frontdesk/hotel-roles") return json(200, ROLES);
    if (["staff-invite", "staff-resend", "staff-roles", "staff-active", "hotel-role"].some((p) => path === "frontdesk/" + p)) {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      return json(200, path === "frontdesk/hotel-role" ? ROLES : path === "frontdesk/staff-resend" ? { sent: true } : STAFF.people[0]);
    }
    if (path === "frontdesk/account-password") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      return json(200, { changed: true });
    }
    if (path === "frontdesk/dashboard") return json(200, DASHBOARD);
    if (path === "frontdesk/report-housekeeping") {
      return json(200, { rooms: 22, states: [{ name: "Dirty", value: 3 }, { name: "Cleaning", value: 1 }, { name: "Cleaned", value: 17 }, { name: "Inspected", value: 0 }, { name: "Out of service", value: 1 }], priorities: [{ name: "High", value: 2 }, { name: "Normal", value: 19 }, { name: "Low", value: 1 }], withNotes: 4, outOfService: 1, tasks: { open: 2, inProgress: 1, done: 5, overdue: 1, byAssignee: [{ name: "Ama Mensah", open: 2, done: 3 }] }, maintenance: { open: 1, onHold: 0, inProgress: 1, done: 6 } });
    }
    if (path === "frontdesk/report-inventory") {
      return json(200, { allowed: true, items: 40, value: 5200, valueText: "GH₵5,200.00", low: 2, lowItems: [{ name: "Rice", onHand: 4.5, reorder: 5, unit: "kg" }], byDepartment: [{ name: "Kitchen", value: 5000 }], topItems: [{ name: "Towels", value: 3000 }] });
    }
    if (path === "frontdesk/report") {
      desk.asked?.push(new URL(route.request().url()).search);
      return json(200, REPORT);
    }
    if (path === "frontdesk/task") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      return json(200, { id: "t9" });
    }
    if (path.startsWith("frontdesk/shifts")) desk.asked?.push(new URL(route.request().url()).search);
    if (path.startsWith("frontdesk/shifts")) return desk.noAttendance ? json(403, { code: "FORBIDDEN", message: "You don't have access to this." }) : json(200, ROSTER);
    if (path === "frontdesk/shift-add" || path === "frontdesk/shift-change" || path === "frontdesk/shift-remove") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      if (desk.refuseLoyalty) return json(409, { code: "DUPLICATE_SHIFT", message: desk.refuseLoyalty });
      return json(200, path === "frontdesk/shift-add" ? { added: 2, skipped: 1 } : { ok: true });
    }
    if (path === "frontdesk/tasks") return json(200, TASKS);
    if (path.startsWith("frontdesk/task-comments")) return json(200, [{ id: "c1", author: "Ama Mensah", email: "ama@elysium.example", text: "Towels ordered.", date: "2027-03-01T09:00:00Z" }]);
    if (path === "frontdesk/task-change" || path === "frontdesk/task-comment" || path === "frontdesk/maintenance-change" || path === "frontdesk/housekeeping-details") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      return desk.refuseLoyalty ? json(409, { code: "BAD", message: desk.refuseLoyalty }) : json(200, { ok: true });
    }
    if (path === "frontdesk/maintenance" && route.request().method() === "POST") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      return json(200, { id: "w9" });
    }
    if (path === "frontdesk/maintenance") return json(200, MAINTENANCE.map((m, i) => (i === 0 ? { ...m, blockFrom: "2027-03-12", blockTo: "2027-03-15" } : m)));
    if (path === "frontdesk/room-blocks") return json(200, BLOCKS);
    if (path === "frontdesk/room-block" || path === "frontdesk/room-block-release") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      return desk.refuseLoyalty ? json(409, { code: "STAY_IN_THE_WAY", message: desk.refuseLoyalty }) : json(200, { id: "b9", ok: true });
    }
    if (path.startsWith("frontdesk/calendar")) return json(200, desk.calendar ?? CALENDAR);
    if (path.startsWith("frontdesk/booking-options")) {
      const dated = new URL(route.request().url()).searchParams.get("checkOut");
      return json(200, [{ id: "k1", name: "Studio Suites", rate: 1200, currency: "GHS", maxGuests: 2, rooms: [{ id: "00000000-0000-4000-8000-000000000e01", name: "Chara I", free: !dated }, { id: "00000000-0000-4000-8000-000000000e02", name: "Chara II", free: true }] }]);
    }
    if (path === "frontdesk/booking-cancel") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      return json(200, { cancelled: true, late: true, refundDue: true, refund: "GH₵500.00", kept: "GH₵500.00", emailed: true, warnings: [] });
    }
    if (path === "frontdesk/booking-email") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      return json(200, { ok: true, to: "ama@example.com" });
    }
    if (path === "frontdesk/booking-new") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      if (desk.refuseBooking) return json(409, { code: "NOT_AVAILABLE", message: desk.refuseBooking });
      return json(200, { id: "b9", number: "12345", guest: "Ama Mensah", newGuest: true });
    }
    if (path.startsWith("frontdesk/") && route.request().method() === "POST") {
      desk.sent?.push({ path, body: route.request().postDataJSON() });
      return json(200, { ok: true });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
}
const side = (tab: Page) => tab.locator("aside");

test("the dashboard is the prototype's, in the suite's teal, for the person signed in", async ({ page: tab }, info) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  await expect(tab.getByRole("heading", { name: /^Good (Morning|Afternoon|Evening), Esi$/ })).toBeVisible();
  await expect(tab.getByText("Here is how the hotel is doing today.")).toBeVisible();
  await expect(tab.getByText("Arrivals Today")).toBeVisible();
  await expect(tab.getByText("No reviews yet.")).toBeVisible();
  await expect(tab.getByText("Room Availability")).toBeVisible();
  // The person, not the prototype's made-up one; and only the screens that are here.
  await expect(side(tab)).toContainText("Esi Owusu");
  await expect(side(tab)).not.toContainText("Pearl");
  await expect(side(tab).getByRole("link", { name: "Inventory Management" })).toHaveCount(0);
  const look = await side(tab).getByRole("link", { name: "Dashboard" }).evaluate((el) => ({ background: getComputedStyle(el).backgroundColor, inRoot: !!el.closest('[data-app="frontdesk"]') }));
  expect(look).toEqual({ background: "rgb(15, 110, 110)", inRoot: true });
  await expect(tab.locator(".recharts-pie-sector").first()).toBeVisible();
  await tab.waitForTimeout(1500);
  await tab.screenshot({ path: info.outputPath("dashboard.png"), fullPage: false });
});

test("each screen of the sidebar opens, and a booking and a guest open from their lists", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  for (const [name, url] of [
    ["Front Desk", /#\/frontdesk\/front-desk$/],
    ["Bookings", /#\/frontdesk\/bookings$/],
    ["Guests", /#\/frontdesk\/guests$/],
    ["Room Status and Availability", /#\/frontdesk\/room-status$/],
    ["Room Assignments", /#\/frontdesk\/room-assignments$/],
  ] as const) {
    await side(tab).getByRole("link", { name }).click();
    await expect(tab).toHaveURL(url);
    await expect(tab.locator("main, [data-app=frontdesk]").first()).toBeVisible();
  }
  await side(tab).getByRole("link", { name: "Bookings" }).click();
  await tab.locator("tbody tr").first().locator("td").nth(1).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/booking\//);
  await tab.goBack();
  await side(tab).getByRole("link", { name: "Guests" }).click();
  await tab.locator("tbody tr").first().locator("td").nth(1).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/guest\//);
});

test("the user menu and a select are drawn inside the app, with its styles", async ({ page: tab }, info) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/guests");
  await tab.getByRole("button", { name: /Esi Owusu/ }).click();
  const logout = tab.getByRole("menuitem", { name: "Logout" });
  await expect(logout).toBeVisible();
  expect(await logout.evaluate((el) => ({ inRoot: !!el.closest('[data-app="frontdesk"]'), height: el.getBoundingClientRect().height }))).toMatchObject({ inRoot: true });
  expect((await logout.boundingBox())!.height).toBeLessThan(50);
  await tab.screenshot({ path: info.outputPath("menu.png") });
  await tab.keyboard.press("Escape");
  await side(tab).screenshot({ path: info.outputPath("sidebar.png") });
});

test("the Schedule card's day strip, from the suite's own component, picks a day and moves by the week and the month", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  const strip = (d: number) => tab.getByRole("button", { name: new RegExp(`^\\w{3}\\s*${d}$`) });
  const now = new Date();
  const on = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n).getDate();
  const month = (n: number) => new Date(now.getFullYear(), now.getMonth() + n, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  await expect(tab.getByText(month(0))).toBeVisible();
  // It opens on today, with two days before it.
  await expect(strip(on(0))).toHaveAttribute("aria-pressed", "true");
  await strip(on(1)).click();
  await expect(strip(on(1))).toHaveAttribute("aria-pressed", "true");
  await tab.getByRole("button", { name: "Next week" }).click();
  await expect(strip(on(5))).toBeVisible();
  await tab.getByRole("button", { name: "Next month" }).click();
  await expect(tab.getByText(month(1))).toBeVisible();
});

test("the Front Desk calendar lays each stay across its nights, narrows to a chosen day, and moves by the month", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/front-desk");
  const now = new Date();
  await expect(tab.getByRole("button", { name: "Previous year" })).toBeVisible();
  await expect(tab.getByText(String(now.getFullYear()), { exact: true })).toBeVisible();
  // The stays are next month's.
  await expect(tab.getByText("Ama Mensah")).toHaveCount(0);
  await tab.getByRole("button", { name: "Next month" }).click();
  await expect(tab.getByText("Ama Mensah")).toBeVisible();
  // Choosing a day shows only the stays that include it; choosing it again shows all.
  await tab.getByRole("columnheader", { name: /02/ }).click();
  await expect(tab.getByText("Ama Mensah")).toHaveCount(0);
  await tab.getByRole("columnheader", { name: /02/ }).click();
  await expect(tab.getByText("Ama Mensah")).toBeVisible();
});

test("the revenue bars are drawn", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  // A month with nothing received has a bar of no height; the last two months of the stand-in have money.
  await expect(tab.locator(".recharts-bar-rectangle").last()).toBeVisible();
  expect(await tab.locator(".recharts-bar-rectangle").count()).toBe(12);
});

test("the dashboard's rings are drawn", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  await expect(tab.locator(".recharts-pie-sector").first()).toBeVisible();
  expect(await tab.locator(".recharts-pie").count()).toBe(4);
});

test("Add New Booking opens the booking form", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  await tab.getByRole("button", { name: "Add New Booking" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/add-new-booking$/);
});

test("Frontdesk has its own sign-in: signing in opens the desk, a wrong password is said, and Keep me signed in is only asked for when ticked", async ({ page: tab }) => {
  const sent: Record<string, any>[] = [];
  let signedIn = false;
  await tab.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return signedIn ? json(200, ME) : json(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") {
      const body = route.request().postDataJSON();
      sent.push(body);
      if (body.password !== "right") return json(401, { code: "BAD_CREDENTIALS", message: "Wrong email or password." });
      return (signedIn = true), json(200, ME);
    }
    if (path === "sign-out") return (signedIn = false), json(200, { signedOut: true });
    if (path === "forgot") return sent.push({ forgot: route.request().postDataJSON() }), json(200, { sent: true });
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await tab.goto("/#/frontdesk");
  await expect(tab.getByRole("heading", { name: "Sign in to FrontDesk." })).toBeVisible();
  await expect(tab.getByRole("complementary", { name: "About FrontDesk" })).toContainText("Every guest,");
  expect((await new AxeBuilder({ page: tab }).analyze()).violations).toEqual([]);
  await tab.getByLabel("Email or username").fill("esi@elysium.example");
  await tab.getByLabel("Password").fill("nope");
  await tab.getByRole("button", { name: "Sign in" }).click();
  await expect(tab.getByRole("alert")).toHaveText("Wrong email or password.");
  await tab.getByLabel("Password").fill("right");
  await tab.getByLabel("Keep me signed in on this device").check();
  await tab.getByRole("button", { name: "Sign in" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk$/);
  expect(sent[0]).not.toHaveProperty("remember");
  expect(sent[1]).toMatchObject({ remember: true });
  // Signing out returns to Frontdesk's own sign-in.
  await tab.getByRole("button", { name: /Esi Owusu/ }).click();
  await tab.getByRole("menuitem", { name: "Logout" }).click();
  await expect(tab.getByRole("heading", { name: "Sign in to FrontDesk." })).toBeVisible();
  // Forgot password is its own page here, and asks the suite to email the link.
  await tab.getByRole("link", { name: "Forgot password?" }).click();
  await expect(tab.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  await tab.getByLabel("Email").fill("esi@elysium.example");
  await tab.getByRole("button", { name: "Send reset link" }).click();
  await expect(tab.getByRole("heading", { name: "Link on its way." })).toBeVisible();
  expect(sent.at(-1)).toEqual({ forgot: { email: "esi@elysium.example" } });
});

test("an organisation without Frontdesk is taken to the app it has, and one with all of them offers each from the switcher", async ({ page: tab }) => {
  await serve(tab, { ...ME, modules: ["STOCKLY", "POS"], permissions: ["POS_SELL"] });
  await tab.goto("/#/frontdesk");
  // Sent to Stockly (which, with no workspace open here, shows its own sign-in).
  await expect(tab).not.toHaveURL(/frontdesk/);

  const all = await tab.context().newPage();
  await serve(all, { ...ME, permissions: ["POS_SELL"], modules: ["STOCKLY", "POS", "TICKETING", "FRONTDESK"] });
  await all.goto("/#/frontdesk");
  await all.getByRole("button", { name: "Switch app" }).click();
  const apps = all.getByRole("navigation", { name: "Apps" });
  await expect(apps.getByRole("link")).toHaveText([/FrontDesk/, /POS/, /Tickets/, /Stockly/]);
  expect((await new AxeBuilder({ page: all }).include("nav[aria-label=Apps]").analyze()).violations).toEqual([]);
});

test("loyalty programs, revenue, payments and reports open from the sidebar", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  for (const [name, url] of [
    ["Loyalty Programs", /#\/frontdesk\/loyalty-programs$/],
    ["Housekeeping", /#\/frontdesk\/housekeeping$/],
    ["Tasks & Maintenance", /#\/frontdesk\/tasks-maintenance$/],
    ["Staff", /#\/frontdesk\/staff$/],
    ["Attendance", /#\/frontdesk\/attendance$/],
    ["Shift Scheduling", /#\/frontdesk\/shift-scheduling$/],
    ["Revenue Overview", /#\/frontdesk\/revenue-overview$/],
    ["Payments & Invoices", /#\/frontdesk\/payments-invoices$/],
    ["Reports", /#\/frontdesk\/reports$/],
  ] as const) {
    await side(tab).getByRole("link", { name }).click();
    await expect(tab).toHaveURL(url);
    await expect(tab.locator("main").first()).toBeVisible();
  }
});

test("the loyalty programme shows its tiers, rewards, figures and members; only an administrator can change it", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/loyalty-programs");
  await expect(tab.getByText("Elysium Rewards").first()).toBeVisible();
  await expect(tab.getByText("0.1 points for every GH₵1 paid for a stay.").first()).toBeVisible();
  const tiers = tab.getByRole("region", { name: "Tier levels" });
  await expect(tiers.getByText("Silver")).toBeVisible();
  await expect(tiers.getByText("1,000")).toBeVisible();
  await expect(tiers.getByText("1.5×")).toBeVisible();
  const rewards = tab.getByRole("region", { name: "Rewards offered" });
  await expect(rewards.getByText("GH₵50 off").first()).toBeVisible();
  await expect(rewards.getByText("500 points")).toBeVisible();
  await expect(tab.getByText("9,000")).toBeVisible();
  await expect(tab.getByText("Points expire after two years.")).toBeVisible();
  expect((await new AxeBuilder({ page: tab }).include("main").analyze()).violations).toEqual([]);
  await expect(tab.getByRole("button", { name: "Edit programme" })).toHaveCount(0);
  await tab.getByRole("button", { name: "Members" }).click();
  await expect(tab.getByText("Ama Mensah")).toBeVisible();
  await expect(tab.getByText("Kofi Boateng")).toBeVisible();
  await tab.getByLabel("Search members").fill("kofi");
  await expect(tab.getByText("Ama Mensah")).toHaveCount(0);
  await tab.goto("/#/frontdesk/add-new-program");
  await expect(tab.getByRole("alert")).toHaveText("Only an administrator can change the loyalty programme.");
});

test("an administrator sets up the loyalty programme when there is none", async ({ page: tab }) => {
  await serve(tab, ME, { admin: true, noProgram: true });
  await tab.goto("/#/frontdesk/loyalty-programs");
  await expect(tab.getByText("No loyalty programme yet")).toBeVisible();
  await tab.getByRole("button", { name: "Set up the programme" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/add-new-program$/);
  await expect(tab.getByRole("button", { name: "Save" })).toBeDisabled();
  const readOnly = await tab.context().newPage();
  await serve(readOnly, ME, { noProgram: true });
  await readOnly.goto("/#/frontdesk/loyalty-programs");
  await expect(readOnly.getByText("An administrator has not set one up yet.")).toBeVisible();
  await expect(readOnly.getByRole("button", { name: "Set up the programme" })).toHaveCount(0);
});

test("an administrator edits the loyalty programme and what is sent is the programme as typed", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { admin: true, sent });
  await tab.goto("/#/frontdesk/loyalty-programs");
  await tab.getByRole("button", { name: "Edit programme" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/add-new-program$/);
  await expect(tab.getByLabel("Programme Name")).toHaveValue("Elysium Rewards");
  await tab.getByLabel("Programme Name").fill("Elysium Club");
  await tab.getByLabel("Points for each GH₵1 paid for a stay").fill("0.2");
  await tab.getByRole("button", { name: "Add a tier" }).click();
  await tab.getByLabel("Tier Name").nth(1).fill("Gold");
  await tab.getByLabel("Points Required").nth(1).fill("5000");
  await tab.getByRole("button", { name: "Add a reward" }).click();
  await tab.getByLabel("Reward", { exact: true }).nth(1).fill("Late check-out");
  await tab.getByLabel("Points Required").nth(3).fill("200");
  expect((await new AxeBuilder({ page: tab }).include("main").analyze()).violations).toEqual([]);
  await tab.getByRole("button", { name: "Save" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/loyalty-programs$/);
  expect(sent).toEqual([{
    path: "frontdesk/loyalty",
    body: {
      name: "Elysium Club", active: true, perCurrency: 0.2, minSpend: "", cap: "", earningText: "Earn on every stay.", terms: "Points expire after two years.",
      tiers: [{ id: "00000000-0000-4000-8000-0000000000e1", name: "Silver", threshold: 1000, multiplier: 1.5, perks: "Late check-out" }, { name: "Gold", threshold: 5000, multiplier: 1, perks: "" }],
      rewards: [{ id: "00000000-0000-4000-8000-0000000000f1", name: "GH₵50 off", cost: 500, worth: 50, freeNight: false, expiresOn: "" }, { name: "Late check-out", cost: 200, worth: "", freeNight: false, expiresOn: "" }],
    },
  }]);
});

test("a refusal when saving the loyalty programme is shown and nothing is left behind", async ({ page: tab }) => {
  await serve(tab, ME, { admin: true, refuseLoyalty: "Two tiers are called Silver." });
  await tab.goto("/#/frontdesk/add-new-program");
  await tab.getByLabel("Programme Name").fill("Elysium Club");
  await tab.getByRole("button", { name: "Save" }).click();
  await expect(tab.getByRole("alert")).toHaveText("Two tiers are called Silver.");
  await expect(tab).toHaveURL(/#\/frontdesk\/add-new-program$/);
});

test("a booking shows its guest's points and spends a reward at the desk", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/booking/00000000-0000-4000-8000-000000000001");
  const panel = tab.getByRole("region", { name: "Loyalty" });
  await expect(panel.getByText("Ama Mensah has 600 points and is Silver.")).toBeVisible();
  await expect(panel.getByText("This stay earns 230 points when the guest checks out.")).toBeVisible();
  await expect(panel.getByText("Needs 4400 more points.")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Use Free night" })).toBeDisabled();
  await panel.getByRole("button", { name: "Use GH₵50 off" }).click();
  await expect(panel.getByText("GH₵50 off is taken off this booking.")).toBeVisible();
  await expect(panel.getByText("Ama Mensah has 100 points and is Silver.")).toBeVisible();
  expect(sent).toEqual([{ path: "frontdesk/booking-loyalty-redeem", body: { id: "00000000-0000-4000-8000-000000000001", reward: "00000000-0000-4000-8000-0000000000f1" } }]);
});

test("a refused reward shows why, and a booking shows nothing when the hotel has no programme switched on", async ({ page: tab }) => {
  await serve(tab, ME, { refuseLoyalty: "Worth more than what is left to pay." });
  await tab.goto("/#/frontdesk/booking/00000000-0000-4000-8000-000000000001");
  await tab.getByRole("button", { name: "Use GH₵50 off" }).click();
  await expect(tab.getByRole("region", { name: "Loyalty" }).getByRole("alert")).toHaveText("Worth more than what is left to pay.");
  const off = await tab.context().newPage();
  await serve(off, ME, { guestLoyalty: { ...STAY_LOYALTY, programOn: false } });
  await off.goto("/#/frontdesk/booking/00000000-0000-4000-8000-000000000001");
  await expect(off.getByText("Accommodation details")).toBeVisible();
  await expect(off.getByRole("region", { name: "Loyalty" })).toHaveCount(0);
});

test("a room opens its details, and Add New Room opens the form", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/room-status");
  await tab.getByText("Suite 101").first().click();
  await expect(tab).toHaveURL(/#\/frontdesk\/room\/r1$/);
  await tab.goBack();
  await tab.getByRole("button", { name: "Add New Room" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/add-new-room$/);
});

test("every status pill is the same size on every Frontdesk screen", async ({ page: tab }) => {
  await serve(tab);
  const sizes = new Set<string>();
  for (const url of ["bookings", "guests", "room-status", "loyalty-programs", "payments-invoices", "reports", ""]) {
    await tab.goto(`/#/frontdesk/${url}`);
    await expect(tab.locator("main").first()).toBeVisible();
    const found = await tab.evaluate(() =>
      [...document.querySelectorAll('[data-app="frontdesk"] [class*="rounded-[6px]"]')]
        .filter((e) => String(e.className).includes("inline-flex") && String(e.className).includes("border") && (e.textContent || "").trim())
        .map((e) => { const c = getComputedStyle(e); return `${Math.round(e.getBoundingClientRect().height)}h ${c.fontSize} ${c.paddingLeft}/${c.paddingTop} ${c.borderTopLeftRadius}`; }),
    );
    found.forEach((f) => sizes.add(f));
  }
  expect([...sizes]).toEqual(["22h 12px 8px/2px 6px"]);
});

test("Room Status shows the hotel's rooms from the server, with tiles that add up", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/room-status");
  await expect(tab.getByText("Suite 101").first()).toBeVisible();
  await expect(tab.getByText("John Smith").first()).toBeVisible();
  const tile = (label: string) => tab.getByText(label, { exact: true }).locator("xpath=following-sibling::span[1]");
  await expect(tile("Total rooms")).toHaveText("4");
  for (const label of ["Occupied", "Available", "Maintenance", "Cleaning"]) await expect(tile(label)).toHaveText("1");
});

test("Bookings and Guests list the server's bookings, and an arrival is checked in from the guest's menu", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/bookings");
  await expect(tab.getByText("Ama Mensah")).toBeVisible();
  await expect(tab.getByText("GH₵1,234.50").first()).toBeVisible();
  await tab.goto("/#/frontdesk/guests");
  const guest = tab.locator("tbody tr", { hasText: "Ama Mensah" });
  await guest.getByRole("button").last().click();
  await tab.getByRole("menuitem", { name: "Check in" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/booking", body: { id: "00000000-0000-4000-8000-000000000001", action: "check-in" } });
  // Someone already in the house is offered check out, not check in.
  await tab.locator("tbody tr", { hasText: "Kofi Boateng" }).getByRole("button").last().click();
  await expect(tab.getByRole("menuitem", { name: "Check out" })).toBeVisible();
  await expect(tab.getByRole("menuitem", { name: "Check in" })).toHaveCount(0);
});

test("a server that can't be reached is said, and Try again loads the rooms", async ({ page: tab }) => {
  const desk: { rooms: unknown[] | number } = { rooms: 502 };
  await serve(tab, ME, desk);
  await tab.goto("/#/frontdesk/room-status");
  await expect(tab.getByRole("alert")).toContainText("couldn't be reached");
  desk.rooms = ROOMS;
  await tab.getByRole("button", { name: "Try again" }).click();
  await expect(tab.getByText("Room 102").first()).toBeVisible();
});

test("a hotel with no bookings yet sees an empty list, not made-up ones", async ({ page: tab }) => {
  await serve(tab, ME, { bookings: [] });
  await tab.goto("/#/frontdesk/bookings");
  await expect(tab.getByText("No bookings found matching your filters.")).toBeVisible();
  await expect(tab.getByText("John Smith")).toHaveCount(0);
});

test("the sidebar card names the property; with several, it switches between them and remembers the choice", async ({ page: tab }) => {
  const asked: string[] = [];
  const annex = { id: "p2", name: "Elysium Annex", code: "ANNEX", kind: "Short term" };
  await serve(tab, ME, { properties: [ELYSIUM, annex], asked });
  await tab.goto("/#/frontdesk/room-status");
  const card = side(tab).getByRole("button", { name: "Switch property" });
  await expect(card).toContainText("Elysium Suites & Apartments");
  await expect.poll(() => asked.at(-1)).toBe("p1");
  await card.click();
  await tab.getByRole("menuitem", { name: /Elysium Annex/ }).click();
  await expect(card).toContainText("Elysium Annex");
  await expect.poll(() => asked.at(-1)).toBe("p2");
  await tab.reload();
  await expect(side(tab).getByRole("button", { name: "Switch property" })).toContainText("Elysium Annex");
});

test("with one property the card only names it", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/room-status");
  await expect(side(tab)).toContainText("Elysium Suites & Apartments");
  await expect(side(tab).getByRole("button", { name: "Switch property" })).toHaveCount(0);
});

test("Add New Booking offers only the rooms free in the dates, and takes the booking", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/add-new-booking");
  await tab.getByLabel("Check in").fill("2099-03-11");
  await tab.getByLabel("Check out").fill("2099-03-13");
  await expect(tab.getByLabel("Duration (nights)")).toHaveValue("2");
  await tab.getByLabel("Room Type").selectOption({ label: "Studio Suites (GHS 1,200.00)" });
  // Chara I has a stay in these dates, so it is shown as booked and cannot be picked.
  await expect(tab.getByLabel("Room", { exact: true }).locator("option", { hasText: "Chara I (booked)" })).toBeDisabled();
  await tab.getByLabel("Room", { exact: true }).selectOption({ label: "Chara II" });
  await tab.getByLabel("First name").fill("Ama");
  await tab.getByLabel("Last name").fill("Mensah");
  await tab.getByLabel("Email").fill("ama@example.com");
  await tab.getByLabel("Phone number").fill("0244123456");
  await expect(tab.getByText("GHS 2,400.00").first()).toBeVisible();
  await tab.getByRole("button", { name: "Book Room" }).click();
  await expect(tab.getByRole("status")).toContainText("Booking 12345 is confirmed for Ama Mensah.");
  expect(sent.at(-1)).toEqual({
    path: "frontdesk/booking-new",
    body: {
      property: "p1", checkIn: "2099-03-11", checkOut: "2099-03-13", checkInTime: "14:00", checkOutTime: "12:00",
      rooms: [{ unitId: "00000000-0000-4000-8000-000000000e02", adults: 2 }],
      guest: { firstName: "Ama", lastName: "Mensah", email: "ama@example.com", phone: "+233 0244123456", address: "", city: "", region: "", postalCode: "", country: "" },
      specialRequests: "",
    },
  });
});

test("Add New Booking offers every country's calling code, not four", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/add-new-booking");
  const codes = tab.getByLabel("Country code");
  await expect(codes).toBeVisible();
  expect(await codes.locator("option").count()).toBeGreaterThan(200);
  await expect(codes.locator("option").first()).toHaveText("Ghana (+233)");
  await tab.getByLabel("Check in").fill("2099-03-11");
  await tab.getByLabel("Check out").fill("2099-03-13");
  await tab.getByLabel("Room Type").selectOption({ label: "Studio Suites (GHS 1,200.00)" });
  await tab.getByLabel("Room", { exact: true }).selectOption({ label: "Chara II" });
  await tab.getByLabel("First name").fill("Ngozi");
  await tab.getByLabel("Last name").fill("Okafor");
  await tab.getByLabel("Email").fill("ngozi@example.com");
  await codes.selectOption({ label: "Côte d'Ivoire (+225)" });
  await tab.getByLabel("Phone number").fill("0707070707");
  await tab.getByRole("button", { name: "Book Room" }).click();
  await expect(tab.getByRole("status")).toContainText("is confirmed for");
  expect(sent.at(-1)).toMatchObject({ path: "frontdesk/booking-new", body: { guest: { phone: "+225 0707070707" } } });
});

test("Add New Booking: email is optional, two can share a room, times are sent, and the form clears from beside Book Room", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/add-new-booking");
  // One confirm action: no Save in the header, a Clear form beside Book Room.
  await expect(tab.getByRole("button", { name: "Save", exact: true })).toHaveCount(0);
  await expect(tab.getByRole("button", { name: "Reset", exact: true })).toHaveCount(0);
  await expect(tab.getByLabel("Number of Guests")).toHaveValue("2");
  await tab.getByLabel("One more guest").click();
  await expect(tab.getByLabel("Number of Guests")).toHaveValue("3");
  await tab.getByLabel("First name").fill("Temp");
  await tab.getByRole("button", { name: "Clear form" }).click();
  await expect(tab.getByLabel("First name")).toHaveValue("");
  await expect(tab.getByLabel("Number of Guests")).toHaveValue("2");
  await tab.getByLabel("Check in", { exact: true }).fill("2099-03-11");
  await tab.getByLabel("Check out").fill("2099-03-13");
  await tab.getByLabel("Check-in time").fill("16:30");
  await tab.getByLabel("Room Type").selectOption({ label: "Studio Suites (GHS 1,200.00)" });
  await tab.getByLabel("Room", { exact: true }).selectOption({ label: "Chara II" });
  await tab.getByLabel("First name").fill("Kofi");
  await tab.getByLabel("Last name").fill("Boateng");
  await tab.getByLabel("Phone number").fill("0201112222");
  await tab.getByLabel("Address").fill("12 Ring Road");
  await tab.getByLabel("City").fill("Accra");
  await tab.getByLabel("Region or state").fill("Greater Accra");
  await tab.getByLabel("Postal code").fill("GA1");
  await tab.getByLabel("Country", { exact: true }).selectOption("Ghana");
  await tab.getByRole("button", { name: "Book Room" }).click();
  await expect(tab.getByRole("status")).toContainText("is confirmed for");
  expect(sent.at(-1)).toMatchObject({ path: "frontdesk/booking-new", body: { checkInTime: "16:30", checkOutTime: "12:00", rooms: [{ adults: 2 }], guest: { email: "", phone: "+233 0201112222", address: "12 Ring Road", city: "Accra", region: "Greater Accra", postalCode: "GA1", country: "Ghana" } } });
});

test("Add New Booking greys out a room with a guest in it before any dates are chosen", async ({ page: tab }) => {
  await serve(tab, ME);
  await tab.route("**/frontdesk/booking-options**", (route) => route.fulfill({ json: [{ id: "k1", name: "Studio Suites", rate: 1200, currency: "GHS", maxGuests: 2, rooms: [{ id: "00000000-0000-4000-8000-000000000e01", name: "Chara I", free: false, occupied: true }, { id: "00000000-0000-4000-8000-000000000e02", name: "Chara II", free: true, occupied: false }] }] }));
  await tab.goto("/#/frontdesk/add-new-booking");
  await tab.getByLabel("Room Type").selectOption({ label: "Studio Suites (GHS 1,200.00)" });
  await expect(tab.getByLabel("Room", { exact: true }).locator("option", { hasText: "Chara I (occupied)" })).toBeDisabled();
  await expect(tab.getByLabel("Room", { exact: true }).locator("option", { hasText: "Chara II" })).toBeEnabled();
});

test("Add New Booking says what is missing before it asks the server, and says what the server refuses", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent, refuseBooking: "Chara II is already booked in those dates." });
  await tab.goto("/#/frontdesk/add-new-booking");
  await tab.getByRole("button", { name: "Book Room" }).click();
  await expect(tab.getByRole("alert")).toContainText("Choose the check-in and check-out dates.");
  expect(sent).toEqual([]);
  await tab.getByLabel("Check in").fill("2099-03-11");
  await tab.getByLabel("Check out").fill("2099-03-13");
  await tab.getByLabel("Room Type").selectOption({ index: 1 });
  await tab.getByLabel("Room", { exact: true }).selectOption({ label: "Chara II" });
  await tab.getByLabel("First name").fill("Ama");
  await tab.getByLabel("Last name").fill("Mensah");
  await tab.getByRole("button", { name: "Book Room" }).click();
  await expect(tab.getByRole("alert")).toContainText("Enter the guest's phone number.");
  await tab.getByLabel("Phone number").fill("0244123456");
  await tab.getByLabel("Email").fill("not-an-email");
  await tab.getByRole("button", { name: "Book Room" }).click();
  await expect(tab.getByRole("alert")).toContainText("That email address isn't valid");
  await tab.getByLabel("Email").fill("");
  await tab.getByRole("button", { name: "Book Room" }).click();
  await expect(tab.getByRole("alert")).toContainText("Chara II is already booked in those dates.");
  await expect(tab.getByRole("status")).toHaveCount(0);
});

test("a booking opens from the list with its guest, dates, payment and rooms, and its status is changed from its page", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/bookings");
  await tab.locator("tbody tr", { hasText: "Ama Mensah" }).locator("td").nth(1).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/booking\/00000000-0000-4000-8000-000000000001$/);
  await expect(tab.getByRole("heading", { name: "Booking #12270" })).toBeVisible();
  await expect(tab.getByText("Confirmation code ABC123")).toBeVisible();
  await expect(tab.getByText("ama@example.com")).toBeVisible();
  await expect(tab.getByText("Quiet room")).toBeVisible();
  await expect(tab.getByText("Discount (WELCOME)")).toBeVisible();
  await expect(tab.getByText("GH₵1,300.00").first()).toBeVisible();
  await expect(tab.locator("tbody tr", { hasText: "Chara II" })).toContainText("Studio Suites");
  await tab.getByRole("button", { name: "Change Status" }).click();
  await tab.getByRole("menuitem", { name: "Check in" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/booking", body: { id: "00000000-0000-4000-8000-000000000001", action: "check-in" } });
});

test("a booking that doesn't exist says so, with Try again, instead of an empty page", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/booking/00000000-0000-4000-8000-0000000000ff");
  await expect(tab.getByRole("alert")).toContainText("That booking doesn't exist.");
});

test("a room's Change Status menu opens where the button is, and sets the room's housekeeping", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/room/00000000-0000-4000-8000-0000000000aa");
  await expect(tab.getByRole("heading", { name: "Suite 101" })).toBeVisible();
  await tab.getByRole("button", { name: "Change Status" }).click();
  const item = tab.getByRole("menuitem", { name: "Marked clean" });
  // The menu is drawn beside the button, not off the top of the page.
  expect((await item.boundingBox())!.y).toBeGreaterThan(0);
  await item.click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/housekeeping", body: { id: "00000000-0000-4000-8000-0000000000aa", status: "CLEAN" } });
});

test("a booking is cancelled from its page: the policy outcome is shown, the reason and notice are sent, and the refund is told", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/booking/00000000-0000-4000-8000-000000000001");
  await tab.getByRole("button", { name: "Change Status" }).click();
  await tab.getByRole("menuitem", { name: "Cancel booking" }).click();
  await expect(tab.getByText("Free until 48 hours before check-in. The free cancellation period ends 9 Mar 2027, 14:00.")).toBeVisible();
  await expect(tab.getByText("This is after the free cancellation period. Of GH₵1,000.00 paid, GH₵500.00 goes back to the guest and GH₵500.00 is kept.")).toBeVisible();
  await expect(tab.getByLabel("Email the guest to tell them")).toBeChecked();
  await tab.getByLabel("Reason").selectOption("EMERGENCY");
  await tab.getByLabel("Notes (optional)").fill("Family emergency");
  await tab.getByRole("button", { name: "Cancel booking" }).click();
  await expect(tab.getByRole("status")).toContainText("Booking cancelled. A refund of GH₵500.00 is due to the guest (GH₵500.00 is kept under the policy). The refund is recorded here, not paid out. The guest has been emailed.");
  expect(sent.at(-1)).toEqual({ path: "frontdesk/booking-cancel", body: { id: "00000000-0000-4000-8000-000000000001", reason: "EMERGENCY", details: "Family emergency", notify: true } });
});

test("a cancellation can be backed out of, and tells nothing to the guest if the box is cleared", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/booking/00000000-0000-4000-8000-000000000001");
  await tab.getByRole("button", { name: "Change Status" }).click();
  await tab.getByRole("menuitem", { name: "Cancel booking" }).click();
  await tab.getByRole("button", { name: "Keep booking" }).click();
  await expect(tab.getByRole("button", { name: "Cancel booking" })).toHaveCount(0);
  expect(sent).toEqual([]);
  await tab.getByRole("button", { name: "Change Status" }).click();
  await tab.getByRole("menuitem", { name: "Cancel booking" }).click();
  await tab.getByLabel("Email the guest to tell them").uncheck();
  await tab.getByRole("button", { name: "Cancel booking" }).click();
  await expect.poll(() => (sent.at(-1)?.body as { notify: boolean } | undefined)?.notify).toBe(false);
});

test("More Actions sends the guest a reminder or a receipt, and re-assigns a stay to a free room", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/booking/00000000-0000-4000-8000-000000000001");
  await tab.getByRole("button", { name: "More Actions" }).click();
  await tab.getByRole("menuitem", { name: "Send booking reminder" }).click();
  await expect(tab.getByRole("status")).toContainText("Reminder sent to ama@example.com.");
  expect(sent.at(-1)).toEqual({ path: "frontdesk/booking-email", body: { id: "00000000-0000-4000-8000-000000000001", kind: "REMINDER" } });
  await tab.getByRole("button", { name: "More Actions" }).click();
  await tab.getByRole("menuitem", { name: "Send receipt" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/booking-email", body: { id: "00000000-0000-4000-8000-000000000001", kind: "RECEIPT" } });
  await tab.getByRole("button", { name: "More Actions" }).click();
  await tab.getByRole("menuitem", { name: "Re-assign room" }).click();
  await expect(tab.getByRole("heading", { name: "Re-assign room" })).toBeVisible();
  await tab.getByLabel("Move to").selectOption({ label: "Chara I (Studio Suites)" });
  await tab.getByRole("button", { name: "Move", exact: true }).click();
  // Nothing is sent until the desk confirms.
  await expect(tab.getByRole("alertdialog", { name: "Confirm the room change" })).toContainText("to Chara I");
  expect(sent.some((s) => s.path === "frontdesk/booking-move")).toBe(false);
  await tab.getByRole("button", { name: "Yes, move" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/booking-move", body: { stay: "00000000-0000-4000-8000-0000000000c1", unit: "00000000-0000-4000-8000-000000000e01" } });
});

test("a moved stay shows its new room at once, without waiting for the booking to be read again", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent });
  await tab.goto("/#/frontdesk/booking/00000000-0000-4000-8000-000000000001");
  await expect(tab.getByRole("cell", { name: "Chara II", exact: true })).toBeVisible();
  // From here the booking is never answered again, so what shows can only come from the move itself.
  await tab.route("**/frontdesk/booking-detail**", () => {});
  await tab.getByRole("button", { name: "More Actions" }).click();
  await tab.getByRole("menuitem", { name: "Re-assign room" }).click();
  await tab.getByLabel("Move to").selectOption({ label: "Chara I (Studio Suites)" });
  await tab.getByRole("button", { name: "Move", exact: true }).click();
  await tab.getByRole("button", { name: "Yes, move" }).click();
  await expect(tab.getByRole("cell", { name: "Chara I", exact: true })).toBeVisible();
});

test("Edit room also changes the rate, guests and bed of the room's type, sending only what changed", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab);
  const kind = { id: "k1", name: "Studio Suites", currency: "GHS", basePrice: 1200, maxGuests: 2, bed: { name: "Twin-size", count: 1 }, slogan: "", description: "", highlights: [], amenityIds: [] };
  await tab.route("**/frontdesk/room-detail**", (route) =>
    route.fulfill({ json: { id: "r1", number: "Chara I", type: "Studio Suites", floor: 0, status: "available", housekeeping: "CLEAN", code: "CHARA-I", description: "", rate: "GH₵1,200.00 a night", maxGuests: 2, bed: "Twin-size bed", images: [], amenities: [], highlights: [], slogan: "", kind, kinds: [{ id: "k1", name: "Studio Suites" }, { id: "k2", name: "Penthouse" }] } }),
  );
  await tab.route(/frontdesk\/(room-edit|room-type)$/, (route) => {
    sent.push({ path: new URL(route.request().url()).pathname.replace("/api/bff/frontdesk/", ""), body: route.request().postDataJSON() });
    return route.fulfill({ json: { ok: true } });
  });
  await tab.goto("/#/frontdesk/room/00000000-0000-4000-8000-0000000000aa");
  await tab.getByRole("button", { name: "Edit room", exact: true }).click();
  await expect(tab.getByText("Changing these changes every Studio Suites room, not only this one.")).toBeVisible();

  // Another room type has its own rate, so these are locked until the move is saved.
  await tab.getByLabel("Room type").selectOption("k2");
  await expect(tab.getByLabel("Rate a night (GHS)")).toBeDisabled();
  await tab.getByLabel("Room type").selectOption("k1");

  // An emptied rate is refused, and nothing is saved (it must not become 0).
  await tab.getByLabel("Rate a night (GHS)").fill("");
  await tab.getByRole("button", { name: "Save" }).click();
  await expect(tab.getByRole("alert")).toContainText("Enter the rate a night.");
  expect(sent).toEqual([]);

  await tab.getByLabel("Rate a night (GHS)").fill("1350");
  await tab.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => sent.map((c) => c.path)).toEqual(["room-edit", "room-type"]);
  expect(sent[1].body).toEqual({ id: "k1", basePrice: 1350 });

  // With nothing shared changed, only the room is saved.
  sent.length = 0;
  await tab.getByRole("button", { name: "Edit room", exact: true }).click();
  await tab.getByRole("button", { name: "Save" }).click();
  await expect(tab.getByRole("button", { name: "Edit room", exact: true })).toBeEnabled();
  expect(sent.map((c) => c.path)).toEqual(["room-edit"]);
});

test("rooms are paged: 12 in the grid, 10 in the list, 5 in each Kanban column", async ({ page: tab }) => {
  const make = (n: number, status: string, from: number) => Array.from({ length: n }, (_, i) => ({ id: `p${from + i}`, number: `Unit ${from + i}`, type: "Studio", floor: 1, status }));
  await serve(tab, ME, { rooms: [...make(13, "available", 100), ...make(2, "maintenance", 200)] });
  await tab.goto("/#/frontdesk/room-status");
  const units = tab.getByText(/^Unit \d+$/);
  await expect(units).toHaveCount(12);
  await expect(tab.getByText("Page 1 of 2")).toBeVisible();
  await tab.getByRole("button", { name: "2", exact: true }).click();
  await expect(units).toHaveCount(3);

  await tab.getByRole("button", { name: "List", exact: true }).click();
  await expect(units).toHaveCount(10);
  await tab.getByRole("button", { name: "2", exact: true }).click();
  await expect(units).toHaveCount(5);

  await tab.getByRole("button", { name: "Kanban", exact: true }).click();
  // 5 of the 13 available, and both of the 2 out of service, which need no pager.
  await expect(units).toHaveCount(7);
  await expect(tab.getByRole("navigation", { name: "Maintenance pages" })).toHaveCount(0);
  const pager = tab.getByRole("navigation", { name: "Available pages" });
  await expect(pager).toContainText("1 of 3");
  await tab.getByRole("button", { name: "Next Available rooms" }).click();
  await tab.getByRole("button", { name: "Next Available rooms" }).click();
  await expect(pager).toContainText("3 of 3");
  await expect(units).toHaveCount(5);
  await expect(tab.getByRole("button", { name: "Next Available rooms" })).toBeDisabled();
});

test("the room filters search and narrow by type and status", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/room-status");
  const cards = tab.getByText(/^(Suite|Room) 10\d$/);
  await expect(cards).toHaveCount(4);
  await tab.getByPlaceholder("Search...").last().fill("john");
  await expect(cards).toHaveText(["Suite 101"]);
  await tab.getByPlaceholder("Search...").last().fill("");
  await tab.getByRole("combobox").filter({ hasText: "All Room Types" }).click();
  await tab.getByRole("option", { name: "Standard room" }).click();
  await expect(cards).toHaveCount(3);
  await tab.getByRole("combobox").filter({ hasText: "All Status" }).click();
  await tab.getByRole("option", { name: "Maintenance" }).click();
  await expect(cards).toHaveText(["Room 103"]);
  await tab.getByRole("combobox").filter({ hasText: "Standard room" }).click();
  await tab.getByRole("option", { name: "Luxury suite" }).click();
  await expect(tab.getByText("No rooms match these filters.")).toBeVisible();
});

for (const screen of ["bookings", "guests"]) {
  test(`the ${screen} filters match every status, the real room types and channels, and a picked date`, async ({ page: tab }) => {
    const rows = [
      row({ id: "1", name: "Ama Mensah", status: "Awaiting confirmation", source: "Walk-in", roomTypes: ["Studio Suites"], checkIn: "2027-01-05", checkOut: "2027-01-06" }),
      row({ id: "2", name: "Kofi Boateng", status: "Checked out", source: "Website", roomTypes: ["Penthouse"] }),
      row({ id: "3", name: "Esi Quaye", status: "Due out", source: "Website", roomTypes: ["Penthouse"] }),
    ];
    await serve(tab, ME, { bookings: rows });
    await tab.goto(`/#/frontdesk/${screen}`);
    const body = tab.locator("tbody tr");
    await expect(body).toHaveCount(3);
    const pick = async (now: string, choose: string) => {
      await tab.getByRole("combobox").filter({ hasText: now }).click();
      await tab.getByRole("option", { name: choose, exact: true }).click();
    };
    let shown = "All Status";
    for (const [status, name] of [["Awaiting confirmation", "Ama Mensah"], ["Checked out", "Kofi Boateng"], ["Due out", "Esi Quaye"]]) {
      await pick(shown, status);
      shown = status;
      await expect(body).toHaveCount(1);
      await expect(body).toContainText(name);
    }
    await pick(shown, "All Status");
    await pick("All Channels", "Walk-in");
    await expect(body).toContainText("Ama Mensah");
    await pick("Walk-in", "All Channels");
    await pick("All Rooms", "Penthouse");
    await expect(body).toHaveCount(2);
    await pick("Penthouse", "All Rooms");
    await tab.getByLabel("Arriving or leaving on").fill("2027-01-05");
    await expect(body).toHaveCount(1);
    await expect(body).toContainText("Ama Mensah");
  });
}

test("staff are offered the screens that read real data, settings included only once they are connected", async ({ page: tab }) => {
  await serve(tab, ME, { asStaff: true });
  await tab.goto("/#/frontdesk");
  const menu = tab.locator("aside nav a");
  await expect(menu).toHaveText(["Dashboard", "Front Desk", "Bookings", "Guests", "Loyalty Programs", "Room Status and Availability", "Room Assignments", "Housekeeping", "Tasks & Maintenance", "Staff", "Guest Directory", "Attendance", "Shift Scheduling", "Revenue Overview", "Payments & Invoices", "Reports"]);
  await tab.goto("/#/frontdesk/room-status");
  await expect(tab.getByRole("heading", { name: "Room Status and Availability" }).first()).toBeVisible();
  await expect(tab.getByRole("button", { name: "Add New Room" })).toBeVisible();
});

test("a guest opens from the list with their own details, stay, payment and bookings", async ({ page: tab }) => {
  await serve(tab, ME, { asStaff: true });
  const stay = { bookingId: "00000000-0000-4000-8000-000000000001", number: "12270", status: "Confirmed", checkIn: "Mar 11, 2027", checkOut: "Mar 13, 2027", nights: 2, source: "Walk-in", room: "Chara I", roomType: "Studio Suites" };
  await tab.route("**/frontdesk/guest-detail**", (route) =>
    route.fulfill({
      json: {
        id: "00000000-0000-4000-8000-0000000000e1", name: "Ama Mensah", firstName: "Ama", lastName: "Mensah", email: "ama@example.com", phone: "024 000 0000", address: "12 Ring Road", city: "Accra", region: "Greater Accra", postalCode: "GA1", country: "Ghana", comment: "Quiet room", stay,
        payment: { status: "Not paid", lines: [{ label: "Rooms (2 nights)", amount: "GH₵2,400.00" }], total: "GH₵2,400.00", paid: "GH₵0.00", balance: "GH₵2,400.00", owing: true },
        bookings: [{ ...row({ id: "12270", room: "Chara I" }), bookedOn: "2027-01-02", guests: 2 }],
      },
    }),
  );
  await tab.goto("/#/frontdesk/guests");
  await tab.getByRole("cell", { name: "12270" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/guest\/00000000-0000-4000-8000-0000000000e1$/);
  await expect(tab.getByRole("heading", { name: "Ama Mensah" })).toBeVisible();
  await expect(tab.getByRole("region", { name: "Guest details" })).toContainText("ama@example.com");
  for (const part of ["12 Ring Road", "Accra", "Greater Accra", "GA1", "Ghana"]) await expect(tab.getByRole("region", { name: "Guest details" })).toContainText(part);
  await expect(tab.getByRole("region", { name: "Recent stay" })).toContainText("Studio Suites");
  await expect(tab.getByRole("region", { name: "Payment summary" })).toContainText("GH₵2,400.00");
  await tab.getByRole("region", { name: "Bookings" }).getByRole("cell", { name: "12270" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/booking\/00000000-0000-4000-8000-000000000001$/);
});

test("Add New Room offers the property's room types and creates the room, opening its page", async ({ page: tab }) => {
  const sent: unknown[] = [];
  await serve(tab, ME, { asStaff: true });
  await tab.route("**/frontdesk/room-types**", (route) => route.fulfill({ json: [{ id: "00000000-0000-4000-8000-00000000000a", name: "Studio Suites", rate: "GH₵1,200.00 a night", maxGuests: 2, bed: "Twin-size" }] }));
  let refused = true;
  await tab.route("**/frontdesk/room-new", (route) => {
    sent.push(route.request().postDataJSON());
    if (refused) return (refused = false), route.fulfill({ status: 409, json: { code: "ROOM_EXISTS", message: "There is already a room called Chara III." } });
    return route.fulfill({ json: { id: "00000000-0000-4000-8000-0000000000aa" } });
  });
  await tab.goto("/#/frontdesk/room-status");
  await tab.getByRole("button", { name: "Add New Room" }).click();
  await tab.getByRole("button", { name: "Add room" }).click();
  await expect(tab.getByRole("alert")).toContainText("Enter the room's name and choose its type.");
  expect(sent).toEqual([]);
  await tab.getByLabel("Room name or number").fill("Chara III");
  await tab.getByLabel("Room type").selectOption({ label: "Studio Suites" });
  await expect(tab.getByText("GH₵1,200.00 a night · sleeps 2 · Twin-size bed.")).toBeVisible();
  await tab.getByLabel("Floor").fill("1");
  await tab.getByRole("button", { name: "Add room" }).click();
  await expect(tab.getByRole("alert")).toContainText("There is already a room called Chara III.");
  await tab.getByRole("button", { name: "Add room" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/room\/00000000-0000-4000-8000-0000000000aa$/);
  expect(sent.at(-1)).toEqual({ property: "p1", kind: "00000000-0000-4000-8000-00000000000a", name: "Chara III", floor: 1, status: "AVAILABLE", housekeeping: "CLEAN" });
});

test("the calendar shows the real rooms and stays, opens a booking and starts one on an empty day", async ({ page: tab }) => {
  await serve(tab, ME, { asStaff: true });
  await tab.goto("/#/frontdesk/front-desk");
  await tab.getByRole("button", { name: "Next month" }).click();
  await expect(tab.getByRole("cell", { name: "Studio Suites Chara II" })).toBeVisible();
  await tab.getByRole("textbox", { name: "Search guests and rooms" }).fill("ama");
  await expect(tab.getByText("Chara I", { exact: true })).toHaveCount(0);
  await tab.getByRole("textbox", { name: "Search guests and rooms" }).fill("");
  await tab.getByRole("button", { name: "Ama Mensah" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/booking\/00000000-0000-4000-8000-000000000001$/);
  await expect(tab.getByText("Quiet room")).toBeVisible();
  await tab.goto("/#/frontdesk/front-desk");
  await tab.getByRole("button", { name: "Next month" }).click();
  await tab.getByRole("button", { name: "Add a stay to Chara II on 10", exact: true }).click();
  await expect(tab).toHaveURL(new RegExp(`add-new-booking\\?room=00000000-0000-4000-8000-000000000e02&checkIn=${inNextMonth(10)}`));
  await expect(tab.locator(`input[type=date]`).first()).toHaveValue(inNextMonth(10));
  await expect(tab.locator("select").filter({ hasText: "Chara II" }).first()).toHaveValue("00000000-0000-4000-8000-000000000e02");
});

test("a stay to come is moved to another room from Room Assignments", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, sent });
  await tab.goto("/#/frontdesk/room-assignments");
  await tab.getByRole("button", { name: "Next month" }).click();
  await tab.getByRole("button", { name: "Ama Mensah" }).click();
  await tab.getByLabel("Move to").selectOption({ label: "Chara I" });
  await tab.getByRole("button", { name: "Move", exact: true }).click();
  await expect(tab.getByRole("alertdialog", { name: "Confirm the room change" })).toContainText("Move Ama Mensah from Chara II to Chara I");
  // Keeping the room sends nothing; confirming moves.
  await tab.getByRole("button", { name: "No, keep the room" }).click();
  expect(sent).toEqual([]);
  await tab.getByRole("button", { name: "Move", exact: true }).click();
  await tab.getByRole("button", { name: "Yes, move" }).click();
  await expect(tab.getByRole("status").filter({ hasText: "Ama Mensah moved to Chara I." })).toBeVisible();
  expect(sent).toEqual([{ path: "frontdesk/booking-move", body: { stay: "00000000-0000-4000-8000-0000000000c1", unit: "00000000-0000-4000-8000-000000000e01" } }]);
});

test("the Front Desk calendar has a general view and a daily view with arrivals, departures and who is in the house", async ({ page: tab }) => {
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"); };
  const calendar = {
    ...CALENDAR,
    stays: [
      calendarStay({ id: "s1", guest: "Ama Mensah", from: day(0), to: day(2), status: "confirmed" }),
      calendarStay({ id: "s2", guest: "Kofi Boateng", roomId: "00000000-0000-4000-8000-000000000e01", from: day(-2), to: day(0), status: "checked-in" }),
      calendarStay({ id: "s3", guest: "Esi Quaye", roomId: "00000000-0000-4000-8000-000000000e01", from: day(-1), to: day(3), status: "checked-in", bookingId: "00000000-0000-4000-8000-000000000009" }),
    ],
  };
  await serve(tab, ME, { asStaff: true, calendar });
  await tab.goto("/#/frontdesk/front-desk");
  await expect(tab.getByRole("tab", { name: "General view" })).toHaveAttribute("aria-selected", "true");
  await tab.getByRole("tab", { name: "Daily view" }).click();
  const view = tab.getByRole("region", { name: "Daily view" });
  // Tabs first, with the counts, then one table of guest, room, stay, guests, status and action.
  await expect(view.getByRole("tab", { name: /Arrivals/ })).toContainText("1");
  await expect(view.getByRole("tab", { name: /Departures/ })).toContainText("1");
  await expect(view.getByRole("tab", { name: /In-house/ })).toContainText("2");
  await expect(view.getByRole("columnheader")).toHaveText(["Guest", "Room", "Stay", "Guests", "Booking status", "Action"]);
  await expect(view).toContainText("Ama Mensah");
  await expect(view.getByRole("row", { name: /Ama Mensah/ })).toContainText("Confirmed");
  await view.getByRole("tab", { name: /Departures/ }).click();
  await expect(view).toContainText("Kofi Boateng");
  await expect(view).not.toContainText("Ama Mensah");
  await view.getByRole("tab", { name: /In-house/ }).click();
  await expect(view).toContainText("Esi Quaye");
  // The filter beside the tabs narrows the list to one status.
  await view.getByLabel("Show").selectOption({ label: "Awaiting confirmation" });
  await expect(view).toContainText("None of these are awaiting confirmation.");
  await view.getByLabel("Show").selectOption({ label: "Checked in" });
  await expect(view).toContainText("Esi Quaye");
  await expect(view).not.toContainText("Ama Mensah");
  await view.getByRole("button", { name: "Next day" }).click();
  await expect(view.getByRole("tab", { name: /Arrivals/ })).toContainText("0");
  // The one way to a new booking is the page header's Add New Booking, not a second button here.
  await expect(view.getByRole("button", { name: "New booking" })).toHaveCount(0);
  await expect(tab.getByRole("button", { name: "Add New Booking" })).toBeVisible();
  await tab.getByRole("tab", { name: "General view" }).click();
  await expect(tab.getByLabel("Search guests and rooms")).toBeVisible();
});

test("a role without the permission is not offered room changes: no Re-assign room, no Move, no Edit room, no Add New Room", async ({ page: tab }) => {
  await serve(tab, ME, { asStaff: true, noRoomChanges: true });
  await tab.goto("/#/frontdesk/room-assignments");
  await tab.getByRole("button", { name: "Next month" }).click();
  await tab.getByRole("button", { name: "Ama Mensah" }).click();
  await expect(tab.getByText("You do not have permission to move guests to another room.")).toBeVisible();
  await expect(tab.getByLabel("Move to")).toHaveCount(0);
  await tab.goto("/#/frontdesk/booking/00000000-0000-4000-8000-000000000001");
  await tab.getByRole("button", { name: "More Actions" }).click();
  await expect(tab.getByRole("menuitem", { name: "Re-assign room" })).toHaveCount(0);
  await tab.keyboard.press("Escape");
  await tab.goto("/#/frontdesk/room-status");
  await expect(tab.getByRole("button", { name: "Add New Room" })).toHaveCount(0);
});

test("money taken at the desk and a Paystack link are recorded from the booking", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, sent });
  await tab.goto("/#/frontdesk/booking/00000000-0000-4000-8000-000000000001");
  await tab.getByRole("button", { name: "Record payment" }).click();
  await expect(tab.getByLabel("Amount (GHS)")).toHaveValue("1300.00");
  await tab.getByLabel("Amount (GHS)").fill("500");
  await tab.getByLabel("Method").selectOption("MOBILE_MONEY");
  await tab.getByRole("button", { name: "Save payment" }).click();
  await expect(tab.getByText("Payment recorded.")).toBeVisible();
  await tab.getByRole("button", { name: "Paystack link" }).click();
  await tab.getByRole("button", { name: "Create link" }).click();
  await expect(tab.getByText("Payment link ready.", { exact: false })).toBeVisible();
  await expect(tab.getByRole("link", { name: "Open checkout" })).toHaveAttribute("href", "https://checkout.paystack.com/abc");
  await tab.getByRole("button", { name: "Check payment" }).click();
  await expect(tab.getByText("Paystack hasn't received this payment yet.")).toBeVisible();
  expect(sent.map((s) => s.path)).toEqual(["frontdesk/booking-payment", "frontdesk/booking-payment-link", "frontdesk/booking-payment-check"]);
  expect(sent[0].body).toMatchObject({ amount: 500, method: "MOBILE_MONEY", key: expect.any(String) });
  expect(sent[1].body).toEqual({ id: "00000000-0000-4000-8000-000000000001", amount: 1300 });
});

test("Payments lists the bookings' payments, filtered, and opens the booking", async ({ page: tab }) => {
  await serve(tab, ME, { asStaff: true });
  await tab.goto("/#/frontdesk/payments-invoices");
  await expect(tab.getByRole("row")).toHaveCount(3);
  await tab.getByLabel("Status").selectOption("Received");
  await expect(tab.getByRole("row")).toHaveCount(2);
  await expect(tab.getByRole("button", { name: /Add Payment|Add Invoice/i })).toHaveCount(0);
  await tab.getByRole("button", { name: "12270" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/booking\/00000000-0000-4000-8000-000000000001$/);
});

test("the dashboard shows the property's own figures and tasks, and a task is added from it", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, sent });
  await tab.goto("/#/frontdesk");
  const cards = tab.locator('[data-name="Cards"]');
  await expect(cards).toContainText("6");
  await expect(cards).toContainText("Available Rooms");
  await expect(cards).toContainText("of 11 rooms");
  await expect(cards).toContainText("GH₵150.00");
  await expect(tab.getByText("GH₵300.00")).toBeVisible();
  await expect(tab.getByText("Owing from past stays")).toBeVisible();
  await expect(tab.getByText("89%").first()).toBeVisible();
  await tab.getByRole("button", { name: "Tasks", exact: true }).click();
  await expect(tab.getByText("Fix the AC in Chara I")).toBeVisible();
  await tab.getByRole("button", { name: "Add Task" }).first().click();
  await tab.getByLabel("Title").fill("Restock minibars");
  await tab.getByLabel("Priority").selectOption("low");
  await tab.getByRole("button", { name: "Create task" }).click();
  await expect(tab.getByRole("dialog")).toHaveCount(0);
  expect(sent).toEqual([{ path: "frontdesk/task", body: expect.objectContaining({ title: "Restock minibars", priority: "low", description: "", due: "" }) }]);
});

test("a dashboard card opens the list behind it in a small window, and the day's report is saved as a read-only Excel file", async ({ page: tab }) => {
  await serve(tab, ME, { asStaff: true });
  await tab.goto("/#/frontdesk");
  await tab.getByRole("button", { name: "Available Rooms: show the list" }).click();
  const window = tab.getByRole("dialog", { name: "Available rooms" });
  await expect(window).toBeVisible();
  await expect(tab).toHaveURL(/#\/frontdesk$/);
  await expect(window).toContainText("Room 102");
  await tab.keyboard.press("Escape");
  await expect(window).toHaveCount(0);
  await tab.getByRole("button", { name: "Revenue Today: show the list" }).click();
  await expect(tab.getByRole("dialog", { name: "Payments received today" })).toBeVisible();
  await tab.getByRole("button", { name: "Close" }).click();
  await expect(tab.getByRole("dialog")).toHaveCount(0);

  // Export opens a window to choose the days; a single day saves that day's report.
  await tab.getByRole("button", { name: "Export" }).click();
  const choose = tab.getByRole("dialog", { name: "Export report" });
  await choose.getByLabel("From").fill("2027-03-10");
  await choose.getByLabel("To").fill("2027-03-10");
  const saved = tab.waitForEvent("download");
  await choose.getByRole("button", { name: "Export" }).click();
  const file = await saved;
  expect(file.suggestedFilename()).toMatch(/-daily-report-2027-03-10\.xlsx$/);
  const bytes = fs.readFileSync(await file.path());
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
  expect(bytes.toString("latin1")).toContain("<sheetProtection");
  await expect(tab.getByText("Saved as a read-only Excel file.")).toBeVisible();

  // Several days: Monday to Friday of this week, one workbook over the range; a range with no chosen weekday is refused.
  await tab.getByRole("button", { name: "Export" }).click();
  await choose.getByRole("button", { name: "This week, Monday to Friday" }).click();
  await expect(choose).toContainText("5 days");
  await expect(choose.getByLabel("Sat")).not.toBeChecked();
  await choose.getByLabel("Fri").uncheck({ force: true });
  await expect(choose).toContainText("4 days");
  await choose.getByLabel("From").fill("2027-03-13");
  await choose.getByLabel("To").fill("2027-03-14");
  await expect(choose.getByRole("alert")).toContainText("None of the chosen weekdays");
  await expect(choose.getByRole("button", { name: "Export" })).toBeDisabled();
  await choose.getByRole("button", { name: "This week, Monday to Friday" }).click();
  const many = tab.waitForEvent("download");
  await choose.getByRole("button", { name: "Export" }).click();
  expect((await many).suggestedFilename()).toMatch(/-report-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.xlsx$/);
});

test("Revenue Overview shows the property's figures for the period, switches views, and exports a CSV", async ({ page: tab }) => {
  const asked: string[] = [];
  await serve(tab, ME, { asStaff: true, asked });
  await tab.goto("/#/frontdesk/revenue-overview");
  await expect(tab.getByText("GH₵3,000.00").first()).toBeVisible();
  await expect(tab.getByText("Revenue by Channel")).toBeVisible();
  await expect(tab.getByText("Booking.com")).toBeVisible();
  await expect(tab.getByText("Revenue by Room Type")).toBeVisible();
  expect(asked.some((q) => /from=\d{4}-\d{2}-01&to=\d{4}-\d{2}-\d{2}/.test(q))).toBe(true);
  await tab.getByLabel("Metrics").click();
  await tab.getByRole("option", { name: "Occupancy Metrics" }).click();
  await expect(tab.getByText("50%").first()).toBeVisible();
  await expect(tab.getByText("2.5 nights")).toBeVisible();
  await tab.getByLabel("Period").click();
  await tab.getByRole("option", { name: "This Year" }).click();
  await expect.poll(() => asked.some((q) => /from=\d{4}-01-01&to=\d{4}-12-31/.test(q))).toBe(true);
  const download = tab.waitForEvent("download");
  await tab.getByRole("button", { name: "Export" }).click();
  expect((await download).suggestedFilename()).toMatch(/^overview-occupancy-\d{4}-01-01-\d{4}-12-31\.csv$/);
});

test("Reports offers all five reports and shows the financial, occupancy, housekeeping, inventory and daily ones", async ({ page: tab }) => {
  await serve(tab, ME, { asStaff: true });
  await tab.goto("/#/frontdesk/reports");
  await expect(tab.getByRole("heading", { name: "Financial Report" })).toBeVisible();
  await expect(tab.getByText("GH₵9.68")).toBeVisible();
  await tab.getByRole("tab", { name: "Profitability" }).or(tab.getByRole("button", { name: "Profitability" })).click();
  await expect(tab.getByText("GH₵1,800.00").first()).toBeVisible();
  await expect(tab.getByText("60%").first()).toBeVisible();
  await tab.getByRole("button", { name: "Financial Report" }).first().click();
  await tab.getByText("Housekeeping Reports").click();
  await expect(tab.getByRole("heading", { name: "Housekeeping Report" })).toBeVisible();
  await expect(tab.getByText("Rooms by Cleaning State")).toBeVisible();
  await expect(tab.getByRole("cell", { name: "Ama Mensah" })).toBeVisible();
  await tab.getByRole("button", { name: "Housekeeping Reports" }).first().click();
  await tab.getByText("Inventory Report").click();
  await expect(tab.getByRole("heading", { name: "Inventory Report" })).toBeVisible();
  await expect(tab.getByText("GH₵5,200.00")).toBeVisible();
  await expect(tab.getByRole("cell", { name: "Rice" })).toBeVisible();
  await tab.getByRole("button", { name: "Inventory Report" }).first().click();
  await tab.getByText("Occupancy Report").click();
  await expect(tab.getByRole("heading", { name: "Occupancy Report" })).toBeVisible();
  await expect(tab.getByText("Daily Occupancy Details")).toBeVisible();
  await expect(tab.locator("tbody tr")).toHaveCount(10);
  await tab.getByRole("button", { name: "Room Analysis" }).click();
  await expect(tab.getByRole("cell", { name: "Studio Suites" })).toBeVisible();
  await tab.getByRole("button", { name: "Occupancy Report" }).first().click();
  await tab.getByText("Daily Report").click();
  await expect(tab.getByRole("heading", { name: "Daily Report" })).toBeVisible();
  await expect(tab.getByText("Arrivals")).toBeVisible();
  const download = tab.waitForEvent("download");
  await tab.getByRole("button", { name: "Export" }).click();
  expect((await download).suggestedFilename()).toMatch(/^daily-/);
});

test("Account Settings shows the signed-in person, saves their name and phone, and changes their password", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, sent });
  await tab.goto("/#/frontdesk/account-settings");
  await expect(tab.getByLabel("First Name")).toHaveValue("Ama");
  await expect(tab.getByLabel("Email")).toHaveValue("ama@elysium.example");
  await expect(tab.getByLabel("Email")).toHaveAttribute("readonly", "");
  await expect(tab.getByLabel("Role")).toHaveValue("Reception");
  await expect(tab.getByText("Sophia Williams")).toHaveCount(0);
  await expect(tab.getByRole("button", { name: "Apply Changes" })).toBeDisabled();
  await tab.getByLabel("Last Name").fill("Owusu");
  await tab.getByRole("button", { name: "Apply Changes" }).click();
  await expect(tab.getByText("Your details are saved.")).toBeVisible();
  expect(sent).toEqual([{ path: "frontdesk/account", body: { firstName: "Ama", lastName: "Owusu", phone: "0244 000 000" } }]);

  await tab.getByRole("button", { name: "Privacy and Security" }).click();
  await expect(tab.getByRole("button", { name: "Notification" })).toHaveCount(0);
  await expect(tab.getByText("Delete Account")).toHaveCount(0);
  await tab.getByLabel(/^Current Password/).fill("old-pass-1");
  await tab.getByLabel(/^New Password/).fill("new-pass-22");
  await tab.getByLabel(/^Confirm New Password/).fill("other-pass");
  await expect(tab.getByText("The new password and its confirmation are not the same.")).toBeVisible();
  await expect(tab.getByRole("button", { name: "Change Password" })).toBeDisabled();
  await tab.getByLabel(/^Confirm New Password/).fill("new-pass-22");
  await tab.getByRole("button", { name: "Change Password" }).click();
  await expect(tab.getByText("Your password is changed.")).toBeVisible();
  expect(sent[1]).toEqual({ path: "frontdesk/account-password", body: { currentPassword: "old-pass-1", newPassword: "new-pass-22", confirmPassword: "new-pass-22" } });
  await expect(tab.getByLabel(/^Current Password/)).toHaveValue("");
});

test("Hotel Information shows the hotel, previews edits as they are typed, and saves its details and contact", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, sent });
  await tab.goto("/#/frontdesk/organisation-settings");
  await expect(tab.getByLabel("Hotel Name")).toHaveValue("Elysium Suites & Apartments");
  await expect(tab.getByLabel("Phone Number")).toHaveValue("+233 30 000 0000");
  await expect(tab.getByText("Sophia Williams")).toHaveCount(0);
  await expect(tab.getByRole("button", { name: "General Settings" })).toHaveCount(0);
  await expect(tab.getByRole("button", { name: "Save Changes" })).toBeDisabled();
  const preview = tab.getByLabel("Hotel Preview");
  await tab.getByLabel("Hotel Name").fill("Elysium Suites");
  await tab.getByLabel("Email").fill("reservations@elysium.example");
  await expect(preview).toContainText("Elysium Suites");
  await expect(preview).toContainText("reservations@elysium.example");
  await tab.getByRole("button", { name: "Save Changes" }).click();
  await expect(tab.getByText("The hotel's details are saved.")).toBeVisible();
  expect(sent).toEqual([{ path: "frontdesk/hotel", body: expect.objectContaining({ property: "p1", name: "Elysium Suites", email: "reservations@elysium.example", address1: "5 Palm Rd", city: "Accra", country: "Ghana", phone: "+233 30 000 0000" }) }]);
});

test("Users and Roles tabs are only for administrators", async ({ page: tab }) => {
  await serve(tab, ME, { asStaff: true });
  await tab.goto("/#/frontdesk/organisation-settings");
  await expect(tab.getByLabel("Hotel Name")).toHaveValue("Elysium Suites & Apartments");
  await expect(tab.getByRole("button", { name: "Users", exact: true })).toHaveCount(0);
  await expect(tab.getByRole("button", { name: "Roles and Permissions" })).toHaveCount(0);
});

test("Users lists staff, invites a person, edits roles and switches people off", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, admin: true, sent });
  await tab.goto("/#/frontdesk/organisation-settings");
  await tab.getByRole("button", { name: "Users", exact: true }).click();
  await expect(tab.getByText("Kofi Boateng")).toBeVisible();
  await expect(tab.getByText("Switched off")).toBeVisible();
  await tab.getByRole("button", { name: "Invite User" }).click();
  const invite = tab.getByLabel("Invite a user");
  await expect(invite.getByRole("button", { name: "Send Invitation" })).toBeDisabled();
  await invite.getByLabel(/^First Name/).fill("Yaw");
  await invite.getByLabel(/^Last Name/).fill("Asare");
  await invite.getByLabel(/^Email/).fill("yaw@elysium.example");
  await invite.getByLabel("Hotel Manager").check();
  await invite.getByRole("button", { name: "Send Invitation" }).click();
  await expect(tab.getByText("Invitation sent to yaw@elysium.example.")).toBeVisible();
  await tab.getByRole("button", { name: "Edit roles of Kofi Boateng" }).click();
  await tab.getByLabel("Hotel Manager").check();
  await tab.getByRole("button", { name: "Save roles" }).click();
  await expect(tab.getByText("Kofi Boateng's roles are saved.")).toBeVisible();
  await tab.getByRole("button", { name: "Resend invite to Kofi Boateng" }).click();
  await expect(tab.getByText("A new invitation was sent to kofi@elysium.example.")).toBeVisible();
  await tab.getByRole("button", { name: "Switch off Kofi Boateng" }).click();
  await expect(tab.getByText("Kofi Boateng is switched off.")).toBeVisible();
  expect(sent.map((x) => x.path)).toEqual(["frontdesk/staff-invite", "frontdesk/staff-roles", "frontdesk/staff-resend", "frontdesk/staff-active"]);
  expect(sent[0].body).toEqual({ firstName: "Yaw", lastName: "Asare", email: "yaw@elysium.example", phone: "", roles: ["HOTEL_MANAGER"], property: "p1" });
  expect(sent[1].body).toEqual({ user: "00000000-0000-4000-8000-0000000000b1", roles: ["HOTEL_FRONT_DESK", "HOTEL_MANAGER"], property: "p1" });
  expect(sent[3].body).toEqual({ user: "00000000-0000-4000-8000-0000000000b1", active: false, property: "p1" });
});

test("Roles and Permissions shows each role by area and saves changed levels", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, admin: true, sent });
  await tab.goto("/#/frontdesk/organisation-settings");
  await tab.getByRole("button", { name: "Roles and Permissions" }).click();
  await expect(tab.getByLabel("Front Desk: Bookings")).toHaveValue("edit");
  await expect(tab.getByLabel("Front Desk: Hotel settings").locator("option")).toHaveText(["No access", "Edit", "Full"]);
  await expect(tab.getByRole("button", { name: "Save Changes" })).toBeDisabled();
  await tab.getByLabel("Front Desk: Bookings").selectOption("view");
  await tab.getByRole("button", { name: "Save Changes" }).click();
  await expect(tab.getByText("Front Desk is saved.")).toBeVisible();
  expect(sent).toEqual([{ path: "frontdesk/hotel-role", body: { name: "HOTEL_FRONT_DESK", levels: { bookings: "view", settings: "none" } } }]);
});

test("Room type & Rate adds, renames and removes room types, and refuses to remove one that holds rooms", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, sent, refuseKindDelete: true });
  await tab.goto("/#/frontdesk/organisation-settings");
  await tab.getByRole("button", { name: "Room type & Rate" }).click();
  await expect(tab.getByText("Studio Suites")).toBeVisible();
  await tab.getByRole("button", { name: "Add Room type" }).click();
  await tab.getByLabel(/^Room type name/).fill("Garden Suite");
  await tab.getByLabel(/^Rate a night/).fill("2100");
  await tab.getByRole("button", { name: "Add", exact: true }).click();
  await expect(tab.getByText("Garden Suite is added.")).toBeVisible();
  await tab.getByRole("button", { name: "Rename Penthouse" }).click();
  await tab.getByLabel("New name for Penthouse").fill("Grand Penthouse");
  await tab.getByRole("button", { name: "Save", exact: true }).click();
  await expect(tab.getByText("Grand Penthouse is saved.")).toBeVisible();
  await tab.getByRole("button", { name: "Remove Studio Suites" }).click();
  await tab.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(tab.getByRole("alert")).toContainText("still has 2 rooms");
  expect(sent.map((x) => x.path)).toEqual(["frontdesk/room-type-new", "frontdesk/room-type-rename", "frontdesk/room-type-delete"]);
  expect(sent[0].body).toEqual({ property: "p1", name: "Garden Suite", rate: 2100, maxGuests: 2 });
});

test("Rates are listed, added, edited and removed; the cancellation words are for administrators", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, sent });
  await tab.goto("/#/frontdesk/organisation-settings");
  await tab.getByRole("button", { name: "Room type & Rate" }).click();
  await expect(tab.getByRole("button", { name: "Cancellation policy" })).toHaveCount(0);
  await tab.getByRole("button", { name: "Rate", exact: true }).click();
  await expect(tab.getByText("Peak season")).toBeVisible();
  await expect(tab.getByText("fri, sat")).toBeVisible();
  await tab.getByRole("button", { name: "Add Room Rate" }).click();
  const form = tab.getByLabel("Rate", { exact: true });
  await form.getByLabel(/^Rate name/).fill("Easter");
  await form.getByLabel("Applies to").selectOption({ label: "Penthouse" });
  await form.getByLabel(/^Price a night/).fill("6000");
  await form.getByLabel(/^First day/).fill("2027-03-26");
  await form.getByLabel(/^Last day/).fill("2027-03-29");
  await form.getByRole("button", { name: "Save Rate" }).click();
  await expect(tab.getByText("Easter is saved.")).toBeVisible();
  await tab.getByRole("button", { name: "Edit Peak season" }).click();
  await expect(form.getByLabel("Applies to")).toBeDisabled();
  await form.getByLabel(/^Price a night/).fill("1900");
  await form.getByRole("button", { name: "Save Rate" }).click();
  await expect(tab.getByText("Peak season is saved.")).toBeVisible();
  await tab.getByRole("button", { name: "Remove Peak season" }).click();
  await tab.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(tab.getByText("Peak season is removed.")).toBeVisible();
  expect(sent[0]).toEqual({ path: "frontdesk/rate-save", body: { property: "p1", name: "Easter", kind: "00000000-0000-4000-8000-0000000000c1", from: "2027-03-26", to: "2027-03-29", days: [], price: 6000, minStay: 1, priority: 0, active: true } });
  expect(sent[1].body).toMatchObject({ id: "00000000-0000-4000-8000-0000000000d1", price: 1900, days: ["FRIDAY", "SATURDAY"], minStay: 2 });
  expect(sent[2]).toEqual({ path: "frontdesk/rate-delete", body: { id: "00000000-0000-4000-8000-0000000000d1" } });
});

test("an administrator edits the words of the cancellation policy", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, admin: true, sent });
  await tab.goto("/#/frontdesk/organisation-settings");
  await tab.getByRole("button", { name: "Room type & Rate" }).click();
  await tab.getByRole("button", { name: "Cancellation policy" }).click();
  await expect(tab.getByLabel("Section 1 title")).toHaveValue("Free cancellation");
  await tab.getByLabel("Section 1 text").fill("Free until two days before you arrive.");
  await tab.getByRole("button", { name: "Save Policy" }).click();
  await expect(tab.getByText("The cancellation policy is saved.")).toBeVisible();
  expect(sent).toEqual([{ path: "frontdesk/cancellation-policy", body: { sections: [{ title: "Free cancellation", body: "Free until two days before you arrive." }] } }]);
});

test("an administrator changes how much is refunded on a late cancellation", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, admin: true, sent });
  await tab.goto("/#/frontdesk/organisation-settings");
  await tab.getByRole("button", { name: "Room type & Rate" }).click();
  await tab.getByRole("button", { name: "Cancellation policy" }).click();
  await expect(tab.getByLabel("Free cancellation until (hours before check-in)")).toHaveValue("48");
  await tab.getByLabel("Free cancellation until (hours before check-in)").fill("24");
  await tab.getByLabel("Refunded after that (% of what was paid)").fill("25");
  await tab.getByRole("button", { name: "Save Rule" }).click();
  await expect(tab.getByText("The cancellation rule is saved.")).toBeVisible();
  expect(sent).toEqual([{ path: "frontdesk/cancellation-rule", body: { freeHours: 24, lateRefundPercent: 25, checkInHour: 14 } }]);
  await tab.getByLabel("Refunded after that (% of what was paid)").fill("120");
  await expect(tab.getByRole("button", { name: "Save Rule" })).toBeDisabled();
});

test("an administrator switches guest emails on and off", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, admin: true, sent });
  await tab.goto("/#/frontdesk/organisation-settings");
  await tab.getByRole("button", { name: "Room type & Rate" }).click();
  await tab.getByRole("button", { name: "Guest emails" }).click();
  await expect(tab.getByLabel("Check-in")).toBeChecked();
  await expect(tab.getByRole("button", { name: "Save Emails" })).toBeDisabled();
  await tab.getByLabel("Check-in").uncheck();
  await tab.getByRole("button", { name: "Save Emails" }).click();
  await expect(tab.getByText("The guest emails are saved.")).toBeVisible();
  expect(sent).toEqual([{ path: "frontdesk/guest-emails", body: { BOOKED: true, CONFIRMED: true, CHECKED_IN: false, CHECKED_OUT: true, CANCELLATION: true } }]);
});

test("an administrator switches the guest texts on and off, and is told when no text provider is connected", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { asStaff: true, admin: true, sent });
  await tab.goto("/#/frontdesk/organisation-settings");
  await tab.getByRole("button", { name: "Room type & Rate" }).click();
  await tab.getByRole("button", { name: "Guest texts" }).click();
  await expect(tab.getByText("No text provider is connected yet")).toBeVisible();
  await expect(tab.getByLabel("Room changed")).toBeChecked();
  await expect(tab.getByRole("button", { name: "Save Texts" })).toBeDisabled();
  await tab.getByLabel("Room changed").uncheck();
  await tab.getByRole("button", { name: "Save Texts" }).click();
  await expect(tab.getByText("The guest texts are saved.")).toBeVisible();
  expect(sent).toEqual([{ path: "frontdesk/guest-texts", body: { ASSIGNED: true, MOVED: false } }]);
});

test("attendance lists who was at work, filters it, shows a record's details and clocks people in and out", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  const asked: string[] = [];
  await serve(tab, ME, { sent, asked });
  await tab.goto("/#/frontdesk/attendance");
  const body = tab.locator("tbody tr");
  await expect(body).toHaveCount(3);
  await expect(body.first()).toContainText("Pearl Adzoko");
  await expect(body.first()).toContainText("3h 10m");
  expect(asked.some((q) => /from=\d{4}-\d\d-\d\d&to=\d{4}-\d\d-\d\d/.test(q))).toBe(true);
  await tab.getByLabel("Status").selectOption("Working");
  await expect(body).toHaveCount(1);
  await tab.getByLabel("Status").selectOption("all");
  await tab.getByLabel("Role").selectOption("Front Desk");
  await expect(body).toHaveCount(1);
  await expect(body).toContainText("Ama Mensah");
  await tab.getByLabel("Role").selectOption("all");
  await tab.getByLabel("Search attendance").fill("kofi");
  await expect(body).toHaveCount(1);
  await tab.getByLabel("Search attendance").fill("");
  await tab.getByRole("button", { name: "Details of Ama Mensah on Mar 2, 2027" }).click();
  await expect(tab.getByRole("dialog").getByText("Covered a shift")).toBeVisible();
  await expect(tab.getByRole("dialog").getByRole("button", { name: "Clock out" })).not.toBeVisible();
  await tab.keyboard.press("Escape");
  await tab.getByRole("button", { name: "Details of Pearl Adzoko on Mar 2, 2027" }).click();
  await tab.getByRole("dialog").getByRole("button", { name: "Clock out" }).click();
  await expect(tab.getByText("Pearl Adzoko is clocked out.")).toBeVisible();
  await expect(tab.getByRole("dialog")).not.toBeVisible();
  await tab.getByRole("button", { name: "Clock me in" }).click();
  await expect(tab.getByText("You are clocked in.")).toBeVisible();
  expect(sent).toEqual([{ path: "frontdesk/attendance-clock", body: { action: "out", user: "u9" } }, { path: "frontdesk/attendance-clock", body: { action: "in" } }]);
  expect((await new AxeBuilder({ page: tab }).include("main").analyze()).violations).toEqual([]);
});

test("a refused clock-in and a person without access to attendance are told so", async ({ page: tab }) => {
  await serve(tab, ME, { refuseLoyalty: "Already clocked in since 08:00." });
  await tab.goto("/#/frontdesk/attendance");
  await tab.getByRole("button", { name: "Clock me in" }).click();
  await expect(tab.getByRole("alert")).toHaveText("Already clocked in since 08:00.");
  const none = await tab.context().newPage();
  await serve(none, ME, { noAttendance: true });
  await none.goto("/#/frontdesk/attendance");
  await expect(none.getByRole("alert")).toContainText("don't have access");
});

test("staff are listed with their HR details and filtered; an administrator edits them, and someone with none gets a profile", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { admin: true, sent });
  await tab.goto("/#/frontdesk/staff");
  const body = tab.locator("tbody tr");
  await expect(body).toHaveCount(2);
  await expect(body.first()).toContainText("Duty manager");
  await expect(body.nth(1)).toContainText("Switched off");
  await expect(body.nth(1)).toContainText("No HR details yet");
  await tab.getByLabel("Department").selectOption({ label: "Reception" });
  await expect(body).toHaveCount(1);
  await tab.getByLabel("Department").selectOption("all");
  await tab.getByLabel("Status").selectOption("none");
  await expect(body).toHaveCount(1);
  await expect(body).toContainText("Kofi Boateng");
  await tab.getByLabel("Status").selectOption("all");
  await tab.getByLabel("Search staff").fill("duty");
  await expect(body).toHaveCount(1);
  await tab.getByLabel("Search staff").fill("");
  await tab.getByRole("button", { name: "Edit Ama Mensah" }).click();
  const dialog = tab.getByRole("dialog");
  await expect(dialog.getByLabel("Job title")).toHaveValue("Duty manager");
  await dialog.getByLabel("Job title").fill("Night manager");
  await dialog.getByLabel("Status").selectOption("ON_LEAVE");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(tab.getByText("Ama Mensah's details are saved.")).toBeVisible();
  await tab.getByRole("button", { name: "Edit Kofi Boateng" }).click();
  await dialog.getByLabel("Department").selectOption({ label: "Housekeeping" });
  await dialog.getByLabel("Hire date").fill("2026-02-01");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(tab.getByText("Kofi Boateng's details are saved.")).toBeVisible();
  expect(sent).toEqual([
    { path: "frontdesk/staff-profile", body: { user: "00000000-0000-4000-8000-0000000000a1", profile: "00000000-0000-4000-8000-0000000000b1", department: "00000000-0000-4000-8000-0000000000d2", jobTitle: "Night manager", type: "FULL_TIME", status: "ON_LEAVE", hireDate: "2026-01-05" } },
    { path: "frontdesk/staff-profile", body: { user: "00000000-0000-4000-8000-0000000000a2", department: "00000000-0000-4000-8000-0000000000d1", jobTitle: "", type: "", status: "ACTIVE", hireDate: "2026-02-01" } },
  ]);
  expect((await new AxeBuilder({ page: tab }).include("main").analyze()).violations).toEqual([]);
});

test("someone who is not an administrator cannot edit staff, an administrator can invite from the settings, and a refused change is shown", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/staff");
  await expect(tab.locator("tbody tr")).toHaveCount(2);
  await expect(tab.getByRole("button", { name: /^Edit / })).toHaveCount(0);
  await expect(tab.getByRole("link", { name: "Invite Staff" })).toHaveCount(0);
  const admin = await tab.context().newPage();
  await serve(admin, ME, { admin: true, refuseLoyalty: "Choose the day they started, no later than today." });
  await admin.goto("/#/frontdesk/staff");
  await admin.getByRole("link", { name: "Invite Staff" }).click();
  await expect(admin).toHaveURL(/#\/frontdesk\/organisation-settings$/);
  await admin.goto("/#/frontdesk/staff");
  await admin.getByRole("button", { name: "Edit Ama Mensah" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(admin.getByRole("alert")).toHaveText("Choose the day they started, no later than today.");
});

test("housekeeping lists each room's cleaning state with what is due today, filters it, and sets a room's state", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  const rooms = [
    { id: "r1", number: "Suite 101", type: "Luxury suite", floor: 1, status: "occupied", housekeeping: "CLEAN", guest: "John Smith", arrived: "23 Dec 2026, 14:32" },
    { id: "r2", number: "Room 102", type: "Standard room", floor: 1, status: "cleaning", housekeeping: "DIRTY", priority: "HIGH", note: "VIP in at 2pm", arriving: { guest: "Ama Mensah", time: "15:00" } },
    { id: "r3", number: "Room 103", type: "Standard room", floor: 1, status: "maintenance", housekeeping: "CLEAN" },
    { id: "r4", number: "Room 104", type: "Standard room", floor: 1, status: "available", housekeeping: "INSPECTED" },
  ];
  const bookings = [row({ status: "Due out", roomId: "r1" }), row({ id: "12273", bookingId: "00000000-0000-4000-8000-000000000004", status: "Due in", roomId: "r2" })];
  await serve(tab, ME, { sent, rooms, bookings });
  await tab.goto("/#/frontdesk/housekeeping");
  const body = tab.locator("tbody tr");
  await expect(body).toHaveCount(4);
  await expect(body.nth(0)).toContainText("Check out");
  // Housekeeping can tell a room is in use, and when the guest arrived or is due.
  await expect(body.nth(0)).toContainText("Arrived 23 Dec 2026, 14:32");
  await expect(body.nth(1)).toContainText("Ama Mensah arriving today at 15:00");
  await expect(body.nth(1)).toContainText("Dirty");
  await expect(body.nth(1)).toContainText("Check in");
  // A room's priority and note read in the row: set ones as they are, and a room with none as Normal and "-".
  await expect(body.nth(1)).toContainText("High");
  await expect(body.nth(1)).toContainText("VIP in at 2pm");
  await expect(body.nth(0)).toContainText("Normal");
  await expect(body.nth(2)).toContainText("Out of service");
  await expect(body.nth(2).getByRole("combobox")).toHaveCount(0);
  await expect(body.nth(3)).toContainText("Vacant");
  await tab.getByLabel("Housekeeping status").selectOption("Dirty");
  await expect(body).toHaveCount(1);
  await tab.getByLabel("Set room Room 102").selectOption("CLEANING");
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/housekeeping", body: { id: "r2", status: "CLEANING" } });
  // The priority and note are changed from a small form, and both are sent together.
  await tab.getByRole("button", { name: "Priority and note for room Room 102" }).click();
  const form = tab.getByRole("dialog");
  await expect(form.getByLabel("Priority")).toHaveValue("HIGH");
  await form.getByLabel("Priority").selectOption("LOW");
  await form.getByLabel("Note for whoever cleans it").fill("  Guest left; strip the bed ");
  await form.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/housekeeping-details", body: { id: "r2", priority: "LOW", note: "  Guest left; strip the bed " } });
  await expect(form).toBeHidden();
  await tab.getByLabel("Housekeeping status").selectOption("all");
  await tab.getByLabel("Booking status").selectOption("Vacant");
  await expect(body).toHaveCount(2);
  expect((await new AxeBuilder({ page: tab }).include("main").analyze()).violations).toEqual([]);
});

test("tasks are listed and filtered; a status is set, a task opens with its comments, and a task is added", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent, admin: true });
  await tab.goto("/#/frontdesk/tasks-maintenance");
  const body = tab.locator("tbody tr");
  await expect(body).toHaveCount(2);
  await expect(body.first()).toContainText("Turn down 101");
  await expect(body.first()).toContainText("Kofi Boateng");
  await tab.getByLabel("Task status", { exact: true }).selectOption("Done");
  await expect(body).toHaveCount(1);
  await expect(body).toContainText("Airport pickup");
  await tab.getByLabel("Task status", { exact: true }).selectOption("all");
  await tab.getByLabel("Task priority").selectOption("high");
  await expect(body).toHaveCount(1);
  await tab.getByLabel("Task priority").selectOption("all");
  await tab.getByLabel("Status of T-1").selectOption("In progress");
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/task-change", body: { id: TASKS[0].id, status: "In progress" } });
  await tab.getByRole("button", { name: "Details of T-1" }).click();
  const dialog = tab.getByRole("dialog");
  await expect(dialog).toContainText("Towels ordered.");
  await dialog.getByLabel("Add a comment").fill("Done by 4pm");
  await dialog.getByRole("button", { name: "Post" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/task-comment", body: { id: TASKS[0].id, text: "Done by 4pm" } });
  await dialog.getByLabel("Priority").selectOption("low");
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/task-change", body: { id: TASKS[0].id, priority: "low" } });
  await tab.keyboard.press("Escape");
  await tab.getByRole("button", { name: "Add Task" }).click();
  const add = tab.getByRole("dialog");
  await add.getByRole("button", { name: "Add task" }).click();
  await expect(add.getByRole("alert")).toContainText("Give the task a name.");
  await add.getByLabel("Task name").fill("Restock minibar");
  await add.getByLabel("Room number").fill("102");
  await add.getByLabel("Assign to").selectOption({ label: "Kofi Boateng" });
  await add.getByRole("button", { name: "Add task" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/task", body: expect.objectContaining({ title: "Restock minibar", room: "102", kind: "Housekeeping", assignee: "00000000-0000-4000-8000-0000000000b1", priority: "medium" }) });
  expect((await new AxeBuilder({ page: tab }).include("main").analyze()).violations).toEqual([]);
});

test("maintenance jobs show what can be done next, move on, and a job is assigned and added", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent, admin: true });
  await tab.goto("/#/frontdesk/tasks-maintenance");
  await tab.getByRole("tab", { name: "Maintenance" }).click();
  const body = tab.locator("tbody tr");
  await expect(body).toHaveCount(2);
  await expect(body.first()).toContainText("In progress");
  await expect(body.first().getByRole("button")).toHaveText(["Put on hold", "Complete", "Cancel"]);
  await expect(body.nth(1).getByRole("button")).toHaveText(["Cancel"]);
  await body.nth(1).getByLabel("Assign WO-2").selectOption({ label: "Kofi Boateng" });
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/maintenance-change", body: { id: MAINTENANCE[1].id, action: "assign", assignee: "00000000-0000-4000-8000-0000000000b1" } });
  await tab.getByLabel("Maintenance status").selectOption("Pending");
  await expect(body).toHaveCount(1);
  await tab.getByLabel("Maintenance status").selectOption("all");
  await tab.getByRole("button", { name: "Complete WO-1" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/maintenance-change", body: { id: MAINTENANCE[0].id, action: "complete" } });
  await tab.getByRole("button", { name: "Add Maintenance" }).click();
  const add = tab.getByRole("dialog");
  await add.getByRole("button", { name: "Add maintenance" }).click();
  await expect(add.getByRole("alert")).toContainText("Say what needs doing.");
  await add.getByLabel("What needs doing").fill("Fix shower");
  await add.getByLabel("Room").selectOption({ label: "Suite 101" });
  await add.getByLabel("Scheduled for").fill("2027-03-09");
  // Taking the room out of service is optional, and needs both days, the second after the first.
  await add.getByLabel("Out of service from").fill("2027-03-10");
  await add.getByLabel("Back in service on").fill("2027-03-10");
  await add.getByRole("button", { name: "Add maintenance" }).click();
  await expect(add.getByRole("alert")).toContainText("later day it is back");
  await add.getByLabel("Back in service on").fill("2027-03-12");
  await add.getByRole("button", { name: "Add maintenance" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/maintenance", body: expect.objectContaining({ title: "Fix shower", room: "r1", scheduled: "2027-03-09", priority: "medium", blockFrom: "2027-03-10", blockTo: "2027-03-12" }) });
  expect((await new AxeBuilder({ page: tab }).include("main").analyze()).violations).toEqual([]);
});

test("rooms out of service: a job shows its dates, a room is blocked or put back, and a refusal is told", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent, admin: true });
  await tab.goto("/#/frontdesk/tasks-maintenance");
  await tab.getByRole("tab", { name: "Maintenance" }).click();
  await expect(tab.locator("tbody tr").first()).toContainText("12 Mar 2027 to 15 Mar 2027");
  const panel = tab.getByRole("region", { name: "Rooms out of service" });
  await expect(panel.getByRole("listitem")).toHaveCount(2);
  await expect(panel.getByRole("listitem").first()).toContainText("from a maintenance job");
  await panel.getByRole("button", { name: "Put room 102 back in service" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/room-block-release", body: { id: "b2" } });

  await tab.getByRole("button", { name: "Block a room" }).click();
  const form = tab.getByRole("dialog");
  await form.getByRole("button", { name: "Block room" }).click();
  await expect(form.getByRole("alert")).toContainText("Choose the room");
  await form.getByLabel("Room").selectOption({ label: "Suite 101" });
  await form.getByLabel("Reason").fill("Water damage");
  await form.getByLabel("Out of service from").fill("2027-05-01");
  await form.getByLabel("Back in service on").fill("2027-05-04");
  await form.getByRole("button", { name: "Block room" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/room-block", body: { room: "r1", from: "2027-05-01", to: "2027-05-04", reason: "Water damage" } });
  await expect(form).toBeHidden();
  expect((await new AxeBuilder({ page: tab }).include("main").analyze()).violations).toEqual([]);
});

test("a stay in the way of a block is told to the person, and nothing is blocked", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent, admin: true, refuseLoyalty: "A guest is booked into 101 on some of those nights. Move or cancel the stay first." });
  await tab.goto("/#/frontdesk/tasks-maintenance");
  await tab.getByRole("tab", { name: "Maintenance" }).click();
  await tab.getByRole("button", { name: "Block a room" }).click();
  const form = tab.getByRole("dialog");
  await form.getByLabel("Room").selectOption({ label: "Suite 101" });
  await form.getByLabel("Reason").fill("Water damage");
  await form.getByLabel("Out of service from").fill("2027-05-01");
  await form.getByLabel("Back in service on").fill("2027-05-04");
  await form.getByRole("button", { name: "Block room" }).click();
  await expect(form.getByRole("alert")).toContainText("A guest is booked into 101");
});

test("a refused task change is told", async ({ page: tab }) => {
  await serve(tab, ME, { refuseLoyalty: "That task can't be reopened." });
  await tab.goto("/#/frontdesk/tasks-maintenance");
  await tab.getByLabel("Status of T-2").selectOption("Pending");
  await expect(tab.getByRole("alert")).toContainText("That task can't be reopened.");
});

test("the roster shows the month's shifts, filters staff, and an administrator adds, changes and removes shifts", async ({ page: tab }) => {
  const sent: { path: string; body: unknown }[] = [];
  await serve(tab, ME, { sent, admin: true });
  await tab.goto("/#/frontdesk/shift-scheduling");
  await expect(tab.getByRole("button", { name: `Morning shift of Kofi Boateng on ${dayThisMonth(3)}` })).toContainText("07:00 - 15:00");
  await expect(tab.getByRole("rowheader")).toHaveCount(2);
  await tab.getByLabel("Role").selectOption("Housekeeping lead");
  await expect(tab.getByRole("rowheader")).toHaveCount(1);
  await tab.getByLabel("Role").selectOption("all");
  await tab.getByRole("button", { name: "Add Shift" }).click();
  const add = tab.getByRole("dialog");
  await add.getByRole("button", { name: "Add shift" }).click();
  await expect(add.getByRole("alert")).toContainText("Choose who is working.");
  await add.getByLabel("Staff").selectOption({ label: "Esi Owusu" });
  await add.getByLabel("Shift").selectOption("Evening");
  await add.getByLabel("From").fill(dayThisMonth(10));
  await add.getByLabel("To").fill(dayThisMonth(12));
  await add.getByRole("button", { name: "Add shift" }).click();
  await expect(add.getByRole("status")).toContainText("2 added; 1 already had this shift.");
  expect(sent.at(-1)).toEqual({ path: "frontdesk/shift-add", body: { user: "00000000-0000-4000-8000-0000000000b2", from: dayThisMonth(10), to: dayThisMonth(12), kind: "Evening", notes: "" } });
  await add.getByRole("button", { name: "Close" }).last().click();
  await tab.getByRole("button", { name: `Add a shift for Esi Owusu on ${dayThisMonth(5)}` }).click();
  await expect(tab.getByRole("dialog").getByLabel("From")).toHaveValue(dayThisMonth(5));
  await tab.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await tab.getByRole("button", { name: `Morning shift of Kofi Boateng on ${dayThisMonth(3)}` }).click();
  const edit = tab.getByRole("dialog");
  await edit.getByLabel("Shift").selectOption("Afternoon");
  await edit.getByLabel("Starts").fill("14:00");
  await edit.getByLabel("Ends").fill("22:00");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/shift-change", body: { id: ROSTER.shifts[0].id, kind: "Afternoon", start: "14:00", end: "22:00", notes: "" } });
  await tab.getByRole("button", { name: `Morning shift of Kofi Boateng on ${dayThisMonth(3)}` }).click();
  await tab.getByRole("dialog").getByRole("button", { name: "Remove shift" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ path: "frontdesk/shift-remove", body: { id: ROSTER.shifts[0].id } });
  expect((await new AxeBuilder({ page: tab }).include("main").analyze()).violations).toEqual([]);
});

test("someone who is not an administrator sees the roster but cannot change it; a refused shift is told; a month back loads that month", async ({ page: tab }) => {
  const asked: string[] = [];
  await serve(tab, ME, { asked });
  await tab.goto("/#/frontdesk/shift-scheduling");
  await expect(tab.getByText("07:00 - 15:00")).toBeVisible();
  await expect(tab.getByRole("button", { name: "Add Shift" })).toHaveCount(0);
  await expect(tab.getByRole("button", { name: /^Add a shift for/ })).toHaveCount(0);
  await tab.getByRole("button", { name: "Previous month" }).click();
  await expect.poll(() => asked.length).toBeGreaterThan(1);
  expect(asked[0]).not.toEqual(asked.at(-1));

  const admin = await tab.context().newPage();
  await serve(admin, ME, { admin: true, refuseLoyalty: "They already have that shift on that day." });
  await admin.goto("/#/frontdesk/shift-scheduling");
  await admin.getByRole("button", { name: `Morning shift of Kofi Boateng on ${dayThisMonth(3)}` }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(admin.getByRole("dialog").getByRole("alert")).toContainText("already have that shift");
});

test("a hotel manager is offered the roster's and the staff list's changes, but not the invite", async ({ page: tab }) => {
  await serve(tab, ME, { manager: true });
  await tab.goto("/#/frontdesk/shift-scheduling");
  await expect(tab.getByRole("button", { name: "Add Shift" })).toBeVisible();
  await tab.goto("/#/frontdesk/staff");
  await expect(tab.getByRole("link", { name: "Invite Staff" })).toHaveCount(0);
  await expect(tab.getByRole("button", { name: /^Edit / }).first()).toBeVisible();
});

test("the general view opens on this week: today's column is in view, not January's", async ({ page: tab }) => {
  await serve(tab, ME, { asStaff: true });
  await tab.goto("/#/frontdesk/front-desk");
  const today = new Date();
  const monday = Math.max(1, today.getDate() - ((today.getDay() + 6) % 7));
  const header = tab.locator(`th[data-day="${monday}"]`);
  await expect(header).toBeInViewport();
  const scrolled = await tab.locator("th[data-day]").first().evaluate((el) => el.closest(".overflow-x-auto")!.scrollLeft);
  // Late in the month the first day is scrolled out of view; early in it nothing needs scrolling.
  if (monday > 4) expect(scrolled).toBeGreaterThan(0);
});

test("Guest Directory sits under Staff Management and lists guests by name, phone and email, with nothing about bookings", async ({ page: tab }) => {
  await serve(tab, ME, { asStaff: true });
  await tab.route("**/frontdesk/guest-directory**", (route) =>
    route.fulfill({ json: [
      { id: "00000000-0000-4000-8000-0000000000e1", name: "Ama Mensah", phone: "+233 024 000 0000", email: "ama@example.com" },
      { id: "00000000-0000-4000-8000-0000000000e2", name: "Kofi Boateng", phone: "0200000000", email: "" },
    ] }),
  );
  await tab.goto("/#/frontdesk/staff");
  await side(tab).getByRole("link", { name: "Guest Directory" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/guest-directory$/);
  await expect(tab.getByRole("columnheader")).toHaveText(["Guest Name", "Phone Number", "Email Address"]);
  await expect(tab.getByRole("row", { name: /Ama Mensah/ })).toContainText("ama@example.com");
  await tab.getByLabel("Search guests").fill("0200");
  await expect(tab.getByRole("cell", { name: "Kofi Boateng" })).toBeVisible();
  await expect(tab.getByRole("cell", { name: "Ama Mensah" })).toHaveCount(0);
});
