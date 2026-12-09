import { Inbox, Activity, PauseCircle, Wrench, CheckCircle2, XCircle, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { useTicketsOverview } from "../hooks/useTicketsOverview";

// Display rows keyed by backend status code (matched against statusPulse).
const ROWS: { icon: typeof Inbox; label: string; code: string }[] = [
  { icon: Inbox, label: "Open", code: "OPEN" },
  { icon: Activity, label: "In Progress", code: "IN_PROGRESS" },
  { icon: PauseCircle, label: "On Hold", code: "ON_HOLD" },
  { icon: Wrench, label: "Pending Part Replacement", code: "PENDING_PART_REPLACEMENT" },
  { icon: CheckCircle2, label: "Resolved", code: "RESOLVED" },
  { icon: XCircle, label: "Closed", code: "CLOSED" },
];

export function TodaysPulse() {
  const { data } = useTicketsOverview();
  const byStatus = new Map((data?.statusPulse ?? []).map((s) => [s.status.toUpperCase(), s]));

  return (
    <section className="card-elevated p-6">
      <header className="flex items-end justify-between border-b border-border pb-4">
        <div>
          <h2 className="font-display text-2xl leading-none text-foreground">Queue pulse</h2>
          <p className="mt-1.5 text-xs text-muted-foreground">Breakdown by status</p>
        </div>
      </header>
      <ul className="divide-y divide-border">
        {ROWS.map((r) => {
          const Icon = r.icon;
          const entry = byStatus.get(r.code);
          const value = entry?.count ?? 0;
          const pct = entry?.percentChange;
          const up = (pct ?? 0) >= 0;
          return (
            <li key={r.code} className="flex items-center gap-4 py-3.5 text-sm">
              <Icon className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              <span className="flex-1 text-foreground">{r.label}</span>
              <span className="font-display text-lg leading-none text-foreground tabular-nums">{value}</span>
              <span className="flex w-14 items-center justify-end gap-0.5 text-xs font-semibold" style={{ color: pct == null ? "#98A2B3" : up ? "#067647" : "#D92D20" }}>
                {pct == null ? (
                  "—"
                ) : (
                  <>
                    {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {Math.abs(pct).toFixed(1)}%
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
