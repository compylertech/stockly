import { useTickets } from "../../tickets";

export function useStats() {
  const tickets = useTickets();
  return {
    tickets,
    openCount: tickets.filter((t) => t.status === "Open").length,
    inProgressCount: tickets.filter((t) => t.status === "In Progress").length,
    onHoldCount: tickets.filter((t) => t.status === "On Hold").length,
    resolvedCount: tickets.filter((t) => t.status === "Resolved").length,
    closedCount: tickets.filter((t) => t.status === "Closed").length,
  };
}
