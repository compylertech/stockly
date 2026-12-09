import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { listTickets, type TicketDto } from "../../../lib/api/tickets.functions";
import { backendPriority } from "../../tickets/mappers";
import { SLA_AT_RISK_WINDOW_HOURS, hoursBetween, slaDueDate } from "../lib/sla";

const NON_TERMINAL_STATUSES = [
  "NEW",
  "OPEN",
  "IN_PROGRESS",
  "PENDING",
  "ON_HOLD",
  "WAITING_FOR_CUSTOMER",
  "WAITING_FOR_THIRD_PARTY",
  "REOPENED",
];
const SAMPLE_SIZE = 100;

export interface FlaggedTicket {
  ticket: TicketDto;
  dueAt: Date;
  hoursPastDue: number; // negative = not yet due
}

/** Snapshot of currently-open tickets, plus an SLA read derived from the implicit
 * priority-based policy in `lib/sla.ts` (see that file for why it exists). */
export function useOpenSnapshot(assigneeId?: string) {
  const openQuery = useQuery({
    queryKey: ["reporting", "open-snapshot", assigneeId ?? "all"],
    queryFn: () =>
      listTickets({
        data: {
          page: 0,
          size: SAMPLE_SIZE,
          sort: "createdAt,asc",
          statuses: NON_TERMINAL_STATUSES,
          assigneeId,
        },
      }),
    staleTime: 60_000,
  });
  // A dedicated count-only query so "Unassigned" stays accurate even past the
  // open-snapshot's 100-ticket sample cap. Meaningless once scoped to one
  // assignee (a ticket can't be both theirs and unassigned), so it's skipped then.
  const unassignedQuery = useQuery({
    queryKey: ["reporting", "unassigned-count"],
    queryFn: () =>
      listTickets({
        data: {
          page: 0,
          size: 1,
          sort: "createdAt,asc",
          statuses: NON_TERMINAL_STATUSES,
          unassigned: true,
        },
      }),
    enabled: !assigneeId,
    staleTime: 60_000,
  });

  return useMemo(() => {
    const open = openQuery.data?.content ?? [];
    const now = new Date();

    const overdue: FlaggedTicket[] = [];
    const atRisk: FlaggedTicket[] = [];
    for (const t of open) {
      if (!t.createdAt) continue;
      const dueAt = slaDueDate(t.createdAt, backendPriority(t.priority));
      const hoursPastDue = hoursBetween(dueAt, now);
      if (hoursPastDue > 0) overdue.push({ ticket: t, dueAt, hoursPastDue });
      else if (hoursPastDue > -SLA_AT_RISK_WINDOW_HOURS)
        atRisk.push({ ticket: t, dueAt, hoursPastDue });
    }
    overdue.sort((a, b) => b.hoursPastDue - a.hoursPastDue);
    atRisk.sort((a, b) => b.hoursPastDue - a.hoursPastDue);
    const unassignedSample = assigneeId ? [] : open.filter((t) => !t.assigneeId);

    return {
      isLoading: openQuery.isLoading || (!assigneeId && unassignedQuery.isLoading),
      open,
      openSampleTotal: openQuery.data?.totalElements ?? open.length,
      unassignedCount: assigneeId ? 0 : (unassignedQuery.data?.totalElements ?? 0),
      unassignedSample,
      overdue,
      atRisk,
    };
  }, [
    openQuery.data,
    openQuery.isLoading,
    unassignedQuery.data,
    unassignedQuery.isLoading,
    assigneeId,
  ]);
}
