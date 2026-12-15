/** Dates are calendar days as "YYYY-MM-DD": a stay runs from its check-in day up to, not including, its check-out day. */
export type Day = string;

export type RoomStatus = "available" | "occupied" | "cleaning" | "maintenance";
export type BookingStatus = "pending" | "confirmed" | "checked-in" | "checked-out" | "cancelled";
export type Source = "Website" | "Phone" | "Walk-in" | "Airbnb" | "Expedia";

export interface RoomType {
  id: string;
  name: string;
  /** Per night, in cedis. */
  rate: number;
  /** The most guests it sleeps. */
  capacity: number;
}

export interface Room {
  id: string;
  number: string;
  typeId: string;
  floor: number;
  status: RoomStatus;
}

export interface Guest {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
}

export interface Booking {
  id: string;
  guestId: string;
  roomTypeId: string;
  /** Set when a room has been given to the stay. */
  roomId: string | null;
  checkIn: Day;
  checkOut: Day;
  adults: number;
  children: number;
  source: Source;
  status: BookingStatus;
  extras: string[];
  notes: string;
  createdAt: string;
  cancelReason?: string;
}

export interface Extra {
  key: string;
  label: string;
  price: number;
  per: "night" | "stay";
}

export interface State {
  roomTypes: RoomType[];
  rooms: Room[];
  guests: Guest[];
  bookings: Booking[];
}

/** What an action answers: it either worked, or says why not in words for the person. */
export type Result<T = void> = { ok: true; value: T } | { ok: false; message: string };
