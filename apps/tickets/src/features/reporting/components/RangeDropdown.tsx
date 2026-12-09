import { useState } from "react";
import { cn } from "../../../lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { CustomRangeInputs, isPreset, presetRange, type DateRange } from "./RangeSelector";

const PRESET_DAYS = [7, 30, 90] as const;

/** Compact range picker — a days dropdown instead of a row of pills, for tighter headers. */
export function RangeDropdown({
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
      <Select
        value={activePreset != null ? String(activePreset) : undefined}
        onValueChange={(v) => {
          setCustomOpen(false);
          onChange(presetRange(Number(v)));
        }}
      >
        <SelectTrigger className="h-10 w-36 rounded-full border-border bg-card text-sm">
          <SelectValue placeholder="Date range" />
        </SelectTrigger>
        <SelectContent>
          {PRESET_DAYS.map((d) => (
            <SelectItem key={d} value={String(d)}>
              Last {d} days
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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
