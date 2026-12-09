import { useQuery } from "@tanstack/react-query";

import { getAgentsOnDuty } from "../../../lib/api/people.functions";

/** "Agents on duty" headline (HR availability stats). */
export function useAgentsOnDuty() {
  return useQuery({
    queryKey: ["agents-on-duty"],
    queryFn: () => getAgentsOnDuty(),
    staleTime: 60_000,
  });
}
