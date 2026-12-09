import { useTickets as useTicketsStore } from "../../lib/ticket-store";
import type { Ticket, TicketStatus } from "./types";

/** All data access for the tickets feature goes through here. */

export function selectAll(s: { tickets: Ticket[] }) { return s.tickets; }
export function selectById(id: string) {
  return (s: { tickets: Ticket[] }) => s.tickets.find((t) => t.id === id);
}

export const ticketsStore = useTicketsStore;

export type { Ticket, TicketStatus };
