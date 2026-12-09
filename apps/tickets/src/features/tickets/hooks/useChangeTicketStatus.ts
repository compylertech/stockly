import { useMutation, useQueryClient } from "@tanstack/react-query";

import { changeTicketStatus } from "../../../lib/api/tickets.functions";
import type { TicketStatus } from "../types";

function toBackendStatus(status: TicketStatus) {
  switch (status) {
    case "In Progress":
      return "IN_PROGRESS";
    case "On Hold":
      return "ON_HOLD";
    case "Pending Part Replacement":
      return "PENDING_PART_REPLACEMENT";
    case "Resolved":
      return "RESOLVED";
    case "Closed":
      return "CLOSED";
    case "Open":
    default:
      return "OPEN";
  }
}

export function useChangeTicketStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ticketId, status }: { ticketId: string; status: TicketStatus }) =>
      changeTicketStatus({
        data: {
          ticketId,
          status: toBackendStatus(status),
        },
      }),
    onSuccess: (ticket) => {
      qc.invalidateQueries({ queryKey: ["tickets", "list"] });
      qc.invalidateQueries({ queryKey: ["tickets", "detail", ticket.id] });
    },
  });
}
