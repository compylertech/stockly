import type { TicketDto } from "../../../lib/api/tickets.functions";

const BAR_COLOR = "#2a78d6";
const BUCKETS = [
  { label: "Under 24h", minHours: 0, maxHours: 24 },
  { label: "1–3 days", minHours: 24, maxHours: 72 },
  { label: "4–7 days", minHours: 72, maxHours: 168 },
  { label: "Over 7 days", minHours: 168, maxHours: Infinity },
];

export function BacklogByAge({ tickets }: { tickets: TicketDto[] }) {
  const now = Date.now();
  const counts = BUCKETS.map((b) => ({
    ...b,
    count: tickets.filter((t) => {
      if (!t.createdAt) return false;
      const ageHours = (now - new Date(t.createdAt).getTime()) / 3_600_000;
      return ageHours >= b.minHours && ageHours < b.maxHours;
    }).length,
  }));
  const max = Math.max(1, ...counts.map((c) => c.count));

  if (tickets.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No open tickets in the backlog.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {counts.map((b) => (
        <li key={b.label} className="flex items-center gap-3">
          <span className="w-24 shrink-0 text-sm text-foreground">{b.label}</span>
          <div className="h-2 max-w-55 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{ width: `${(b.count / max) * 100}%`, backgroundColor: BAR_COLOR }}
            />
          </div>
          <span className="w-6 shrink-0 text-right font-mono text-sm font-semibold tabular-nums text-foreground">
            {b.count}
          </span>
        </li>
      ))}
    </ul>
  );
}
