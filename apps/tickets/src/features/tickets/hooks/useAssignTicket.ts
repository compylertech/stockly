import { useMutation, useQueryClient } from "@tanstack/react-query";

import { assignTicket } from "../../../lib/api/tickets.functions";

export function useAssignTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ticketId, assigneeId }: { ticketId: string; assigneeId: string }) =>
      assignTicket({
        data: {
          ticketId,
          assigneeId,
        },
      }),
    onSuccess: (ticket, vars) => {
      qc.invalidateQueries({ queryKey: ["tickets", "list"] });
      qc.invalidateQueries({ queryKey: ["tickets", "detail", vars.ticketId] });
      qc.invalidateQueries({ queryKey: ["tickets", "detail", ticket.id] });
      qc.invalidateQueries({ queryKey: ["people"] });
    },
  });
}
