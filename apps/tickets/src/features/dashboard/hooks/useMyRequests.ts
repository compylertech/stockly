import { useQuery } from "@tanstack/react-query";

import { listTickets } from "../../../lib/api/tickets.functions";

/**
 * The logged-in client's own tickets (raw DTOs), for the client portal dashboard.
 * The backend scopes CRM_CLIENT_USER callers to their own organization's tickets.
 */
export function useMyRequests() {
  return useQuery({
    queryKey: ["tickets", "mine"],
    queryFn: () => listTickets({ data: { page: 0, size: 100, sort: "updatedAt,desc" } }),
    select: (page) => page.content,
    staleTime: 30_000,
  });
}
