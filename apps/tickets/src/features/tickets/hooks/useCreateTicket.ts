import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createTicket } from "../../../lib/api/tickets.functions";
import type { JsonValue } from "../../../lib/json";

export interface CreateTicketInput {
  title: string;
  description?: string;
  type: string;
  priority: string;
  channel: string;
  assigneeId: string;
  categoryId: string;
  contactId?: string;
  contactFirstName?: string;
  contactLastName?: string;
  contactEmail?: string;
  contactPhone?: string;
  clientId?: string;
  clientFirstName?: string;
  clientLastName?: string;
  clientEmail?: string;
  clientPhone?: string;
  organizationId?: string;
  tags?: string[];
  customFields?: Record<string, JsonValue>;
}

export function useCreateTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateTicketInput) => createTicket({ data }),
    onSuccess: (ticket) => {
      qc.invalidateQueries({ queryKey: ["tickets", "list"] });
      qc.invalidateQueries({ queryKey: ["tickets", "detail", ticket.id] });
    },
  });
}
