// A month heading with arrows, and under it a row of days to pick from with arrows to move by a week. Frontdesk's Schedule card has it.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cx } from "./kit";

export interface StripDay {
  key: string | number;
  /** "Mon" */
  label: string;
  /** 27 */
  day: number;
  selected?: boolean;
}

export function DayStrip({
  month,
  onMonth,
  days,
  onWeek,
  onSelect,
  selectedClassName = "bg-primary text-primary-foreground",
}: {
  month: string;
  /** -1 for the month before, 1 for the next. */
  onMonth: (step: -1 | 1) => void;
  days: StripDay[];
  onWeek: (step: -1 | 1) => void;
  onSelect: (index: number) => void;
  /** What a chosen day wears; the app's own colour by default. */
  selectedClassName?: string;
}) {
  const arrow = "flex shrink-0 cursor-pointer items-center justify-center rounded-md text-gray-600";
  return (
    <>
      <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
        <button type="button" aria-label="Previous month" className={cx(arrow, "h-7 w-7 bg-white hover:bg-gray-200")} onClick={() => onMonth(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm text-gray-900">{month}</span>
        <button type="button" aria-label="Next month" className={cx(arrow, "h-7 w-7 bg-white hover:bg-gray-200")} onClick={() => onMonth(1)}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Previous week" className={cx(arrow, "h-8 w-8 hover:bg-gray-100")} onClick={() => onWeek(-1)}>
          <ChevronLeft className="h-3 w-3" />
        </button>
        <div className="grid flex-1 grid-cols-5 gap-1.5">
          {days.map((d, i) => (
            <button
              key={d.key}
              type="button"
              aria-pressed={!!d.selected}
              className={cx(
                "flex cursor-pointer flex-col items-center justify-center rounded-lg p-2 transition-colors",
                d.selected ? selectedClassName : "border border-gray-200 bg-white text-gray-900 hover:bg-gray-50",
              )}
              onClick={() => onSelect(i)}
            >
              <span className={cx("mb-0.5 text-xs", d.selected ? "text-white" : "text-gray-500")}>{d.label}</span>
              <span className={cx("text-sm font-bold", d.selected ? "text-white" : "text-gray-900")}>{d.day}</span>
            </button>
          ))}
        </div>
        <button type="button" aria-label="Next week" className={cx(arrow, "h-8 w-8 hover:bg-gray-100")} onClick={() => onWeek(1)}>
          <ChevronRight className="h-3 w-3" />
        </button>
      </div>
    </>
  );
}
