import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { useTicketsOverview } from "../hooks/useTicketsOverview";
import { useAgentsOnDuty } from "../hooks/useAgentsOnDuty";
import { useResolvedThisWeek } from "../hooks/useResolvedThisWeek";

const fmtPct = (p: number | null) => (p == null ? "" : `${p >= 0 ? "+" : ""}${p.toFixed(1)}%`);
const fmtNum = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString());

export function StatCards() {
  const { data: o } = useTicketsOverview();
  const { data: agents } = useAgentsOnDuty();
  const { data: resolvedWeek } = useResolvedThisWeek();
  const avg = o?.averageFirstResponseMinutes;

  const stats = [
    {
      label: "Open tickets",
      value: fmtNum(o?.openTickets.value),
      delta: fmtPct(o?.openTickets.percentChange ?? null),
      up: (o?.openTickets.percentChange ?? 0) >= 0,
      sub: "vs previous 7 days",
    },
    {
      label: "Engineers on duty",
      value: fmtNum(agents?.onDuty),
      delta: agents ? `${agents.delta >= 0 ? "+" : ""}${agents.delta}` : "",
      up: (agents?.delta ?? 0) >= 0,
      sub: agents ? `of ${agents.totalEmployees} total` : "of — total",
    },
    {
      label: "Resolved this week",
      value: fmtNum(resolvedWeek?.resolvedTickets.value),
      delta: fmtPct(resolvedWeek?.resolvedTickets.percentChange ?? null),
      up: (resolvedWeek?.resolvedTickets.percentChange ?? 0) >= 0,
      sub: "vs same days last week",
    },
    {
      label: "Avg. first response",
      value: avg?.value == null ? "—" : `${avg.value}m`,
      delta: avg?.delta == null ? "" : `${avg.delta}m`,
      // faster response (negative delta) is an improvement → green
      up: (avg?.delta ?? 0) <= 0,
      sub: "rolling 7-day",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="card-elevated-sm p-5 transition-colors hover:border-[#CBD5E1]">
          <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">{s.label}</div>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="font-display text-4xl leading-none text-foreground">{s.value}</span>
            {s.delta && (
              <span className="inline-flex items-center gap-0.5 text-xs font-semibold" style={{ color: s.up ? "#067647" : "#D92D20" }}>
                {s.up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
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
