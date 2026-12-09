import { useQuery } from "@tanstack/react-query";

import { getTicketsOverview } from "../../../lib/api/tickets.functions";

/** Dashboard headline metrics + status pulse (current 7 days vs the prior 7). */
export function useTicketsOverview() {
  return useQuery({
    queryKey: ["tickets", "overview"],
    queryFn: () => getTicketsOverview(),
    staleTime: 60_000,
  });
}
