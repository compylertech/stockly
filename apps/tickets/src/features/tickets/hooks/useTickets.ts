import { ticketsStore, selectAll } from "../api";
export function useTickets() {
  return ticketsStore(selectAll);
}
