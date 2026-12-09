import { useQuery } from "@tanstack/react-query";
import { listOrganizationGroups, getOrganizationGroup } from "../../../lib/api/clients.functions";

export function useOrganizationGroups() {
  return useQuery({
    queryKey: ["clients", "groups", "list"],
    queryFn: () => listOrganizationGroups(),
    staleTime: 30_000,
  });
}

export function useOrganizationGroup(id: string | undefined) {
  return useQuery({
    queryKey: ["clients", "groups", "detail", id],
    queryFn: () => getOrganizationGroup({ data: { id: id! } }),
    enabled: Boolean(id),
    staleTime: 30_000,
  });
}
