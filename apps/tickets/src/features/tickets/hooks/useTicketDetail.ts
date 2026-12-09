import { useQuery } from "@tanstack/react-query";

import { getTicketDetails } from "../../../lib/api/tickets.functions";
import { backendTicketToTicket } from "../mappers";

export function useTicketDetail(id: string) {
  return useQuery({
    queryKey: ["tickets", "detail", id],
    queryFn: () => getTicketDetails({ data: { id } }),
    select: backendTicketToTicket,
    retry: false,
    staleTime: 30_000,
  });
}
