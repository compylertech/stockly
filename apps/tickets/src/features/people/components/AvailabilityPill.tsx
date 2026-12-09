import { StatusPill, type PillTone } from "../../../components/shared/StatusPill";
import type { AvailabilityStatus } from "../../../lib/api/people.functions";

const TONES: Record<AvailabilityStatus, { tone: PillTone; label: string }> = {
  AVAILABLE: { tone: { bg: "#ECFDF3", fg: "#067647", dot: "#12B76A" }, label: "Available" },
  OFF_DUTY: { tone: { bg: "#F2F4F7", fg: "#475467", dot: "#98A2B3" }, label: "Off duty" },
  BUSY: { tone: { bg: "#FFFAEB", fg: "#B54708", dot: "#F79009" }, label: "Busy" },
  ON_BREAK: { tone: { bg: "#EFF4FF", fg: "#175CD3", dot: "#2E90FA" }, label: "On break" },
};

export function AvailabilityPill({ status }: { status: AvailabilityStatus }) {
  const s = TONES[status] ?? TONES.OFF_DUTY;
  return <StatusPill tone={s.tone} label={s.label} />;
}
