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
