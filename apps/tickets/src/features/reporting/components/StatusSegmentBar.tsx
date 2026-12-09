import type { StatusSlice } from "../hooks/useReportingTickets";

export function StatusSegmentBar({ data }: { data: StatusSlice[] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);

  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
        {total === 0
          ? null
          : data
              .filter((d) => d.count > 0)
              .map((d) => (
                <div
                  key={d.status}
                  style={{ width: `${(d.count / total) * 100}%`, backgroundColor: d.color }}
                />
              ))}
      </div>
      <ul className="mt-4 space-y-2.5">
        {data.map((d) => (
          <li key={d.status} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-foreground">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: d.color }}
              />
              {d.label}
            </span>
            <span className="font-mono tabular-nums text-foreground">{d.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
