import { useState } from "react";
import { cn } from "../../../lib/utils";
import { dateOnly, startOfUtcDay } from "../lib/dates";

export interface DateRange {
  from: Date;
  to: Date;
  label: string;
}

const PRESETS = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
] as const;

export function presetRange(days: number): DateRange {
  const to = startOfUtcDay(new Date());
  const from = startOfUtcDay(new Date());
  from.setUTCDate(from.getUTCDate() - days);
  const preset = PRESETS.find((p) => p.days === days);
  return { from, to, label: preset?.label ?? `Last ${days} days` };
}

export function isPreset(range: DateRange): number | null {
  for (const p of PRESETS) {
    const candidate = presetRange(p.days);
    if (
      dateOnly(candidate.from) === dateOnly(range.from) &&
      dateOnly(candidate.to) === dateOnly(range.to)
    ) {
      return p.days;
    }
  }
  return null;
}

/** The "From – To" date-input pill shared by the pill-row and dropdown range pickers. */
export function CustomRangeInputs({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
}) {
  const [fromInput, setFromInput] = useState(dateOnly(value.from));
  const [toInput, setToInput] = useState(dateOnly(value.to));

  function apply(nextFrom: string, nextTo: string) {
    if (!nextFrom || !nextTo) return;
    const from = startOfUtcDay(new Date(nextFrom));
    const to = startOfUtcDay(new Date(nextTo));
    if (from > to) return;
    onChange({ from, to, label: `${nextFrom} – ${nextTo}` });
  }

  return (
    <div className="flex w-full flex-wrap items-center gap-2 rounded-2xl border border-border bg-card px-3 py-1.5 sm:w-auto">
      <input
        type="date"
        value={fromInput}
        max={toInput}
        onChange={(e) => {
          setFromInput(e.target.value);
          apply(e.target.value, toInput);
        }}
        className="min-w-0 bg-transparent text-sm text-foreground outline-none"
      />
      <span className="text-muted-foreground">–</span>
      <input
        type="date"
        value={toInput}
        min={fromInput}
        max={dateOnly(new Date())}
        onChange={(e) => {
          setToInput(e.target.value);
          apply(fromInput, e.target.value);
        }}
        className="min-w-0 bg-transparent text-sm text-foreground outline-none"
      />
    </div>
  );
}

export function RangeSelector({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
}) {
  const activePreset = isPreset(value);
  const [customOpen, setCustomOpen] = useState(activePreset === null);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {PRESETS.map((p) => (
        <button
          key={p.days}
          type="button"
          onClick={() => {
            setCustomOpen(false);
            onChange(presetRange(p.days));
          }}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
            !customOpen && activePreset === p.days
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:text-foreground",
          )}
        >
          {p.label}
        </button>
      ))}
      <button
        type="button"
        onClick={() => setCustomOpen((o) => !o)}
        className={cn(
          "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
          customOpen
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-card text-muted-foreground hover:text-foreground",
        )}
      >
        Custom range
      </button>
      {customOpen && <CustomRangeInputs value={value} onChange={onChange} />}
    </div>
  );
}
