import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { listTickets } from "../../../lib/api/tickets.functions";
import { backendTicketToTicket } from "../mappers";

export function useTicketList(
  params: { search?: string; page?: number; size?: number; enabled?: boolean } = {},
) {
  const { enabled = true, ...query } = params;
  return useQuery({
    queryKey: ["tickets", "list", query],
    queryFn: () =>
      listTickets({
        data: {
          search: query.search || undefined,
          page: query.page ?? 0,
          size: query.size ?? 100,
        },
      }),
    select: (page) => ({
      ...page,
      content: page.content.map(backendTicketToTicket),
    }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled,
  });
}
