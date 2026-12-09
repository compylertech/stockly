export function dateOnly(d: Date): string {
  return d.toISOString().slice(0, 10); // YYYY-MM-DD, UTC
}

export function startOfUtcDay(d: Date): Date {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

export function addUtcDays(d: Date, days: number): Date {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + days);
  return x;
}

/** Exclusive upper bound (start of the day after `d`), so a "to" date includes its whole day. */
export function endOfUtcDayExclusive(d: Date): Date {
  return addUtcDays(startOfUtcDay(d), 1);
}
