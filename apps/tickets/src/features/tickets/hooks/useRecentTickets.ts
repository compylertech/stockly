import { useQuery } from "@tanstack/react-query";

import { listTickets } from "../../../lib/api/tickets.functions";
import { backendTicketToTicket } from "../mappers";

// Open/active statuses for the dashboard's "Recent tickets" list.
const RECENT_STATUSES = ["NEW", "OPEN", "IN_PROGRESS", "PENDING", "ON_HOLD", "REOPENED"];

/** Most-recently-updated open tickets. Backend: POST /api/v1/tickets/search (sort updatedAt,desc). */
export function useRecentTickets(size = 7) {
  return useQuery({
    queryKey: ["tickets", "recent", size],
    queryFn: () =>
      listTickets({
        data: { page: 0, size, sort: "updatedAt,desc", statuses: RECENT_STATUSES },
      }),
    select: (page) => page.content.map(backendTicketToTicket),
    staleTime: 30_000,
  });
}
