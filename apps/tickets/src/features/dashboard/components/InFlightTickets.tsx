import { Link } from "../../../compat/router";
import { avatarColor, initials } from "../../../lib/avatar-color";
import { fmtRelative, toSentenceCase } from "../../../lib/format";
import { useInFlightTickets, TicketStatusPill } from "../../tickets";

export function InFlightTickets() {
  const { data: tickets = [], isLoading } = useInFlightTickets(5);
  return (
    <section className="card-elevated p-6">
      <header className="flex items-end justify-between border-b border-border pb-4">
        <div>
          <h2 className="font-display text-2xl leading-none text-foreground">In-flight tickets</h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            What's actively being worked on right now
          </p>
        </div>
      </header>
      {isLoading ? (
        <p className="py-8 text-sm text-muted-foreground">Loading in-flight tickets…</p>
      ) : tickets.length === 0 ? (
        <p className="py-8 text-sm text-muted-foreground">No tickets in progress.</p>
      ) : (
        <ul className="divide-y divide-border">
          {tickets.map((t) => {
            const c = avatarColor(t.assignee);
            return (
              <li
                key={t.id}
                className="grid grid-cols-[auto_1.2fr_auto_auto] items-center gap-6 py-4 text-sm"
              >
                <Link
                  to="/app/ticket-management/$id"
                  params={{ id: t.id }}
                  className="font-mono text-xs text-muted-foreground hover:text-foreground"
                >
                  {t.ticketNumber}
                </Link>
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
                    style={{ backgroundColor: c.bg, color: c.fg }}
                  >
                    {initials(t.assignee)}
                  </div>
                  <div className="min-w-0">
                    <Link
                      to="/app/ticket-management/$id"
                      params={{ id: t.id }}
                      className="truncate block text-foreground hover:text-primary"
                    >
                      {toSentenceCase(t.subject)}
                    </Link>
                    <div className="truncate text-xs text-muted-foreground">{t.assignee}</div>
                  </div>
                </div>
                <TicketStatusPill status={t.status} />
                <span className="text-xs text-muted-foreground">{fmtRelative(t.openedAt)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
