/** A spinner in the middle of the space it fills, with an optional line under it. Drawn with its own animation, so it needs no stylesheet. */
export function Loader({ label = "Loading", full = false, compact = false }: { label?: string; full?: boolean; compact?: boolean }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center gap-3 ${full ? "min-h-screen" : compact ? "min-h-[140px]" : "min-h-[50vh]"}`}>
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <circle cx="20" cy="20" r="16" stroke="currentColor" strokeOpacity="0.15" strokeWidth="4" style={{ color: "var(--primary, #2F6F6F)" }} />
        <path d="M20 4a16 16 0 0 1 16 16" stroke="var(--primary, #2F6F6F)" strokeWidth="4" strokeLinecap="round">
          <animateTransform attributeName="transform" type="rotate" from="0 20 20" to="360 20 20" dur="0.9s" repeatCount="indefinite" />
        </path>
      </svg>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}
