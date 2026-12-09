import { Link } from "../../../compat/router";
import { ArrowRight } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { cn } from "../../../lib/utils";
import { fmtRelative, toSentenceCase } from "../../../lib/format";
import { TicketPriorityPill, useRecentTickets } from "../../tickets";
import { useNotifications } from "../../notifications";

export function RecentCases() {
  const { data: tickets = [], isLoading } = useRecentTickets(7);
  const { unseenTicketIds } = useNotifications();
  return (
    <section className="card-elevated p-6">
      <header className="flex items-end justify-between border-b border-border pb-4">
        <div>
          <h2 className="font-display text-2xl leading-none text-foreground">Recent tickets</h2>
          <p className="mt-1.5 text-xs text-muted-foreground">Updated just now</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="gap-1 text-muted-foreground hover:bg-primary hover:text-primary-foreground"
        >
          <Link to="/app/ticket-management">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </header>
      {isLoading ? (
        <p className="py-8 text-sm text-muted-foreground">Loading recent tickets…</p>
      ) : tickets.length === 0 ? (
        <p className="py-8 text-sm text-muted-foreground">No recent tickets.</p>
      ) : (
        <ul className="divide-y divide-border">
          {tickets.map((t) => {
            const unseen = unseenTicketIds.has(t.id);
            return (
              <li
                key={t.id}
                className={cn(
                  "grid grid-cols-[auto_1fr_auto_auto] items-center gap-4 rounded-md py-4 text-sm transition-colors",
                  unseen && "bg-amber-50 px-3 ring-1 ring-inset ring-amber-200",
                )}
              >
                <Link
                  to="/app/ticket-management/$id"
                  params={{ id: t.id }}
                  className="flex items-center gap-2 font-mono text-xs text-muted-foreground hover:text-foreground"
                >
                  {unseen && (
                    <span
                      aria-label="Updated"
                      className="h-2 w-2 shrink-0 rounded-full bg-amber-500 animate-pulse"
                    />
                  )}
                  {t.ticketNumber}
                </Link>
                <div className="min-w-0">
                  <Link
                    to="/app/ticket-management/$id"
                    params={{ id: t.id }}
                    className="truncate block text-sm text-foreground hover:text-primary"
                  >
                    {toSentenceCase(t.subject)}
                  </Link>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">
                    {[t.category, t.requester.company, t.requester.name]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                <TicketPriorityPill priority={t.priority} />
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  {fmtRelative(t.openedAt)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
