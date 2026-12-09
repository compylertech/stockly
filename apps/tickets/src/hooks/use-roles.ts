import { useQuery } from "@tanstack/react-query";

import { listRoles, type Role } from "../lib/api/roles.functions";

/**
 * Active roles for the current tenant (cached). Pass `enabled: false` to defer
 * the fetch until a role picker is actually shown.
 */
export function useRoles(enabled = true) {
  return useQuery({
    queryKey: ["roles", "active"],
    queryFn: () => listRoles(),
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export type { Role };
