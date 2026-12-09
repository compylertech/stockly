export type PillTone = { bg: string; fg: string; dot: string };

export function StatusPill({ tone, label, className = "" }: { tone: PillTone; label: string; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${className}`}
      style={{ backgroundColor: tone.bg, color: tone.fg }}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: tone.dot }} />
      {label}
    </span>
  );
}
