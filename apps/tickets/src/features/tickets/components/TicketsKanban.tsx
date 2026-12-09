import { toast } from "sonner";
import { KanbanColumn } from "./KanbanColumn";
import { useChangeTicketStatus } from "../hooks/useChangeTicketStatus";
import { STATUSES, isValidTransition, suggestPath } from "../status-machine";
import { ticketDisplayId } from "../display";
import type { Ticket, TicketStatus } from "../types";

export function TicketsKanban({ data }: { data: Ticket[] }) {
  const changeStatus = useChangeTicketStatus();

  function onDrop(targetStatus: TicketStatus, ticketId: string) {
    const t = data.find((x) => x.id === ticketId);
    if (!t) return;
    const displayId = ticketDisplayId(t);
    if (t.status === targetStatus) return;
    if (!isValidTransition(t.status, targetStatus)) {
      toast.error(`Can't move ${displayId} from ${t.status} to ${targetStatus}.`, {
        description: `Try: ${suggestPath(t.status)}`,
      });
      return;
    }
    changeStatus.mutate(
      { ticketId, status: targetStatus },
      {
        onSuccess: () => {
          toast.success(`${displayId} → ${targetStatus}`);
        },
        onError: (err) => {
          toast.error(err instanceof Error && err.message ? err.message : "Status change blocked");
        },
      },
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {STATUSES.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            items={data.filter((t) => t.status === status)}
            onDrop={onDrop}
          />
        ))}
      </div>
    </div>
  );
}
