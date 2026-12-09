import { useQuery } from "@tanstack/react-query";

import { listTickets } from "../../../lib/api/tickets.functions";
import { backendTicketToTicket } from "../mappers";

/** Tickets currently in progress. Backend: POST /api/v1/tickets/search {statuses:["IN_PROGRESS"]}. */
export function useInFlightTickets(size = 5) {
  return useQuery({
    queryKey: ["tickets", "in-flight", size],
    queryFn: () =>
      listTickets({
        data: { page: 0, size, sort: "updatedAt,desc", statuses: ["IN_PROGRESS"] },
      }),
    select: (page) => page.content.map(backendTicketToTicket),
    staleTime: 30_000,
  });
}
