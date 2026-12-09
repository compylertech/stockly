import { StatusPill, type PillTone } from "../../../components/shared/StatusPill";
import type { OrgStatus, MemberStatus } from "../types";

const TONES: Record<OrgStatus | MemberStatus, { tone: PillTone; label: string }> = {
  ACTIVE:    { label: "Active",    tone: { bg: "#E8F6EE", fg: "#067647", dot: "#12B76A" } },
  INACTIVE:  { label: "Inactive",  tone: { bg: "#F2F4F7", fg: "#475467", dot: "#98A2B3" } },
  SUSPENDED: { label: "Suspended", tone: { bg: "#FEF6E7", fg: "#B54708", dot: "#F79009" } },
};

export function ClientStatusPill({ status }: { status: OrgStatus | MemberStatus }) {
  const t = TONES[status] ?? TONES.INACTIVE;
  return <StatusPill tone={t.tone} label={t.label} />;
}
