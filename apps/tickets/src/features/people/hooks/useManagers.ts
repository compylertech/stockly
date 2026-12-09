import { useQuery } from "@tanstack/react-query";

import { listManagers } from "../../../lib/api/people.functions";

/** Users for the manager picker. Pass `enabled: false` to defer. */
export function useManagers(enabled = true) {
  return useQuery({
    queryKey: ["managers"],
    queryFn: () => listManagers(),
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}
