import { useQuery } from "@tanstack/react-query";

import { getTicketHistory } from "../../../lib/api/tickets.functions";
import { backendHistoryToActivity } from "../mappers";

/** A ticket's activity log (oldest first). Backend: GET /api/v1/ticket-history/by-ticket/{id}. */
export function useTicketHistory(ticketId: string) {
  return useQuery({
    queryKey: ["tickets", "history", ticketId],
    queryFn: () => getTicketHistory({ data: { ticketId } }),
    enabled: !!ticketId,
    select: (rows) => rows.map(backendHistoryToActivity),
    staleTime: 30_000,
  });
}
