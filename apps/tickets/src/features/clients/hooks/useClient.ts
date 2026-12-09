import { useQuery } from "@tanstack/react-query";
import { getOrganization } from "../../../lib/api/clients.functions";

export function useClient(id: string | undefined) {
  return useQuery({
    queryKey: ["clients", "detail", id],
    queryFn: () => getOrganization({ data: { id: id! } }),
    enabled: Boolean(id),
    staleTime: 30_000,
  });
}
