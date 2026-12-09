import { useQuery } from "@tanstack/react-query";

import { getTicketsOverviewRange } from "../../../lib/api/tickets.functions";

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Sunday 00:00 UTC of the current calendar week (Sun–Sat), through today (UTC day boundaries). */
function currentWeekRange() {
  const now = new Date();
  const dow = now.getUTCDay(); // 0 = Sunday, 1 = Monday, ... 6 = Saturday
  const sunday = new Date(now);
  sunday.setUTCDate(now.getUTCDate() - dow);
  return { from: isoDate(sunday), to: isoDate(now) };
}

/**
 * Tickets resolved so far this calendar week (Sunday through today, resetting
 * every Saturday night), compared against the same span of days the week
 * before — not a rolling 7-day window.
 */
export function useResolvedThisWeek() {
  const { from, to } = currentWeekRange();
  return useQuery({
    queryKey: ["tickets", "overview", "resolved-this-week", from, to],
    queryFn: () => getTicketsOverviewRange({ data: { from, to } }),
    staleTime: 60_000,
  });
}
