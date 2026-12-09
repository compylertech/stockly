export interface GridMetric {
  label: string;
  value: string;
  valueClass?: string;
  sub?: string;
}

export function MetricGrid({ metrics }: { metrics: GridMetric[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-5">
      {metrics.map((m) => (
        <div key={m.label}>
          <div className="text-xs text-muted-foreground">{m.label}</div>
          <div className={`mt-1 font-display text-2xl text-foreground ${m.valueClass ?? ""}`}>
            {m.value}
          </div>
          {m.sub && <div className="mt-0.5 text-[11px] text-muted-foreground">{m.sub}</div>}
        </div>
      ))}
    </div>
  );
}
