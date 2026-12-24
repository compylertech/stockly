// Frontdesk's data: rooms and bookings from the core API, through the suite's BFF (services/bff-stock/src/frontdesk.ts), in the shapes the screens use.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { SIGNED_OUT } from "../auth/api";

export interface Room {
  id: string;
  number: string;
  type: string;
  floor: number;
  status: "available" | "occupied" | "maintenance" | "cleaning";
  housekeeping?: "CLEAN" | "DIRTY" | "CLEANING" | "INSPECTED";
  priority?: "LOW" | "NORMAL" | "HIGH";
  note?: string;
  guest?: string;
  checkoutDate?: string;
  arrived?: string;
  arriving?: { guest: string; time: string };
}

export interface BookingRow {
  id: string;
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
  guestId: string;
  roomId: string;
  roomTypes: string[];
}

export interface Photo {
  id: string;
  url: string;
}

/** The room type a room sits under: what its rooms share, and what the page edits. */
export interface RoomKind {
  id: string;
  name: string;
  description: string;
  slogan: string;
  highlights: string[];
  basePrice: number;
  currency: string;
  maxGuests: number;
  amenityIds: string[];
  photos: Photo[];
  bed: { name: string; count: number };
}

export interface RoomDetail extends Room {
  code: string;
  description: string;
  slogan?: string;
  rate: string;
  maxGuests: number;
  bed: string;
  housekeeping?: "CLEAN" | "DIRTY" | "CLEANING" | "INSPECTED";
  images: Photo[];
  amenities: { category: string; items: string[] }[];
  highlights: string[];
  kind?: RoomKind;
  kinds: { id: string; name: string }[];
  stay?: { booking: string; name: string; email: string; phone: string; checkIn: string; checkOut: string };
}

export interface Amenity {
  id: string;
  name: string;
  category: string;
  group: string;
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/bff/frontdesk/" + path, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error("The server can't be reached. Check your connection and try again.");
  }
  const result = await response.json().catch(() => null);
  if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT));
  if (!response.ok) throw new Error(result?.message ?? "That couldn't be loaded.");
  return result as T;
}

export interface Live<T> {
  data: T[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

function useList<T>(path: string | null, one = false): Live<T> {
  const [state, setState] = useState<{ data: T[]; loading: boolean; error: string | null }>({ data: [], loading: true, error: null });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (path === null) return;
    setState((s) => ({ ...s, loading: true }));
    let current = true;
    call<T[] | T>("GET", path)
      .then((data) => current && setState({ data: (one ? [data] : data) as T[], loading: false, error: null }))
      .catch((e: Error) => current && setState((s) => ({ ...s, loading: false, error: e.message })));
    return () => {
      current = false;
    };
  }, [path, round]);
  const reload = useCallback(() => setRound((n) => n + 1), []);
  return { ...state, reload };
}

export interface Property {
  id: string;
  name: string;
  code: string;
  kind: string;
}

interface PropertyState {
  /** Every property the desk can work in. */
  properties: Property[];
  /** The one it is working in now; undefined until they have loaded, or if the organisation has none. */
  current: Property | undefined;
  choose: (id: string) => void;
  ready: boolean;
}

const PropertyContext = createContext<PropertyState>({ properties: [], current: undefined, choose: () => {}, ready: true });
const remembered = (user: string) => `frontdesk:property:${user}`;

/** The properties of the organisation, and which one the desk is working in (kept for the next visit). */
export function PropertyProvider({ user, children }: { user: string; children: ReactNode }) {
  const [properties, setProperties] = useState<Property[]>([]);
  const [ready, setReady] = useState(false);
  const [chosen, setChosen] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(remembered(user));
    } catch {
      return null;
    }
  });
  useEffect(() => {
    let current = true;
    call<Property[]>("GET", "properties")
      .then((list) => current && (setProperties(list), setReady(true)))
      .catch(() => current && setReady(true));
    return () => {
      current = false;
    };
  }, []);
  const choose = useCallback(
    (id: string) => {
      setChosen(id);
      try {
        window.localStorage.setItem(remembered(user), id);
      } catch {
        /* the choice just isn't kept */
      }
    },
    [user],
  );
  const value = useMemo<PropertyState>(() => ({ properties, current: properties.find((p) => p.id === chosen) ?? properties[0], choose, ready }), [properties, chosen, choose, ready]);
  return <PropertyContext.Provider value={value}>{children}</PropertyContext.Provider>;
}

export const useProperty = () => useContext(PropertyContext);

/** A list read from the property the desk is working in; it waits until the properties are known, and reads again when the property changes. */
function useForProperty<T>(path: string, one = false): Live<T> {
  const { current, ready } = useProperty();
  return useList<T>(ready ? `${path}${current ? `${path.includes("?") ? "&" : "?"}property=${current.id}` : ""}` : null, one);
}

export interface RoomTypeOption {
  id: string;
  name: string;
  rate: string;
  maxGuests: number;
  bed: string;
}

/** The property's room types, for adding a room. */
export const useRoomTypes = () => useForProperty<RoomTypeOption>("room-types");
export const createRoom = (input: { property: string; kind: string; name: string; floor?: number; status: "AVAILABLE" | "MAINTENANCE"; housekeeping: "CLEAN" | "CLEANING" | "INSPECTED" }) =>
  call<{ id: string; warning?: string }>("POST", "room-new", input);

export interface GuestPage {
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
  comment: string;
  stay: { bookingId: string; number: string; status: BookingRow["status"]; checkIn: string; checkOut: string; nights: number; source: string; room: string; roomType: string; arrived: string; left: string };
  payment: { status: string; lines: { label: string; amount: string }[]; total: string; paid: string; balance: string; owing: boolean };
  bookings: (BookingRow & { bookedOn: string; guests: number })[];
}

/** One guest of the property the desk is working in, with their stays there; `data` holds it as the only row. */
export function useGuestDetail(id: string | undefined) {
  const { current, ready } = useProperty();
  return useList<GuestPage>(id && ready ? `guest-detail?id=${encodeURIComponent(id)}${current ? `&property=${current.id}` : ""}` : null, true);
}

/** One room, with what its page shows; `data` holds it as the only row. */
export const useRoomDetail = (id: string | undefined) => useList<RoomDetail>(id ? `room-detail?id=${encodeURIComponent(id)}` : null, true);
export const setRoomStatus = (id: string, status: "AVAILABLE" | "MAINTENANCE") => call<{ ok: true }>("POST", "room", { id, status });
export const loadAmenities = () => call<Amenity[]>("GET", "amenities");
export const saveRoom = (id: string, change: { name?: string; floor?: number; kind?: string }) => call<{ ok: true }>("POST", "room-edit", { id, ...change });
export const saveRoomType = (id: string, change: { description?: string; slogan?: string; highlights?: string[]; basePrice?: number; maxGuests?: number; amenityIds?: string[]; bed?: { name: string; count: number } }) =>
  call<{ ok: true }>("POST", "room-type", { id, ...change });
export const removeRoomTypePhoto = (id: string, photo: string) => call<{ ok: true }>("POST", "room-type-photo-remove", { id, photo });
/** A photo goes up as the file itself, its type in the content-type. */
export async function addRoomTypePhoto(id: string, file: File): Promise<void> {
  let response: Response;
  try {
    response = await fetch("/api/bff/frontdesk/room-type-photo?id=" + encodeURIComponent(id), { method: "POST", headers: { "content-type": file.type }, body: file });
  } catch {
    throw new Error("The server can't be reached. Check your connection and try again.");
  }
  if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT));
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.message ?? "That photo couldn't be added.");
}
export const setHousekeepingDetails = (id: string, priority: "LOW" | "NORMAL" | "HIGH" | "", note: string) => call<{ ok: true }>("POST", "housekeeping-details", { id, priority, note });
export const setHousekeeping = (id: string, status: "CLEANING" | "CLEAN" | "INSPECTED") => call<{ ok: true }>("POST", "housekeeping", { id, status });

export interface BookingDetail {
  id: string;
  number: string;
  confirmationCode: string;
  status: BookingRow["status"];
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
  canEmail: boolean;
  /** Present while the booking can still be cancelled: what cancelling now would do under the cancellation policy. */
  cancellation?: { policy: string; deadline: string; late: boolean; hasPaid: boolean; paid: string; refund: string; kept: string };
}

/** Why a booking is cancelled, as the core API names it, in words for the desk. */
export const CANCEL_REASONS: [string, string][] = [
  ["GUEST_REQUEST", "The guest asked to cancel"],
  ["EMERGENCY", "Emergency"],
  ["HEALTH_ISSUES", "Illness"],
  ["TRAVEL_RESTRICTIONS", "Travel restrictions"],
  ["WEATHER", "Weather"],
  ["PAYMENT_FAILURE", "Payment not received"],
  ["DOUBLE_BOOKING", "Double booking"],
  ["PROPERTY_UNAVAILABLE", "The room can't be used"],
  ["HOST_CANCELLATION", "The hotel cancelled"],
  ["POLICY_VIOLATION", "Breach of the hotel's rules"],
  ["FRAUD", "Fraudulent booking"],
  ["OTHER", "Another reason"],
];

export const moveStay = (stay: string, unit: string) => call<{ ok: true }>("POST", "booking-move", { stay, unit });
export const emailBooking = (id: string, kind: "REMINDER" | "RECEIPT") => call<{ ok: true; to: string }>("POST", "booking-email", { id, kind });
export const cancelBooking = (input: { id: string; reason: string; details: string; notify: boolean }) =>
  call<{ cancelled: true; late: boolean; refundDue: boolean; refund: string; kept: string; emailed: boolean; warnings: string[] }>("POST", "booking-cancel", input);

/** One booking, with what its page shows; `data` holds it as the only row. */
export const useBookingDetail = (id: string | undefined) => useList<BookingDetail>(id ? `booking-detail?id=${encodeURIComponent(id)}` : null, true);

export interface BookingOptionKind {
  id: string;
  name: string;
  /** The rate a night; with dates, the average over them. */
  rate: number;
  /** With dates: the whole stay's cost for a room of this type, by the rates. */
  total?: number;
  /** With dates: the fewest nights the first night's rate asks for. */
  minStay?: number;
  currency: string;
  maxGuests: number;
  rooms: { id: string; name: string; free: boolean; occupied?: boolean }[];
}

/** The property's room types with their rooms; once both dates are given, which rooms are free in them. */
export const useBookingOptions = (checkIn: string, checkOut: string) =>
  useForProperty<BookingOptionKind>(checkIn && checkOut ? `booking-options?checkIn=${checkIn}&checkOut=${checkOut}` : "booking-options");

export interface NewBookingInput {
  property?: string;
  checkIn: string;
  checkOut: string;
  rooms: { unitId: string; adults: number }[];
  guest: { firstName: string; lastName: string; email: string; phone: string };
  specialRequests: string;
}
export const createBooking = (input: NewBookingInput) => call<{ id: string; number: string; guest: string; newGuest: boolean }>("POST", "booking-new", input);

export interface CalendarStay {
  id: string;
  bookingId: string;
  roomId: string;
  guest: string;
  adults: number;
  children: number;
  from: string;
  to: string;
  status: "reserved" | "confirmed" | "checked-in" | "checked-out";
  channel: string;
  moveTo: { id: string; name: string }[];
}
export interface Calendar {
  types: { name: string; rooms: { id: string; name: string }[] }[];
  stays: CalendarStay[];
}
/** The property's rooms and their stays; `data` holds it as the only row. */
export const useCalendar = () => useForProperty<Calendar>("calendar", true);

export interface Payment {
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
export interface PaymentSummary {
  balance: string;
  owed: number;
  currency: string;
  onlineEnabled: boolean;
  payments: Payment[];
}
/** One booking's payments; `data` holds the summary as the only row. */
export const useBookingPayments = (id: string) => useList<PaymentSummary>(`booking-payments?id=${encodeURIComponent(id)}`, true);
export const recordPayment = (input: { id: string; amount: number; method: string; note: string; key: string }) => call<PaymentSummary>("POST", "booking-payment", input);
export const createPaymentLink = (id: string, amount: number) => call<PaymentSummary>("POST", "booking-payment-link", { id, amount });
export const checkPayment = (id: string, payment: string) => call<PaymentSummary>("POST", "booking-payment-check", { id, payment });
/** Every payment of the property's bookings. */
export const usePayments = () => useForProperty<Payment>("payments");

export interface Dashboard {
  rooms: { total: number; available: number; occupied: number; outOfService: number; clean: number; pending: number };
  bookings: { arrivalsToday: number; awaiting: number; confirmed: number; inHouse: number; departedLastWeek: number };
  money: { today: string; months: number[]; owing: string; owingPast: string };
  channels: { key: string; name: string; value: number }[];
  reviews: { average: number | null; count: number; recent: { guest: string; text: string }[] };
  tasks: { open: number; items: { id: string; title: string; status: string; priority: "low" | "medium" | "high"; due: string }[] };
}
/** The dashboard of the property the desk is working in; `data` holds it as the only row. */
export const useDashboard = () => useForProperty<Dashboard>("dashboard", true);

/** Tells the dashboard a task was added, so it reads its tasks again. */
export const TASKS_CHANGED = "frontdesk:tasks-changed";
export async function createTask(input: { property?: string; title: string; description: string; priority: "low" | "medium" | "high"; due: string; room?: string; kind?: string; assignee?: string }): Promise<void> {
  await call<{ id: string }>("POST", "task", input);
  window.dispatchEvent(new Event(TASKS_CHANGED));
}

export interface Report {
  from: string;
  to: string;
  year: number;
  currency: string;
  rooms: number;
  revenue: { total: string; value: number; change: number | null; months: number[]; monthsLastYear: number[]; channels: { name: string; value: number }[]; roomTypes: { name: string; value: number }[]; adr: string; revpar: string };
  occupancy: {
    rate: number;
    change: number | null;
    sold: number;
    available: number;
    stays: number;
    averageStay: number;
    months: number[];
    monthsLastYear: number[];
    days: { date: string; sold: number; arrivals: number; departures: number; rate: number }[];
    roomTypes: { name: string; rooms: number; sold: number; rate: number }[];
    weekdays: number[];
  };
  expenses: { total: string; value: number; change: number | null; months: number[]; categories: { name: string; value: number }[] };
  profit: { value: number; total: string; margin: number | null; perAvailableRoom: string };
}
/** Revenue, occupancy and expenses of the property between two days (YYYY-MM-DD, at most a year); `data` holds the report as the only row. */
export interface HousekeepingReport {
  rooms: number;
  states: { name: string; value: number }[];
  priorities: { name: string; value: number }[];
  withNotes: number;
  outOfService: number;
  tasks: { open: number; inProgress: number; done: number; overdue: number; byAssignee: { name: string; open: number; done: number }[] };
  maintenance: { open: number; onHold: number; inProgress: number; done: number };
}
export interface InventoryReport {
  allowed: boolean;
  items: number;
  value: number;
  valueText: string;
  low: number;
  lowItems: { name: string; onHand: number; reorder: number; unit: string }[];
  byDepartment: { name: string; value: number }[];
  topItems: { name: string; value: number }[];
}
export const useHousekeepingReport = () => useForProperty<HousekeepingReport>("report-housekeeping", true);
export const useInventoryReport = () => useList<InventoryReport>("report-inventory", true);
export const useReport = (from: string, to: string) => useForProperty<Report>(`report?from=${from}&to=${to}`, true);

export interface Account {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: string;
  admin: boolean;
  manager?: boolean;
}
/** The signed-in person; `data` holds them as the only row. */
export const useAccount = () => useList<Account>("account", true);
export const saveAccount = (input: { firstName: string; lastName: string; phone: string }) => call<Account>("POST", "account", input);
export const changePassword = (input: { currentPassword: string; newPassword: string; confirmPassword: string }) => call<{ changed: boolean }>("POST", "account-password", input);

export interface Hotel {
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
/** The hotel the desk is working in, as Hotel Information shows it; `data` holds it as the only row. */
export const useHotel = () => useForProperty<Hotel>("hotel", true);
export const saveHotel = (input: Omit<Hotel, "hasAddress"> & { property: string }) => call<Hotel>("POST", "hotel", input);

export interface RoleRef {
  name: string;
  label: string;
}
export interface StaffPerson {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  active: boolean;
  roles: RoleRef[];
}
export interface Staff {
  people: StaffPerson[];
  /** The roles a person can be given from the Users tab. */
  assignable: RoleRef[];
}
export type Level = "none" | "view" | "edit" | "full";
export interface HotelRoles {
  areas: { key: string; label: string; levels: Level[] }[];
  roles: { name: string; label: string; levels: Record<string, Level>; people: number }[];
}
export const useStaff = () => useList<Staff>("staff", true);
export const useHotelRoles = () => useList<HotelRoles>("hotel-roles", true);
export const inviteStaff = (input: { firstName: string; lastName: string; email: string; phone: string; roles: string[]; property: string }) => call<StaffPerson>("POST", "staff-invite", input);
export const resendInvite = (user: string) => call<{ sent: boolean }>("POST", "staff-resend", { user });
export const setStaffRoles = (input: { user: string; roles: string[]; property: string }) => call<StaffPerson>("POST", "staff-roles", input);
export const setStaffActive = (input: { user: string; active: boolean; property: string }) => call<StaffPerson>("POST", "staff-active", input);
export const saveHotelRole = (input: { name: string; levels: Record<string, Level> }) => call<HotelRoles>("POST", "hotel-role", input);

export interface KindRow {
  id: string;
  name: string;
  rooms: number;
  rate: number;
  currency: string;
  maxGuests: number;
}
export interface RateRow {
  id: string;
  name: string;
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
  nightly: boolean;
}
export interface PolicyPage {
  saved: boolean;
  sections: { title: string; body: string }[];
}
export const useKinds = () => useForProperty<KindRow>("room-type-list");
export const useRates = () => useForProperty<RateRow>("rates");
export const usePolicy = () => useList<PolicyPage>("cancellation-policy", true);
export const addKind = (input: { property: string; name: string; rate: number; maxGuests: number }) => call<{ id: string }>("POST", "room-type-new", input);
export const renameKind = (input: { property: string; id: string; name: string }) => call<{ ok: boolean }>("POST", "room-type-rename", input);
export const removeKind = (input: { property: string; id: string }) => call<{ ok: boolean }>("POST", "room-type-delete", input);
export interface RateInput {
  property: string;
  id?: string;
  name: string;
  kind: string;
  from: string;
  to: string;
  days: string[];
  price: number;
  minStay: number;
  priority: number;
  active: boolean;
}
export const saveRate = (input: RateInput) => call<{ id: string }>("POST", "rate-save", input);
export const removeRate = (id: string) => call<{ ok: boolean }>("POST", "rate-delete", { id });
export interface CancellationRuleView {
  freeHours: number;
  lateRefundPercent: number;
  checkInHour: number;
}
export const useCancellationRule = () => useList<CancellationRuleView>("cancellation-rule", true);
export const saveCancellationRule = (rule: CancellationRuleView) => call<CancellationRuleView>("POST", "cancellation-rule", rule);
export type GuestEmails = Record<"BOOKED" | "CONFIRMED" | "CHECKED_IN" | "CHECKED_OUT" | "CANCELLATION", boolean>;
export const useGuestEmails = () => useList<GuestEmails>("guest-emails", true);
export type GuestTexts = { ASSIGNED: boolean; MOVED: boolean; connected: boolean };
export const useGuestTexts = () => useList<GuestTexts>("guest-texts", true);
export const saveGuestTexts = (texts: Pick<GuestTexts, "ASSIGNED" | "MOVED">) => call<Pick<GuestTexts, "ASSIGNED" | "MOVED">>("POST", "guest-texts", texts);
export const saveGuestEmails = (emails: GuestEmails) => call<GuestEmails>("POST", "guest-emails", emails);
export const savePolicy = (sections: { title: string; body: string }[]) => call<PolicyPage>("POST", "cancellation-policy", { sections });

export interface LoyaltyProgram {
  set: boolean;
  active: boolean;
  name: string;
  earningText: string;
  terms: string;
  currency: string;
  perCurrency: number | null;
  minSpend: number | null;
  cap: number | null;
  earningLine: string;
  tiers: { id: string; name: string; threshold: number; multiplier: number; perks: string }[];
  rewards: { id: string; name: string; cost: number; worth: number | null; worthText: string; redeemed: number; freeNight: boolean; expiresOn: string }[];
  stats: { members: number; issued: number; redeemed: number; popular: string };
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
export interface LoyaltyInput {
  name: string;
  active: boolean;
  perCurrency: number | "";
  minSpend: number | "";
  cap: number | "";
  earningText: string;
  terms: string;
  tiers: { id?: string; name: string; threshold: number | ""; multiplier: number | ""; perks: string }[];
  rewards: { id?: string; name: string; cost: number | ""; worth: number | ""; freeNight: boolean; expiresOn: string }[];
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
export const useLoyalty = () => useList<LoyaltyProgram>("loyalty", true);
export const useLoyaltyMembers = (load: boolean) => useList<LoyaltyMember>(load ? "loyalty-members" : null);
export const saveLoyalty = (input: LoyaltyInput) => call<LoyaltyProgram>("POST", "loyalty", input);
export const useBookingLoyalty = (id: string) => useList<BookingLoyalty>(`booking-loyalty?id=${encodeURIComponent(id)}`, true);
export const redeemReward = (id: string, reward: string) => call<BookingLoyalty>("POST", "booking-loyalty-redeem", { id, reward });

export interface AttendanceRow {
  id: string;
  userId: string;
  staffId: string;
  name: string;
  email: string;
  role: string;
  day: string;
  date: string;
  checkIn: string;
  checkOut: string;
  stayTime: string;
  status: string;
  source: string;
  notes: string;
}
export const useAttendance = (from: string, to: string) => useList<AttendanceRow>(from && to && from <= to ? `attendance?from=${from}&to=${to}` : null);
export const clockStaff = (action: "in" | "out", user?: string) => call<{ ok: true }>("POST", "attendance-clock", { action, ...(user && { user }) });

export interface StaffPerson {
  userId: string;
  profileId: string;
  staffId: string;
  name: string;
  email: string;
  phone: string;
  role: string;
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
export interface StaffDirectory {
  departments: { id: string; name: string }[];
  people: StaffPerson[];
}
/** `data` holds the directory as the only row. */
export interface GuestPerson {
  id: string;
  name: string;
  email: string;
  phone: string;
}
export const useGuestDirectory = () => useList<GuestPerson>("guest-directory");
export const useStaffDirectory = () => useList<StaffDirectory>("staff-directory", true);
export const saveStaffProfile = (input: { user: string; profile?: string; department?: string; jobTitle?: string; type?: string; status?: string; hireDate?: string }) => call<{ ok: true }>("POST", "staff-profile", input);

export const useRooms = () => useForProperty<Room>("rooms");
export const useBookings = () => useForProperty<BookingRow>("bookings");

export type BookingAction = "confirm" | "check-in" | "check-out" | "no-show";

/** What the desk can do to a booking in this state. */
export function actionsFor(status: BookingRow["status"]): { action: BookingAction; label: string }[] {
  if (status === "Awaiting confirmation") return [{ action: "confirm", label: "Confirm booking" }];
  if (status === "Confirmed" || status === "Due in") return [{ action: "check-in", label: "Check in" }, { action: "no-show", label: "Mark as no-show" }];
  if (status === "Check in" || status === "Due out") return [{ action: "check-out", label: "Check out" }];
  return [];
}

export const doBooking = (bookingId: string, action: BookingAction) => call<{ ok: true }>("POST", "booking", { id: bookingId, action });

/** Stands in for a screen while its data is on the way, or could not be had. Once there is data, the screen is shown even if a later reload fails. */
export function Pending({ live, what, children }: { live: Live<unknown>; what: string; children: React.ReactNode }) {
  if (live.loading && live.data.length === 0)
    return (
      <div role="status" className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        <svg className="h-8 w-8 animate-spin text-brand" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
          <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <span className="sr-only">Loading {what}…</span>
      </div>
    );
  if (live.error && live.data.length === 0)
    return (
      <div role="alert" className="m-6 flex items-center justify-between gap-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">
        <span>{live.error}</span>
        <button className="cursor-pointer rounded-md border border-pill-danger-line px-3 py-1 font-medium" onClick={live.reload}>Try again</button>
      </div>
    );
  return <>{children}</>;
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
export interface TaskComment {
  id: string;
  author: string;
  email: string;
  text: string;
  date: string;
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
  actions: ("assign" | "start" | "hold" | "complete" | "cancel")[];
  /** The stretch the job keeps its room out of service: the first night and the day the room is back. */
  blockFrom?: string;
  blockTo?: string;
}
export interface RoomBlock {
  id: string;
  roomId: string;
  room: string;
  from: string;
  to: string;
  reason: string;
  notes: string;
  workOrderId: string;
}
export const useRoomBlocks = () => useForProperty<RoomBlock>("room-blocks");
export const blockRoom = (input: { room: string; from: string; to: string; reason: string; notes?: string }) => call<{ id: string }>("POST", "room-block", input);
export const releaseRoomBlock = (id: string) => call<{ ok: true }>("POST", "room-block-release", { id });
export const useTasks = () => useForProperty<TaskRow>("tasks");
export const useTaskComments = (id: string | null) => useList<TaskComment>(id ? `task-comments?id=${encodeURIComponent(id)}` : null);
export const changeTask = (input: { id: string; status?: TaskRow["status"]; priority?: TaskRow["priority"]; assignee?: string }) => call<{ ok: true }>("POST", "task-change", input);
export const addTaskComment = (id: string, text: string) => call<{ ok: true }>("POST", "task-comment", { id, text });
export const useMaintenance = () => useForProperty<MaintenanceRow>("maintenance");
export const createMaintenance = (input: { property?: string; title: string; description: string; priority: TaskRow["priority"]; room: string; scheduled: string; assignee: string; blockFrom?: string; blockTo?: string }) => call<{ id: string; warning?: string }>("POST", "maintenance", input);
export const moveMaintenance = (id: string, action: MaintenanceRow["actions"][number], assignee?: string) => call<{ ok: true }>("POST", "maintenance-change", { id, action, ...(assignee && { assignee }) });
/** The people a job can be given to; only an administrator can read them, anyone else gives work to nobody in particular. */
export const useAssignees = (enabled: boolean) => useList<Staff>(enabled ? "staff" : null, true);

export interface ShiftRoster {
  from: string;
  to: string;
  people: { id: string; name: string; role: string }[];
  shifts: { id: string; userId: string; date: string; kind: ShiftKind; start: string; end: string; notes: string }[];
}
export type ShiftKind = "Morning" | "Afternoon" | "Evening";
export const useShifts = (from: string, to: string) => useList<ShiftRoster>(`shifts?from=${from}&to=${to}`, true);
export const addShifts = (input: { user: string; from: string; to: string; kind: ShiftKind; start?: string; end?: string; notes?: string }) => call<{ added: number; skipped: number }>("POST", "shift-add", input);
export const changeShift = (input: { id: string; kind: ShiftKind; start?: string; end?: string; notes?: string }) => call<{ ok: true }>("POST", "shift-change", input);
export const removeShift = (id: string) => call<{ ok: true }>("POST", "shift-remove", { id });

export interface Access {
  moveRooms: boolean;
  editRooms: boolean;
  addRooms: boolean;
}
/** What the signed-in person may change among the rooms; until it is known (or if it can't be), everything is offered and the server still refuses what is not allowed. */
export function useAccess(): Access {
  const live = useList<Access>("access", true);
  return live.data[0] ?? { moveRooms: true, editRooms: true, addRooms: true };
}
