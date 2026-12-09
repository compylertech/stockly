import { ticketsStore, selectById } from "../api";
export function useTicket(id: string) {
  return ticketsStore(selectById(id));
}
