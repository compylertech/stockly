import { useQuery } from "@tanstack/react-query";

import { getUser } from "../../../lib/api/people.functions";

/** Real identity for one user (detail page). `retry: false` so a 404 (e.g. a mock
 * id) fails fast and the caller can fall back to mock data. */
export function useUserDetail(id: string) {
  return useQuery({
    queryKey: ["user", id],
    queryFn: () => getUser({ data: { id } }),
    retry: false,
    staleTime: 60_000,
  });
}
