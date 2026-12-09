import { Link } from "../../../compat/router";
import type { TicketDto } from "../../../lib/api/tickets.functions";
import type { FlaggedTicket } from "../hooks/useOpenSnapshot";

interface Row {
  ticket: TicketDto;
  chipLabel: string;
  chipClass: string;
}

function fmtDuration(hours: number): string {
  const abs = Math.abs(hours);
  if (abs < 1) return `${Math.round(abs * 60)}m`;
  if (abs < 48) return `${Math.round(abs)}h`;
  return `${(abs / 24).toFixed(1)}d`;
}

export function NeedsAttentionList({
  overdue,
  atRisk,
  unassignedSample,
  limit = 6,
}: {
  overdue: FlaggedTicket[];
  atRisk: FlaggedTicket[];
  unassignedSample: TicketDto[];
  limit?: number;
}) {
  const seen = new Set<string>();
  const rows: Row[] = [];

  for (const f of overdue) {
    if (seen.has(f.ticket.id)) continue;
    seen.add(f.ticket.id);
    rows.push({
      ticket: f.ticket,
      chipLabel: `Overdue ${fmtDuration(f.hoursPastDue)}`,
      chipClass: "bg-red-50 text-red-700",
    });
  }
  for (const f of atRisk) {
    if (seen.has(f.ticket.id)) continue;
    seen.add(f.ticket.id);
    rows.push({
      ticket: f.ticket,
      chipLabel: `SLA in ${fmtDuration(f.hoursPastDue)}`,
      chipClass: "bg-amber-50 text-amber-700",
    });
  }
  for (const t of unassignedSample) {
    if (seen.has(t.id) || rows.length >= limit) continue;
    seen.add(t.id);
    rows.push({ ticket: t, chipLabel: "Unassigned", chipClass: "bg-muted text-muted-foreground" });
  }

  const visible = rows.slice(0, limit);

  if (visible.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Nothing needs attention right now.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {visible.map((r) => (
        <li key={r.ticket.id}>
          <Link
            to="/app/ticket-management/$id"
            params={{ id: r.ticket.id }}
            className="grid grid-cols-[auto_1fr_auto] items-center gap-4 rounded-md px-2 py-3 -mx-2 text-sm transition-colors hover:bg-[#F9FAFB]"
          >
            <span className="font-mono text-xs text-primary">
              {r.ticket.ticketNumber ?? r.ticket.id}
            </span>
            <span className="truncate text-foreground">{r.ticket.title ?? "Untitled"}</span>
            <span
              className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${r.chipClass}`}
            >
              {r.chipLabel}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
