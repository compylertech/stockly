import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { listTickets, type TicketDto } from "../../../lib/api/tickets.functions";
import { backendPriority, backendChannel, backendTicketStatus } from "../../tickets/mappers";
import { STATUS_TONE, statusLabel } from "../../tickets/status-machine";
import type { Priority, Channel, TicketStatus } from "../../tickets/types";
import { endOfUtcDayExclusive, startOfUtcDay } from "../lib/dates";

// The backend's ticket search takes real createdAfter/createdBefore/resolvedAfter/
// resolvedBefore/assigneeId filters, so both windows below are filtered server-side —
// only the *page* of matching tickets (up to 100) is capped client-side. Comparing
// `raised`/`resolvedCount` (the backend's true total) against `ticketsCreated.length`
// tells the caller whether the fetched page is the complete window.
const SAMPLE_SIZE = 100;

export interface StatusSlice {
  status: TicketStatus;
  label: string;
  count: number;
  color: string;
}
export interface PrioritySlice {
  priority: Priority;
  count: number;
  color: string;
}
export interface CategorySlice {
  label: string;
  count: number;
  color: string;
}
export interface ChannelSlice {
  label: Channel;
  count: number;
  color: string;
}
export interface TrendPoint {
  date: string;
  label: string;
  created: number;
  resolved: number;
}

const STATUS_ORDER: TicketStatus[] = [
  "Open",
  "In Progress",
  "On Hold",
  "Pending Part Replacement",
  "Resolved",
  "Closed",
];
const PRIORITY_ORDER: Priority[] = ["Low", "Medium", "High"];
const ALL_CHANNELS: Channel[] = ["Web", "Email", "Phone", "Chat"];

// One-hue (red) ordinal ramp for severity — anchored to the app's existing
// High-priority red so "High" here matches every High pill elsewhere.
const PRIORITY_COLOR: Record<Priority, string> = {
  Low: "#F7BDB2",
  Medium: "#E8785F",
  High: "#D92D20",
};

// One-hue (blue) sequential ramp, light→dark, steps 250–700 from the reference
// palette. Category/channel bars are a pure magnitude comparison with identity
// already carried by the axis label, so "more is darker" is the correct default
// — not a fresh categorical hue per bar. Never lighter than step 250 (2:1 floor).
const BLUE_RAMP = [
  "#86b6ef",
  "#6da7ec",
  "#5598e7",
  "#3987e5",
  "#2a78d6",
  "#256abf",
  "#1c5cab",
  "#184f95",
  "#104281",
  "#0d366b",
];
const OTHER_COLOR = "#898781";

/** rank 0 (highest count) → darkest step; last rank → lightest step. */
function sequentialColor(rank: number, total: number): string {
  if (total <= 1) return BLUE_RAMP[BLUE_RAMP.length - 1];
  const t = rank / (total - 1);
  const idx = Math.round((1 - t) * (BLUE_RAMP.length - 1));
  return BLUE_RAMP[idx];
}

function dateKey(iso: string) {
  return iso.slice(0, 10); // YYYY-MM-DD, UTC
}

export function aggregateByStatus(tickets: TicketDto[]): StatusSlice[] {
  const counts = new Map<TicketStatus, number>();
  for (const t of tickets) {
    const s = backendTicketStatus(t.status);
    counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  return STATUS_ORDER.map((s) => ({
    status: s,
    label: statusLabel(s),
    count: counts.get(s) ?? 0,
    color: STATUS_TONE[s].dot,
  }));
}

export function aggregateByPriority(tickets: TicketDto[]): PrioritySlice[] {
  const counts = new Map<Priority, number>();
  for (const t of tickets) {
    const p = backendPriority(t.priority);
    counts.set(p, (counts.get(p) ?? 0) + 1);
  }
  return PRIORITY_ORDER.map((p) => ({
    priority: p,
    count: counts.get(p) ?? 0,
    color: PRIORITY_COLOR[p],
  }));
}

export function aggregateByChannel(tickets: TicketDto[]): ChannelSlice[] {
  const counts = new Map<Channel, number>();
  for (const t of tickets) {
    const c = backendChannel(t.channel);
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const sorted = ALL_CHANNELS.map((c) => [c, counts.get(c) ?? 0] as const).sort(
    (a, b) => b[1] - a[1],
  );
  return sorted.map(([label, count], i) => ({
    label,
    count,
    color: sequentialColor(i, sorted.length),
  }));
}

export function aggregateByCategory(tickets: TicketDto[]): CategorySlice[] {
  const counts = new Map<string, number>();
  for (const t of tickets) {
    const c = t.categoryName?.trim() || "Uncategorized";
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 6);
  const otherCount = sorted.slice(6).reduce((sum, [, n]) => sum + n, 0);
  return [
    ...top.map(([label, count], i) => ({ label, count, color: sequentialColor(i, top.length) })),
    ...(otherCount > 0 ? [{ label: "Other", count: otherCount, color: OTHER_COLOR }] : []),
  ];
}

export function buildDailyTrend(
  created: TicketDto[],
  resolved: TicketDto[],
  from: Date,
  to: Date,
): TrendPoint[] {
  const createdByDay = new Map<string, number>();
  for (const t of created) {
    if (t.createdAt) {
      const k = dateKey(t.createdAt);
      createdByDay.set(k, (createdByDay.get(k) ?? 0) + 1);
    }
  }
  const resolvedByDay = new Map<string, number>();
  for (const t of resolved) {
    if (t.resolvedAt) {
      const k = dateKey(t.resolvedAt);
      resolvedByDay.set(k, (resolvedByDay.get(k) ?? 0) + 1);
    }
  }
  const points: TrendPoint[] = [];
  const cursor = startOfUtcDay(from);
  const last = startOfUtcDay(to);
  while (cursor <= last) {
    const k = dateKey(cursor.toISOString());
    points.push({
      date: k,
      label: cursor.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      created: createdByDay.get(k) ?? 0,
      resolved: resolvedByDay.get(k) ?? 0,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return points;
}

function useTicketWindow(field: "created" | "resolved", from: Date, to: Date, assigneeId?: string) {
  const fromIso = startOfUtcDay(from).toISOString();
  const toIso = endOfUtcDayExclusive(to).toISOString();
  return useQuery({
    queryKey: ["reporting", "tickets", field, fromIso, toIso, assigneeId ?? "all"],
    queryFn: () =>
      listTickets({
        data: {
          page: 0,
          size: SAMPLE_SIZE,
          sort: field === "created" ? "createdAt,desc" : "resolvedAt,desc",
          assigneeId,
          ...(field === "created"
            ? { createdAfter: fromIso, createdBefore: toIso }
            : { resolvedAfter: fromIso, resolvedBefore: toIso }),
        },
      }),
    staleTime: 60_000,
  });
}

/**
 * Tickets created and resolved within [from, to] (inclusive), optionally scoped to
 * one assignee — both filtered server-side by the backend's ticket search.
 */
export function useReportingTickets(from: Date, to: Date, assigneeId?: string) {
  const createdQuery = useTicketWindow("created", from, to, assigneeId);
  const resolvedQuery = useTicketWindow("resolved", from, to, assigneeId);

  return useMemo(() => {
    const created = createdQuery.data?.content ?? [];
    const resolved = resolvedQuery.data?.content ?? [];

    return {
      isLoading: createdQuery.isLoading || resolvedQuery.isLoading,
      isError: createdQuery.isError || resolvedQuery.isError,
      raised: createdQuery.data?.totalElements ?? created.length,
      resolvedCount: resolvedQuery.data?.totalElements ?? resolved.length,
      // Whether the fetched page fully covers the window, or was capped at SAMPLE_SIZE.
      createdSampleTotal: createdQuery.data?.totalElements ?? created.length,
      resolvedSampleTotal: resolvedQuery.data?.totalElements ?? resolved.length,
      ticketsCreated: created,
      ticketsResolved: resolved,
      byStatus: aggregateByStatus(created),
      byPriority: aggregateByPriority(created),
      byCategory: aggregateByCategory(created),
      byChannel: aggregateByChannel(created),
      dailyTrend: buildDailyTrend(created, resolved, from, to),
    };
  }, [
    createdQuery.data,
    createdQuery.isLoading,
    createdQuery.isError,
    resolvedQuery.data,
    resolvedQuery.isLoading,
    resolvedQuery.isError,
    from,
    to,
  ]);
}
