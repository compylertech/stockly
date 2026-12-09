import type { TicketStatus } from "./types";

export const STATUSES: TicketStatus[] = [
  "Open",
  "In Progress",
  "On Hold",
  "Pending Part Replacement",
  "Resolved",
  "Closed",
];

const TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  Open: ["In Progress", "On Hold"],
  "In Progress": ["On Hold", "Pending Part Replacement", "Resolved"],
  "On Hold": ["In Progress"],
  "Pending Part Replacement": ["In Progress", "Resolved"],
  Resolved: ["Closed", "In Progress"],
  Closed: ["In Progress"],
};

// Display-only overrides — the underlying status value stays "Open".
const STATUS_LABEL: Partial<Record<TicketStatus, string>> = {
  Open: "Registered",
};

/** Human-facing label for a status (e.g. "Open" renders as "Registered"). */
export function statusLabel(status: TicketStatus): string {
  return STATUS_LABEL[status] ?? status;
}

export function getValidTransitions(status: TicketStatus): TicketStatus[] {
  return TRANSITIONS[status];
}

export function isValidTransition(from: TicketStatus, to: TicketStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function transitionLabel(from: TicketStatus, to: TicketStatus): string {
  if ((from === "Resolved" || from === "Closed") && to === "In Progress") return "Reopen";
  return statusLabel(to);
}

export function suggestPath(from: TicketStatus): string {
  const map: Record<TicketStatus, string> = {
    Open: "Registered → In Progress → Resolved → Closed",
    "In Progress": "In Progress → Resolved → Closed",
    "On Hold": "Move to In Progress first",
    "Pending Part Replacement": "Move to In Progress once the part arrives, or Resolve",
    Resolved: "Move to Closed, or Reopen to In Progress",
    Closed: "Reopen to In Progress first",
  };
  return map[from];
}

export const STATUS_TONE: Record<TicketStatus, { bg: string; fg: string; dot: string }> = {
  Open: { bg: "#EFF4FF", fg: "#175CD3", dot: "#175CD3" },
  "In Progress": { bg: "#FFFAEB", fg: "#B54708", dot: "#F79009" },
  "On Hold": { bg: "#F4F3FF", fg: "#6941C6", dot: "#6941C6" },
  "Pending Part Replacement": { bg: "#FFF6ED", fg: "#B93815", dot: "#EF6820" },
  Resolved: { bg: "#ECFDF3", fg: "#067647", dot: "#12B76A" },
  Closed: { bg: "#F2F4F7", fg: "#475467", dot: "#98A2B3" },
};

export const COLUMN_ACCENT: Record<TicketStatus, string> = {
  Open: "#175CD3",
  "In Progress": "#F79009",
  "On Hold": "#6941C6",
  "Pending Part Replacement": "#EF6820",
  Resolved: "#12B76A",
  Closed: "#98A2B3",
};
