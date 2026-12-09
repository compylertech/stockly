import type { TicketDto } from "../../../lib/api/tickets.functions";
import { backendPriority } from "../../tickets/mappers";
import { slaDueDate } from "./sla";
import { startOfUtcDay } from "./dates";

export interface WeekBucket {
  label: string; // "1–7 Aug"
  weekStart: Date;
  weekEnd: Date; // exclusive
  assigned: number;
  resolved: number;
  slaCompliancePercent: number | null;
  avgResolutionMinutes: number | null;
}

function fmtDay(d: Date) {
  return d.toLocaleDateString(undefined, { day: "numeric" });
}
function fmtDayMonth(d: Date) {
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** Buckets [from, to] into 7-day windows starting at `from`, and tallies created/resolved tickets into each. */
export function buildWeeklyBuckets(
  created: TicketDto[],
  resolved: TicketDto[],
  from: Date,
  to: Date,
): WeekBucket[] {
  const buckets: WeekBucket[] = [];
  let cursor = startOfUtcDay(from);
  const last = startOfUtcDay(to);

  while (cursor <= last) {
    const weekEnd = new Date(cursor);
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 7);
    const label =
      weekEnd <= last
        ? `${fmtDay(cursor)}–${fmtDayMonth(new Date(weekEnd.getTime() - 86_400_000))}`
        : `${fmtDay(cursor)}–${fmtDayMonth(last)}`;
    buckets.push({
      label,
      weekStart: new Date(cursor),
      weekEnd: new Date(weekEnd),
      assigned: 0,
      resolved: 0,
      slaCompliancePercent: null,
      avgResolutionMinutes: null,
    });
    cursor = weekEnd;
  }
  if (buckets.length === 0) return buckets;

  function bucketFor(date: Date): WeekBucket | undefined {
    return buckets.find((b) => date >= b.weekStart && date < b.weekEnd);
  }

  for (const t of created) {
    if (!t.createdAt) continue;
    const b = bucketFor(new Date(t.createdAt));
    if (b) b.assigned += 1;
  }

  const resolveAgg = new Map<WeekBucket, { count: number; totalMs: number; compliant: number }>();
  for (const t of resolved) {
    if (!t.createdAt || !t.resolvedAt) continue;
    const resolvedAt = new Date(t.resolvedAt);
    const b = bucketFor(resolvedAt);
    if (!b) continue;
    const entry = resolveAgg.get(b) ?? { count: 0, totalMs: 0, compliant: 0 };
    entry.count += 1;
    entry.totalMs += resolvedAt.getTime() - new Date(t.createdAt).getTime();
    if (resolvedAt <= slaDueDate(t.createdAt, backendPriority(t.priority))) entry.compliant += 1;
    resolveAgg.set(b, entry);
    b.resolved += 1;
  }
  for (const [b, agg] of resolveAgg) {
    if (agg.count > 0) {
      b.avgResolutionMinutes = agg.totalMs / agg.count / 60_000;
      b.slaCompliancePercent = (agg.compliant / agg.count) * 100;
    }
  }

  return buckets;
}
