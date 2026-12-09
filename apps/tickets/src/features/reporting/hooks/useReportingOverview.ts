import { useQuery } from "@tanstack/react-query";
import { getTicketsOverviewRange } from "../../../lib/api/tickets.functions";
import { dateOnly } from "../lib/dates";

/** Backend-aggregated headline metrics (open/resolved/avg first response) for [from, to]. */
export function useReportingOverview(from: Date, to: Date) {
  const fromKey = dateOnly(from);
  const toKey = dateOnly(to);
  return useQuery({
    queryKey: ["reporting", "overview", fromKey, toKey],
    queryFn: () => getTicketsOverviewRange({ data: { from: fromKey, to: toKey } }),
    staleTime: 60_000,
  });
}
