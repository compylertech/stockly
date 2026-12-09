const PERSON_COLOR = "#2a78d6";
const TEAM_COLOR = "#98A2B3";

export interface ComparisonRow {
  label: string;
  betterLabel: "Lower is better" | "Higher is better";
  personValue: number;
  teamValue: number;
  personLabel: string;
  teamLabel: string;
}

export function ComparisonBar({ name, rows }: { name: string; rows: ComparisonRow[] }) {
  return (
    <div>
      <div className="mb-4 flex items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: PERSON_COLOR }} />{" "}
          {name}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: TEAM_COLOR }} /> Team
          average
        </span>
      </div>
      <div className="space-y-4">
        {rows.map((r) => {
          const max = Math.max(r.personValue, r.teamValue, 1);
          return (
            <div key={r.label}>
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-foreground">{r.label}</span>
                <span className="text-[11px] text-muted-foreground">{r.betterLabel}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(r.personValue / max) * 100}%`,
                      backgroundColor: PERSON_COLOR,
                    }}
                  />
                </div>
                <span
                  className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums"
                  style={{ color: PERSON_COLOR }}
                >
                  {r.personLabel}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(r.teamValue / max) * 100}%`, backgroundColor: TEAM_COLOR }}
                  />
                </div>
                <span className="w-16 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                  {r.teamLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
