type Json = Record<string, any>;

/**
 * What a room costs a night: the rule the channel manager's calendar already uses (project-x, AiosellCalendar), so the desk and
 * the channels agree. Of the active per-night rates covering the date (and its day of the week), the highest priority wins, then the
 * one that starts latest. A room's own rate comes first, then its room type's, then a property-wide one, then the base price.
 */
const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const dayOf = (iso: unknown) => String(iso ?? "").slice(0, 10);

function applying(rates: Json[], date: string): Json | undefined {
  const weekday = DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
  return rates
    .filter((r) => r.active !== false)
    .filter((r) => !r.priceUnit || String(r.priceUnit).toLowerCase() === "per_night")
    .filter((r) => dayOf(r.startDate) <= date && dayOf(r.endDate) >= date)
    .filter((r) => !Array.isArray(r.applicableDays) || r.applicableDays.length === 0 || r.applicableDays.includes(weekday))
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || String(b.startDate).localeCompare(String(a.startDate)))[0];
}

export interface RoomPrice {
  /** One price for each night, first night first. */
  nights: number[];
  total: number;
  /** The average a night, to the pesewa. */
  average: number;
  /** The fewest nights the rate that covers the first night asks for; 0 if none. */
  minStay: number;
  /** Whether any night was priced from a rate rather than the base price. */
  fromRates: boolean;
}

const cents = (n: number) => Math.round(n * 100) / 100;

/** Prices each night of a stay, [from, to), for a room (or room type) with the given ids and base price. */
export function stayPrice(rates: Json[], ids: { room?: string; kind?: string }, base: number, from: string, to: string): RoomPrice {
  const scopes: Json[][] = [
    ids.room ? rates.filter((r) => String(r.unitId) === ids.room) : [],
    ids.kind ? rates.filter((r) => String(r.unitId) === ids.kind) : [],
    rates.filter((r) => !r.unitId),
  ];
  const nights: number[] = [];
  let minStay = 0;
  let fromRates = false;
  for (let t = Date.parse(`${from}T00:00:00Z`), i = 0; t < Date.parse(`${to}T00:00:00Z`); t += 86_400_000, i++) {
    const date = new Date(t).toISOString().slice(0, 10);
    let found: Json | undefined;
    for (const scope of scopes) {
      found = applying(scope, date);
      if (found) break;
    }
    if (found) fromRates = true;
    if (i === 0) minStay = Number(found?.minStayNights ?? 0);
    nights.push(cents(found ? Number(found.price) : base));
  }
  const total = cents(nights.reduce((a, b) => a + b, 0));
  return { nights, total, average: nights.length ? cents(total / nights.length) : 0, minStay, fromRates };
}
