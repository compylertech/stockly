import { useMemo } from "react";
import type { Person } from "../../people";
import { backendPriority } from "../../tickets/mappers";
import type { TicketDto } from "../../../lib/api/tickets.functions";
import { slaDueDate } from "../lib/sla";
import { startOfUtcDay } from "../lib/dates";

export interface TeamRow {
  id: string;
  name: string;
  availabilityStatus: Person["availabilityStatus"];
  openTicketCount: number;
  raisedInRange: number;
  resolvedInRange: number;
  avgResolutionMinutes: number | null;
  avgFirstResponseMinutes: number | null;
  slaCompliancePercent: number | null;
  /** Daily resolved-ticket count across [from, to], oldest first — for a sparkline. */
  sparkline: number[];
}

interface Accumulator {
  raisedCount: number;
  resolvedCount: number;
  totalResolutionMs: number;
  firstResponseCount: number;
  totalFirstResponseMs: number;
  slaCompliant: number;
  slaTotal: number;
  dayBuckets: Map<string, number>;
}

function personName(p: Person): string {
  return [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email || p.userId;
}

/**
 * Joins the People directory (authoritative, real-time `openTicketCount`) with
 * per-assignee created/resolution/first-response/SLA stats derived from the
 * ticket sample for the selected window. Always covers the whole team — the
 * reporting page's assignee filter narrows the ticket-content charts, not this
 * roster.
 */
export function useReportingTeam(
  people: Person[],
  createdTickets: TicketDto[],
  resolvedTickets: TicketDto[],
  from: Date,
  to: Date,
) {
  return useMemo((): TeamRow[] => {
    const byAssignee = new Map<string, Accumulator>();
    function entryFor(id: string): Accumulator {
      let e = byAssignee.get(id);
      if (!e) {
        e = {
          raisedCount: 0,
          resolvedCount: 0,
          totalResolutionMs: 0,
          firstResponseCount: 0,
          totalFirstResponseMs: 0,
          slaCompliant: 0,
          slaTotal: 0,
          dayBuckets: new Map(),
        };
        byAssignee.set(id, e);
      }
      return e;
    }

    for (const t of createdTickets) {
      if (!t.assigneeId) continue;
      entryFor(t.assigneeId).raisedCount += 1;
    }

    for (const t of resolvedTickets) {
      if (!t.assigneeId || !t.resolvedAt || !t.createdAt) continue;
      const e = entryFor(t.assigneeId);
      const resolvedAt = new Date(t.resolvedAt);
      const createdAt = new Date(t.createdAt);
      const resolutionMs = resolvedAt.getTime() - createdAt.getTime();
      if (Number.isFinite(resolutionMs) && resolutionMs >= 0) {
        e.resolvedCount += 1;
        e.totalResolutionMs += resolutionMs;
        const day = t.resolvedAt.slice(0, 10);
        e.dayBuckets.set(day, (e.dayBuckets.get(day) ?? 0) + 1);

        const due = slaDueDate(t.createdAt, backendPriority(t.priority));
        e.slaTotal += 1;
        if (resolvedAt <= due) e.slaCompliant += 1;
      }
      if (t.firstResponseAt) {
        const frMs = new Date(t.firstResponseAt).getTime() - createdAt.getTime();
        if (Number.isFinite(frMs) && frMs >= 0) {
          e.firstResponseCount += 1;
          e.totalFirstResponseMs += frMs;
        }
      }
    }

    const dayKeys: string[] = [];
    const cursor = startOfUtcDay(from);
    const last = startOfUtcDay(to);
    while (cursor <= last) {
      dayKeys.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return people
      .map((p): TeamRow => {
        const e = byAssignee.get(p.userId);
        return {
          id: p.userId,
          name: personName(p),
          availabilityStatus: p.availabilityStatus,
          openTicketCount: p.openTicketCount,
          raisedInRange: e?.raisedCount ?? 0,
          resolvedInRange: e?.resolvedCount ?? 0,
          avgResolutionMinutes:
            e && e.resolvedCount > 0 ? e.totalResolutionMs / e.resolvedCount / 60_000 : null,
          avgFirstResponseMinutes:
            e && e.firstResponseCount > 0
              ? e.totalFirstResponseMs / e.firstResponseCount / 60_000
              : null,
          slaCompliancePercent: e && e.slaTotal > 0 ? (e.slaCompliant / e.slaTotal) * 100 : null,
          sparkline: dayKeys.map((k) => e?.dayBuckets.get(k) ?? 0),
        };
      })
      .sort((a, b) => b.openTicketCount - a.openTicketCount);
  }, [people, createdTickets, resolvedTickets, from, to]);
}

export interface TeamAverages {
  avgFirstResponseMinutes: number | null;
  avgResolutionMinutes: number | null;
  avgSlaCompliancePercent: number | null;
  avgResolutionRatePercent: number | null;
}

function average(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

/** Simple team-wide averages of each member's own metric (unweighted mean across members with data). */
export function computeTeamAverages(rows: TeamRow[]): TeamAverages {
  const resolutionRates = rows
    .filter((r) => r.raisedInRange > 0)
    .map((r) => (r.resolvedInRange / r.raisedInRange) * 100);
  return {
    avgFirstResponseMinutes: average(
      rows.map((r) => r.avgFirstResponseMinutes).filter((v): v is number => v != null),
    ),
    avgResolutionMinutes: average(
      rows.map((r) => r.avgResolutionMinutes).filter((v): v is number => v != null),
    ),
    avgSlaCompliancePercent: average(
      rows.map((r) => r.slaCompliancePercent).filter((v): v is number => v != null),
    ),
    avgResolutionRatePercent: average(resolutionRates),
  };
}
