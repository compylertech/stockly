import { Link } from "../../../compat/router";
import { cn } from "../../../lib/utils";
import { avatarColor, initials } from "../../../lib/avatar-color";
import { fmtRelative } from "../../../lib/format";
import { TicketPriorityPill, ChipBadge } from "./pills";
import { ticketDisplayId } from "../display";
import type { Ticket } from "../types";

export function TicketCard({
  ticket, accent, dragging, onDragStart, onDragEnd,
}: {
  ticket: Ticket;
  accent: string;
  dragging?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
}) {
  const c = avatarColor(ticket.assignee);
  return (
    <Link
      to="/app/ticket-management/$id"
      params={{ id: ticket.id }}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "card-elevated-sm group relative block overflow-hidden p-3 pl-4 cursor-grab active:cursor-grabbing transition-colors hover:border-[#CBD5E1]",
        dragging && "opacity-50",
      )}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: accent }} />
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-[10px] text-muted-foreground">{ticketDisplayId(ticket)}</span>
        <TicketPriorityPill priority={ticket.priority} />
      </div>
      <div className="mt-1.5 text-sm font-medium text-foreground line-clamp-2">{ticket.subject}</div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <ChipBadge label={ticket.channel} tone="info" />
        <ChipBadge label={ticket.category} tone="neutral" />
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold" style={{ backgroundColor: c.bg, color: c.fg }}>
            {initials(ticket.assignee)}
          </span>
          {ticket.assignee.split(" ")[0]}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">{fmtRelative(ticket.openedAt)}</span>
      </div>
    </Link>
  );
}
