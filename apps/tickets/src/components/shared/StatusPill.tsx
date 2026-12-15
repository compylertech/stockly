import { PILL, PILL_DOT, pillColours } from "@stockly/ui";

export type PillTone = { bg: string; fg: string; dot: string };

// Ticketly keeps its own colours; the size, shape and border are the suite's one pill.
export function StatusPill({ tone, label, className = "" }: { tone: PillTone; label: string; className?: string }) {
  return (
    <span className={`${PILL} ${className}`} style={pillColours(tone.bg, tone.fg)}>
      <span className={PILL_DOT} style={{ backgroundColor: tone.dot }} />
      {label}
    </span>
  );
}
