import { addDays, toDay } from "./domain";
import type { Booking, Day, Guest, Room, RoomType, Source, State } from "./types";

const types: RoomType[] = [
  { id: "std", name: "Standard Room", rate: 450, capacity: 2 },
  { id: "dlx", name: "Deluxe Suite", rate: 850, capacity: 3 },
  { id: "exe", name: "Executive Suite", rate: 1200, capacity: 4 },
  { id: "pre", name: "Presidential Suite", rate: 2800, capacity: 4 },
];

const rooms = (): Room[] => [
  { id: "r101", number: "101", typeId: "std", floor: 1, status: "available" },
  { id: "r102", number: "102", typeId: "std", floor: 1, status: "available" },
  { id: "r103", number: "103", typeId: "std", floor: 1, status: "available" },
  { id: "r104", number: "104", typeId: "std", floor: 1, status: "maintenance" },
  { id: "r201", number: "201", typeId: "dlx", floor: 2, status: "available" },
  { id: "r202", number: "202", typeId: "dlx", floor: 2, status: "available" },
  { id: "r203", number: "203", typeId: "dlx", floor: 2, status: "available" },
  { id: "r301", number: "301", typeId: "exe", floor: 3, status: "available" },
  { id: "r302", number: "302", typeId: "exe", floor: 3, status: "available" },
  { id: "r401", number: "401", typeId: "pre", floor: 4, status: "available" },
];

const guests: Guest[] = [
  { id: "g1", name: "Kwame Asante", email: "kwame.asante@example.com", phone: "024 555 0101", address: "East Legon, Accra", notes: "Prefers a high floor." },
  { id: "g2", name: "Abena Mensah", email: "abena.mensah@example.com", phone: "020 555 0102", address: "Osu, Accra", notes: "" },
  { id: "g3", name: "Yaw Boateng", email: "yaw.boateng@example.com", phone: "054 555 0103", address: "Kumasi", notes: "Allergic to feathers: no feather pillows." },
  { id: "g4", name: "Efua Sarpong", email: "efua.sarpong@example.com", phone: "027 555 0104", address: "Takoradi", notes: "" },
  { id: "g5", name: "Kofi Owusu", email: "kofi.owusu@example.com", phone: "050 555 0105", address: "Tema", notes: "Airline crew: late arrivals." },
  { id: "g6", name: "Ama Darko", email: "ama.darko@example.com", phone: "024 555 0106", address: "Cape Coast", notes: "" },
  { id: "g7", name: "Nana Adjei", email: "nana.adjei@example.com", phone: "055 555 0107", address: "Spintex, Accra", notes: "Celebrating an anniversary." },
  { id: "g8", name: "Esi Quaye", email: "esi.quaye@example.com", phone: "026 555 0108", address: "Labone, Accra", notes: "" },
  { id: "g9", name: "Kojo Ankrah", email: "kojo.ankrah@example.com", phone: "020 555 0109", address: "Ho", notes: "" },
  { id: "g10", name: "Akosua Frimpong", email: "akosua.frimpong@example.com", phone: "024 555 0110", address: "Sunyani", notes: "" },
];

/**
 * A believable week around `today`, so the app always looks lived in: guests arriving and leaving today, some in the house, some coming,
 * some gone. The rooms' own status matches what the stays say.
 */
export function sample(today: Day): State {
  const at = (n: number) => addDays(today, n);
  let seq = 1040;
  const stay = (guestId: string, roomTypeId: string, roomId: string | null, from: number, to: number, status: Booking["status"], source: Source, adults = 2, extras: string[] = [], notes = ""): Booking => ({
    id: `EH-${++seq}`,
    guestId,
    roomTypeId,
    roomId,
    checkIn: at(from),
    checkOut: at(to),
    adults,
    children: 0,
    source,
    status,
    extras,
    notes,
    createdAt: new Date(`${at(Math.min(from, 0) - 5)}T09:00:00`).toISOString(),
  });
  const bookings: Booking[] = [
    // In the house now.
    stay("g1", "dlx", "r201", -2, 2, "checked-in", "Website", 2, ["breakfast"]),
    stay("g3", "std", "r101", -1, 1, "checked-in", "Phone", 1),
    stay("g7", "pre", "r401", -3, 3, "checked-in", "Website", 2, ["breakfast", "late-checkout"], "Anniversary: a cake in the room."),
    // Leaving today.
    stay("g4", "std", "r102", -3, 0, "checked-in", "Airbnb", 2),
    stay("g8", "exe", "r301", -4, 0, "checked-in", "Expedia", 2, ["breakfast"]),
    // Arriving today.
    stay("g2", "dlx", "r202", 0, 3, "confirmed", "Website", 2, ["airport"]),
    stay("g5", "std", null, 0, 2, "confirmed", "Phone", 1),
    stay("g9", "exe", null, 0, 4, "pending", "Website", 3, ["extra-bed"]),
    // Coming.
    stay("g6", "dlx", "r203", 2, 5, "confirmed", "Website", 2),
    stay("g10", "std", null, 3, 6, "pending", "Expedia", 2, ["breakfast"]),
    stay("g1", "pre", null, 6, 9, "confirmed", "Phone", 2, ["airport", "breakfast"]),
    // Gone.
    stay("g2", "std", "r103", -9, -6, "checked-out", "Website"),
    stay("g6", "dlx", "r202", -8, -5, "checked-out", "Airbnb"),
    stay("g9", "std", null, 4, 7, "cancelled", "Walk-in"),
  ];
  bookings[bookings.length - 1].cancelReason = "Changed plans";
  const placed = rooms();
  // The room of a stay in the house is occupied; one that has just been left is being cleaned.
  for (const b of bookings) {
    if (b.status === "checked-in" && b.roomId) placed.find((r) => r.id === b.roomId)!.status = "occupied";
  }
  placed.find((r) => r.id === "r103")!.status = "cleaning";
  return { roomTypes: types, rooms: placed, guests: guests.map((g) => ({ ...g })), bookings };
}

export const sampleToday = () => sample(toDay(new Date()));
