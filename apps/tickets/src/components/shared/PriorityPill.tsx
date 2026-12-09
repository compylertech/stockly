import { StatusPill, type PillTone } from "./StatusPill";

export function PriorityPill({ tone, label }: { tone: PillTone; label: string }) {
  return <StatusPill tone={tone} label={label} />;
}
