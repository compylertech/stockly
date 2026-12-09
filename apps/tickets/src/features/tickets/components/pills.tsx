import { StatusPill as SharedPill, type PillTone } from "../../../components/shared/StatusPill";
import { STATUS_TONE, statusLabel } from "../status-machine";
import type { Priority, TicketStatus } from "../types";

const PRIORITY_TONE: Record<Priority, PillTone> = {
  High: { bg: "#FEF3F2", fg: "#D92D20", dot: "#D92D20" },
  // Grayish so it doesn't clash with the blue "Registered/Open" status pill.
  Medium: { bg: "#F2F4F7", fg: "#344054", dot: "#667085" },
  Low: { bg: "#F9FAFB", fg: "#667085", dot: "#98A2B3" },
};

const NEUTRAL_TONE: PillTone = { bg: "#F2F4F7", fg: "#475467", dot: "#98A2B3" };
const INFO_TONE: PillTone = { bg: "#EFF4FF", fg: "#175CD3", dot: "#175CD3" };

export function TicketStatusPill({ status, className }: { status: TicketStatus; className?: string }) {
  return <SharedPill tone={STATUS_TONE[status]} label={statusLabel(status)} className={className} />;
}

export function TicketPriorityPill({ priority }: { priority: Priority }) {
  return <SharedPill tone={PRIORITY_TONE[priority]} label={priority} />;
}

export function ChipBadge({ label, tone = "neutral" }: { label: string; tone?: "info" | "neutral" }) {
  return <SharedPill tone={tone === "info" ? INFO_TONE : NEUTRAL_TONE} label={label} />;
}
