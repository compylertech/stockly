/** Formats a duration given in minutes as e.g. "45m", "6.2h", "3.1d". */
export function fmtMinutes(min: number | null | undefined): string {
  if (min == null) return "—";
  if (min < 60) return `${Math.round(min)}m`;
  if (min < 60 * 48) return `${(min / 60).toFixed(1)}h`;
  return `${(min / 60 / 24).toFixed(1)}d`;
}

export function fmtPercent(p: number | null | undefined): string {
  return p == null ? "—" : `${Math.round(p)}%`;
}

/** Formats a duration given in minutes as "45m", "4h 18m", or "1d 2h". */
export function fmtDurationHM(min: number | null | undefined): string {
  if (min == null) return "—";
  const totalMinutes = Math.round(min);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  if (totalMinutes < 60 * 24) {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
}

/** Tailwind text-color class for an SLA-compliance-style percentage. */
export function slaColorClass(pct: number | null | undefined): string {
  if (pct == null) return "text-muted-foreground";
  return pct >= 90 ? "text-[#067647]" : pct >= 75 ? "text-[#B54708]" : "text-[#D92D20]";
}
