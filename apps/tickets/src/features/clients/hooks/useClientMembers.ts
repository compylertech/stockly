import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { listOrganizationMembers } from "../../../lib/api/clients.functions";

export function useClientMembers(params: {
  organizationId: string | undefined;
  page: number;
  size: number;
}) {
  return useQuery({
    queryKey: ["clients", "members", params],
    queryFn: () =>
      listOrganizationMembers({
        data: {
          organizationId: params.organizationId!,
          page: params.page,
          size: params.size,
        },
      }),
    placeholderData: keepPreviousData,
    enabled: Boolean(params.organizationId),
    staleTime: 30_000,
  });
}
