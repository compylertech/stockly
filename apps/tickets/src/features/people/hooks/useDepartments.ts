import { useQuery } from "@tanstack/react-query";

import { listDepartments } from "../../../lib/api/people.functions";

/** Departments for the onboarding picker. Pass `enabled: false` to defer. */
export function useDepartments(enabled = true) {
  return useQuery({
    queryKey: ["departments"],
    queryFn: () => listDepartments(),
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}
