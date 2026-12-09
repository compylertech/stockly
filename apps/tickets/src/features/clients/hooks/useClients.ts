import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { listOrganizations } from "../../../lib/api/clients.functions";

export interface ClientsQuery {
  search: string;
  page: number;
  size: number;
  enabled?: boolean;
  /** Scope to one bank's branches. */
  organizationGroupId?: string;
  /** Scope to clients with no bank/group (the flat top-level list). */
  ungrouped?: boolean;
}

export function useClients(params: ClientsQuery) {
  return useQuery({
    queryKey: ["clients", "list", params],
    queryFn: () =>
      listOrganizations({
        data: {
          search: params.search || undefined,
          page: params.page,
          size: params.size,
          organizationGroupId: params.organizationGroupId,
          ungrouped: params.ungrouped,
        },
      }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled: params.enabled ?? true,
  });
}
