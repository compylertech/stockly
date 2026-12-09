import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { searchTicketHistoryByField } from "../../../lib/api/tickets.functions";
import { endOfUtcDayExclusive, startOfUtcDay } from "../lib/dates";

const CLOSED_LIKE = new Set(["resolved", "closed"]);
const REOPENED_LIKE = new Set(["in progress", "open", "new", "reopened"]);

/** Counts status transitions from Resolved/Closed back into an active state, in [from, to]. */
export function useReopenedCount(from: Date, to: Date) {
  const fromIso = startOfUtcDay(from).toISOString();
  const toIso = endOfUtcDayExclusive(to).toISOString();
  const query = useQuery({
    queryKey: ["reporting", "reopened", fromIso, toIso],
    queryFn: () =>
      searchTicketHistoryByField({
        data: { fieldName: "status", changedAfter: fromIso, changedBefore: toIso },
      }),
    staleTime: 60_000,
  });

  return useMemo(() => {
    const reopenRows = (query.data ?? []).filter(
      (h) =>
        CLOSED_LIKE.has((h.oldValue ?? "").toLowerCase()) &&
        REOPENED_LIKE.has((h.newValue ?? "").toLowerCase()),
    );
    return { count: reopenRows.length, rows: reopenRows, isLoading: query.isLoading };
  }, [query.data, query.isLoading]);
}

/** How many of the given ticket ids appear among a set of reopen-transition rows. */
export function countReopensForTickets(
  reopenRows: { ticketId: string | null }[],
  ticketIds: Set<string>,
): number {
  const seen = new Set<string>();
  for (const r of reopenRows) {
    if (r.ticketId && ticketIds.has(r.ticketId)) seen.add(r.ticketId);
  }
  return seen.size;
}
