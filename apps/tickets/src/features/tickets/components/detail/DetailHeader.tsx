import { Link } from "../../../../compat/router";
import { ChevronLeft, CheckCircle2, UserCog, RotateCcw } from "lucide-react";
import { Button } from "../../../../components/ui/button";
import { fmtDate, fmtRelative } from "../../../../lib/format";
import { TicketPriorityPill } from "../pills";
import { ticketDisplayId } from "../../display";
import type { Ticket } from "../../types";

export function DetailHeader({
  ticket,
  onReassign,
  onResolve,
  onReopen,
  showActions = true,
}: {
  ticket: Ticket;
  onReassign: () => void;
  onResolve: () => void;
  onReopen: () => void;
  showActions?: boolean;
}) {
  // Resolved/Closed = final state: the ticket is locked; the only action is Reopen.
  const isFinal = ticket.status === "Resolved" || ticket.status === "Closed";
  return (
    <div className="flex flex-col gap-3">
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="-ml-2 w-fit gap-1 text-muted-foreground hover:bg-primary hover:text-primary-foreground"
      >
        <Link to="/app/ticket-management">
          <ChevronLeft className="h-4 w-4" /> Back to tickets
        </Link>
      </Button>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted-foreground">
            <Link to="/app/ticket-management" className="hover:text-foreground">
              Tickets
            </Link>
            <span className="px-2">/</span>
            <span className="font-mono text-foreground">{ticketDisplayId(ticket)}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl leading-tight text-foreground">
              {ticket.subject}
            </h1>
            <TicketPriorityPill priority={ticket.priority} />
          </div>
          <div className="mt-2 text-xs text-muted-foreground">
            Opened <span className="text-foreground">{fmtRelative(ticket.openedAt)}</span> ·{" "}
            {fmtDate(ticket.openedAt)} · via {ticket.channel}
            {ticket.resolvedAt && (
              <>
                {" "}
                · Resolved <span className="text-foreground">
                  {fmtRelative(ticket.resolvedAt)}
                </span>{" "}
                · {fmtDate(ticket.resolvedAt)}
              </>
            )}
            {ticket.closedAt && (
              <>
                {" "}
                · Closed <span className="text-foreground">
                  {fmtRelative(ticket.closedAt)}
                </span> · {fmtDate(ticket.closedAt)}
              </>
            )}
          </div>
        </div>
        {showActions && (
          <div className="flex items-center gap-2">
            {isFinal ? (
              // Final state: reassigning and resolving are locked; only reopening is allowed.
              <Button
                size="sm"
                className="gap-1.5"
                style={{ backgroundColor: "#067647", color: "#FFFFFF" }}
                onClick={onReopen}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reopen
              </Button>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-white bg-amber-700 hover:bg-amber-600"
                  onClick={onReassign}
                >
                  <UserCog className="h-3.5 w-3.5" /> Reassign
                </Button>
                <Button
                  size="sm"
                  className="gap-1.5"
                  style={{ backgroundColor: "#067647", color: "#FFFFFF" }}
                  onClick={onResolve}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark resolved
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
