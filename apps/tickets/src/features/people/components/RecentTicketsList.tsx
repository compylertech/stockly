import { Link } from "../../../compat/router";
import { TicketStatusPill } from "../../tickets";
import type { TicketStatus } from "../../tickets";

export interface RecentTicket {
  id: string;
  subject: string;
  status?: TicketStatus;
}

export function RecentTicketsList({ tickets }: { tickets: RecentTicket[] }) {
  if (tickets.length === 0) {
    return (
      <div className="mt-4 rounded-md border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        No tickets assigned.
      </div>
    );
  }
  return (
    <ul className="mt-3 divide-y divide-border">
      {tickets.slice(0, 6).map((t) => (
        <li key={t.id}>
          <Link
            to="/app/ticket-management/$id"
            params={{ id: t.id }}
            className="grid grid-cols-[auto_1fr_auto] items-center gap-4 py-3 text-sm transition-colors hover:bg-[#F9FAFB] px-2 -mx-2 rounded-md"
          >
            <span className="font-mono text-xs text-muted-foreground">{t.id}</span>
            <span className="truncate text-foreground">{t.subject}</span>
            {t.status ? <TicketStatusPill status={t.status} /> : <span className="text-xs text-muted-foreground">—</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
