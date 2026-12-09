import type { Ticket } from "./types";

export function ticketDisplayId(ticket: Ticket) {
  return ticket.ticketNumber || ticket.id;
}
