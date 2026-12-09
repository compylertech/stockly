// Ported unchanged from Ticketly (ADTECH v2) src/lib/api; only the import paths differ. Runs in the BFF against the signed-in session.
import { createServerFn } from "../start.ts";

import { backendData } from "./backend.server.ts";
import { readSession } from "./session.server.ts";
import type { TicketHistoryDto } from "./tickets.functions.ts";

// Notifications are, for now, recent ticket-history changes the signed-in user
// didn't make themselves. Read/unread state is tracked client-side.

export interface NotificationItem {
  id: string;
  ticketId: string | null;
  ticketNumber: string | null;
  fieldName: string | null;
  message: string | null;
  changedByName: string | null;
  changedAt: string | null;
}

/** Recent ticket-history feed (newest first), excluding the current user's own changes. */
export const listTicketHistoryFeed = createServerFn({ method: "GET" }).handler(
  async (): Promise<NotificationItem[]> => {
    const session = await readSession();
    const me = session.user?.id ?? null;

    const rows = await backendData<TicketHistoryDto[]>("/api/v1/ticket-history", {
      query: { page: 0, size: 30, sort: "changedAt,desc" },
    });

    return (rows ?? [])
      .filter((h) => !me || h.changedById !== me)
      .map((h) => ({
        id: h.id,
        ticketId: h.ticketId,
        ticketNumber: h.ticketNumber,
        fieldName: h.fieldName,
        message: h.message,
        changedByName: h.changedByName,
        changedAt: h.changedAt,
      }));
  },
);
