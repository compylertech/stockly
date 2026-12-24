import type { BookingRow, Payment, Room } from "./data/frontdesk";
import type { Sheet } from "./xlsx";

const head = (...names: string[]) => names.map((v) => ({ v, style: "head" as const }));
const nightsOf = (from: string, to: string) => Math.max(1, Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000));

export const isoDay = (d: Date): string => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");

export interface DailyData {
  hotel: string;
  date: string;
  today: string;
  rooms: Room[];
  bookings: BookingRow[];
  payments: Payment[];
  generatedAt?: string;
}

/** What is in a day's report: who arrives, who leaves, who stays, what every room is doing, and the money received. */
export const stayRows = (bookings: BookingRow[], date: string) => ({
  arrivals: bookings.filter((b) => b.status !== "Cancelled" && b.checkIn === date),
  departures: bookings.filter((b) => b.status !== "Cancelled" && b.checkOut === date),
  inHouse: bookings.filter((b) => b.status !== "Cancelled" && b.checkIn <= date && date < b.checkOut),
});

/** The day's report as workbook sheets. */
export function dailyReport(d: DailyData): Sheet[] {
  const { arrivals, departures, inHouse } = stayRows(d.bookings, d.date);
  const bookingSheet = (name: string, list: BookingRow[]): Sheet => ({
    name,
    widths: [22, 28, 16, 22, 12, 12, 8, 16, 22, 16],
    rows: [
      head("Booking", "Guest", "Room", "Room type", "Check in", "Check out", "Nights", "Source", "Status", "Amount"),
      ...list.map((b) => [b.id, b.name, b.room + (b.roomNumber && b.roomNumber !== "-" ? " (" + b.roomNumber + ")" : ""), b.roomTypes.join(", "), b.checkIn, b.checkOut, nightsOf(b.checkIn, b.checkOut), b.source, b.status, b.amount]),
      ...(list.length === 0 ? [[{ v: "None on this day.", style: "note" as const }]] : []),
    ],
  });

  const busy = new Map<string, BookingRow>();
  for (const b of inHouse) {
    if (b.roomId) busy.set(b.roomId, b);
  }
  const roomState = (r: Room): { state: string; guest: string; leaves: string } => {
    if (d.date === d.today) return { state: { available: "Available", occupied: "Occupied", maintenance: "Out of service", cleaning: "Being cleaned" }[r.status] ?? r.status, guest: r.guest ?? "", leaves: r.checkoutDate ?? "" };
    const stay = busy.get(r.id);
    if (stay) return { state: "Occupied", guest: stay.name, leaves: stay.checkOut };
    return { state: r.status === "maintenance" ? "Out of service (as today)" : "Available", guest: "", leaves: "" };
  };
  const roomLines = d.rooms.map((r) => ({ r, ...roomState(r) }));
  const count = (state: string) => roomLines.filter((l) => l.state.startsWith(state)).length;

  const received = d.payments.filter((p) => p.date === d.date);
  const taken = received.filter((p) => p.status === "Received");
  const total = taken.reduce((sum, p) => sum + p.value, 0);

  const summary: Sheet = {
    name: "Summary",
    widths: [34, 24],
    rows: [
      [{ v: d.hotel + ": daily report", style: "title" }],
      [{ v: "This file is read-only. It is a record of the day as the system held it; change things in the system, not here.", style: "note" }],
      [],
      ["Date", d.date],
      ["Made at", d.generatedAt ?? ""],
      [],
      head("What", "How many"),
      ["Arrivals", arrivals.length],
      ["Departures", departures.length],
      ["Guests staying (in the house)", inHouse.length],
      ["Rooms in all", d.rooms.length],
      ["Rooms occupied", count("Occupied")],
      ["Rooms available", count("Available")],
      ["Rooms out of service", count("Out of service")],
      ["Payments received", taken.length],
      ["Money received", { v: total, style: "money" }],
    ],
  };

  return [
    summary,
    bookingSheet("Arrivals", arrivals),
    bookingSheet("Departures", departures),
    bookingSheet("In house", inHouse),
    {
      name: "Rooms",
      widths: [14, 24, 8, 26, 28, 14],
      rows: [
        head("Room", "Room type", "Floor", "State on " + d.date, "Guest", "Leaves"),
        ...roomLines.map((l) => [l.r.number, l.r.type, l.r.floor, l.state, l.guest, l.leaves]),
      ],
    },
    {
      name: "Payments",
      widths: [18, 18, 28, 26, 22, 16, 30],
      rows: [
        head("Payment", "Booking", "Guest", "Method", "Status", "Amount", "Note"),
        ...received.map((p) => [p.number, p.bookingNumber, p.guest, p.method, p.status, { v: p.value, style: "money" as const }, p.note]),
        ...(received.length === 0 ? [[{ v: "No payments on this day.", style: "note" as const }]] : []),
      ],
    },
  ];
}

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
/** The most days one report covers. */
export const MAX_REPORT_DAYS = 93;

const parse = (iso: string) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));

/** The days from {@code from} to {@code to} (both included) that fall on one of the chosen weekdays (0 is Sunday), oldest first. */
export function reportDays(from: string, to: string, weekdays: number[]): string[] {
  const out: string[] = [];
  if (!from || !to || to < from) return out;
  for (let d = parse(from); isoDay(d) <= to && out.length <= MAX_REPORT_DAYS; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    if (weekdays.includes(d.getDay())) out.push(isoDay(d));
  }
  return out;
}

/** A report over several days: one line a day in the summary, then every arrival, departure, stay and payment of those days, each with its day. */
export function rangeReport(d: Omit<DailyData, "date"> & { days: string[] }): Sheet[] {
  const first = d.days[0];
  const last = d.days[d.days.length - 1];
  const weekday = (day: string) => WEEKDAYS[parse(day).getDay()];
  const per = d.days.map((day) => {
    const s = stayRows(d.bookings, day);
    const taken = d.payments.filter((p) => p.date === day && p.status === "Received");
    return { day, s, taken, money: taken.reduce((sum, p) => sum + p.value, 0) };
  });
  const sum = (f: (x: (typeof per)[number]) => number) => per.reduce((n, x) => n + f(x), 0);
  const listing = (name: string, pick: (x: (typeof per)[number]) => BookingRow[]): Sheet => {
    const rows = per.flatMap((x) => pick(x).map((b) => [x.day, weekday(x.day), b.id, b.name, b.room + (b.roomNumber && b.roomNumber !== "-" ? " (" + b.roomNumber + ")" : ""), b.roomTypes.join(", "), b.checkIn, b.checkOut, nightsOf(b.checkIn, b.checkOut), b.source, b.status, b.amount]));
    return {
      name,
      widths: [12, 8, 22, 28, 16, 22, 12, 12, 8, 16, 22, 16],
      rows: [head("Day", "Weekday", "Booking", "Guest", "Room", "Room type", "Check in", "Check out", "Nights", "Source", "Status", "Amount"), ...rows, ...(rows.length === 0 ? [[{ v: "None on these days.", style: "note" as const }]] : [])],
    };
  };
  const payments = per.flatMap((x) => d.payments.filter((p) => p.date === x.day).map((p) => [x.day, p.number, p.bookingNumber, p.guest, p.method, p.status, { v: p.value, style: "money" as const }, p.note]));
  return [
    {
      name: "Summary",
      widths: [14, 10, 12, 12, 12, 18, 18],
      rows: [
        [{ v: d.hotel + ": report for " + first + " to " + last, style: "title" }],
        [{ v: "This file is read-only. It is a record of these days as the system held them; change things in the system, not here.", style: "note" }],
        ["Days in the report", d.days.length],
        ["Made at", d.generatedAt ?? ""],
        [],
        head("Day", "Weekday", "Arrivals", "Departures", "In house", "Payments received", "Money received"),
        ...per.map((x) => [x.day, weekday(x.day), x.s.arrivals.length, x.s.departures.length, x.s.inHouse.length, x.taken.length, { v: x.money, style: "money" as const }]),
        [{ v: "Total", style: "head" }, "", sum((x) => x.s.arrivals.length), sum((x) => x.s.departures.length), "", sum((x) => x.taken.length), { v: sum((x) => x.money), style: "money" as const }],
      ],
    },
    listing("Arrivals", (x) => x.s.arrivals),
    listing("Departures", (x) => x.s.departures),
    listing("In house", (x) => x.s.inHouse),
    {
      name: "Payments",
      widths: [12, 18, 18, 28, 26, 22, 16, 30],
      rows: [head("Day", "Payment", "Booking", "Guest", "Method", "Status", "Amount", "Note"), ...payments, ...(payments.length === 0 ? [[{ v: "No payments on these days.", style: "note" as const }]] : [])],
    },
  ];
}
