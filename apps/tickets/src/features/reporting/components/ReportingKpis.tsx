import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export const fmtPct = (p: number | null | undefined) =>
  p == null ? undefined : `${p >= 0 ? "+" : ""}${p.toFixed(1)}%`;
export const fmtNum = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString());

export interface Stat {
  label: string;
  value: string;
  sub: string;
  delta?: string;
  up?: boolean;
}

/** Pure KPI-tile row — the caller decides which numbers go in each tile (backend
 * aggregate with a delta when unfiltered, or a scoped count with no delta when a
 * team-member filter is active and no comparison window is available for it). */
export function ReportingKpis({ stats, isLoading }: { stats: Stat[]; isLoading: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map((s) => (
        <div
          key={s.label}
          className="card-elevated-sm p-5 transition-colors hover:border-[#CBD5E1]"
        >
          <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {s.label}
          </div>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="font-display text-4xl leading-none text-foreground">
              {isLoading ? "—" : s.value}
            </span>
            {s.delta && (
              <span
                className="inline-flex items-center gap-0.5 text-xs font-semibold"
                style={{ color: s.up ? "#067647" : "#D92D20" }}
              >
                {s.up ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" />
                )}
                {s.delta}
              </span>
            )}
          </div>
          <div className="mt-2 text-xs text-muted-foreground">{s.sub}</div>
        </div>
      ))}
    </div>
  );
}
