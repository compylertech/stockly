// A year with arrows, and under it the twelve months to pick from, with arrows to move by a month. Frontdesk's calendar has it.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cx } from "./kit";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function MonthPicker({
  year,
  month,
  onYear,
  onMonth,
  yearClassName = "border-primary bg-primary text-primary-foreground hover:opacity-90",
  monthClassName = "border-primary/30 bg-primary/10 text-primary",
  arrowClassName = "text-primary",
}: {
  year: number;
  /** 0 to 11 */
  month: number;
  /** -1 for the year before, 1 for the next. */
  onYear: (step: -1 | 1) => void;
  /** Called with the month's number; a step past either end rolls the year. */
  onMonth: (month: number, year: number) => void;
  /** What the year bar and its arrows wear. */
  yearClassName?: string;
  /** What the chosen month wears. */
  monthClassName?: string;
  /** What the month arrows wear. */
  arrowClassName?: string;
}) {
  const step = (by: -1 | 1) => {
    const next = month + by;
    if (next < 0) onMonth(11, year - 1);
    else if (next > 11) onMonth(0, year + 1);
    else onMonth(next, year);
  };
  const year_arrow = cx("flex w-8 shrink-0 cursor-pointer items-center justify-center self-stretch border", yearClassName);
  const month_arrow = cx("flex w-8 shrink-0 cursor-pointer items-center justify-center self-stretch border-y border-gray-200 bg-white", arrowClassName);
  return (
    <div>
      <div className="flex items-stretch">
        <button type="button" aria-label="Previous year" className={cx(year_arrow, "rounded-tl-lg")} onClick={() => onYear(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className={cx("flex-1 border-y py-2 text-center", yearClassName)}>{year}</div>
        <button type="button" aria-label="Next year" className={cx(year_arrow, "rounded-tr-lg")} onClick={() => onYear(1)}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="flex items-stretch">
        <button type="button" aria-label="Previous month" className={cx(month_arrow, "rounded-bl-lg border-l")} onClick={() => step(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 overflow-x-auto">
          <div className="flex w-full">
            {MONTHS.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={month === i}
                onClick={() => onMonth(i, year)}
                className={cx(
                  "flex-1 cursor-pointer whitespace-nowrap border-y border-r px-2 py-2 text-center text-sm transition-colors first:border-l",
                  month === i ? monthClassName : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50",
                )}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <button type="button" aria-label="Next month" className={cx(month_arrow, "rounded-br-lg border-r")} onClick={() => step(1)}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
