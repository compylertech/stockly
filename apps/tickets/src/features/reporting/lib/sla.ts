import { backendPriority } from "../../tickets/mappers";
import type { Priority } from "../../tickets/types";
import type { TicketDto } from "../../../lib/api/tickets.functions";

// No ticket in this product currently carries a due date — there's no SLA policy
// engine behind it yet. This is an explicit, disclosed stand-in policy (agreed
// with the product owner) so Overdue/SLA-at-risk/SLA-compliance have real numbers
// to show rather than always reading as "0 problems." Replace with the real
// per-ticket `dueDate` the moment the backend starts setting one.
export const SLA_HOURS: Record<Priority, number> = {
  High: 4,
  Medium: 24,
  Low: 72,
};

export const SLA_AT_RISK_WINDOW_HOURS = 4;

export function slaDueDate(createdAt: string, priority: Priority): Date {
  const due = new Date(createdAt);
  due.setHours(due.getHours() + SLA_HOURS[priority]);
  return due;
}

export function hoursBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / 3_600_000;
}

/** % of resolved tickets (with both createdAt and resolvedAt) that beat the implicit SLA. */
export function computeSlaCompliance(tickets: TicketDto[]): number | null {
  const withTimes = tickets.filter((t) => t.createdAt && t.resolvedAt);
  if (withTimes.length === 0) return null;
  const compliant = withTimes.filter(
    (t) => new Date(t.resolvedAt!) <= slaDueDate(t.createdAt!, backendPriority(t.priority)),
  ).length;
  return (compliant / withTimes.length) * 100;
}
