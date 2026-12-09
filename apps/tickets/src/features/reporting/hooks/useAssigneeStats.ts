import { useQuery } from "@tanstack/react-query";
import { getAssigneeStats } from "../../../lib/api/people.functions";
import { dateOnly } from "../lib/dates";

/** Backend-aggregated per-person stats (active/resolved counts, avg resolve time) for [from, to]. */
export function useAssigneeStats(assigneeId: string | undefined, from: Date, to: Date) {
  const fromKey = dateOnly(from);
  const toKey = dateOnly(to);
  return useQuery({
    queryKey: ["reporting", "assignee-stats", assigneeId, fromKey, toKey],
    queryFn: () =>
      getAssigneeStats({ data: { assigneeId: assigneeId!, from: fromKey, to: toKey } }),
    enabled: Boolean(assigneeId),
    staleTime: 60_000,
  });
}
