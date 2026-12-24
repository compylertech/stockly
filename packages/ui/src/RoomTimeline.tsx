// Rooms down the side, the days of a month across the top, and each stay laid across its nights. Frontdesk's calendar has it.
// A stay covers its check-in day up to, not including, its check-out day. Choosing a day shows only the stays that include it.
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { Fragment, useLayoutEffect, useRef, type ReactNode } from "react";
import { cx } from "./kit";

export interface TimelineCategory {
  name: string;
  rooms: { id: string; name: string }[];
}

export interface TimelineStay {
  id: string;
  roomId: string;
  start: Date;
  end: Date;
  /** What the stay's box wears (colours, border). */
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}

const midnight = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const same = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const DAY = 24 * 60 * 60 * 1000;

export function RoomTimeline({
  year,
  month,
  categories,
  stays,
  expanded,
  onToggle,
  selectedDate,
  onSelectDate,
  onAdd,
  canAdd,
  selectedDayClassName = "bg-primary text-primary-foreground",
  hoverDayClassName = "hover:bg-primary hover:text-primary-foreground",
}: {
  year: number;
  month: number;
  categories: TimelineCategory[];
  stays: TimelineStay[];
  /** Names of the categories whose rooms are shown. */
  expanded: string[];
  onToggle: (category: string) => void;
  selectedDate: Date | null;
  onSelectDate: (date: Date | null) => void;
  /** An empty day on a room is offered for adding a stay. */
  onAdd?: (roomId: string, date: Date) => void;
  /** Which days a stay can be added on; all of them if not said. */
  canAdd?: (date: Date) => boolean;
  selectedDayClassName?: string;
  hoverDayClassName?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const today = new Date();
  const thisMonth = today.getFullYear() === year && today.getMonth() === month;
  // Opening the month on the current one, the calendar starts at the Monday of this week (the first of the month if that is earlier), so now is in view.
  const firstDay = thisMonth ? Math.max(1, today.getDate() - ((today.getDay() + 6) % 7)) : 1;
  useLayoutEffect(() => {
    const box = scroller.current;
    const column = box?.querySelector<HTMLElement>(`th[data-day="${firstDay}"]`);
    const rooms = box?.querySelector<HTMLElement>("th");
    if (box && column && rooms) box.scrollLeft = firstDay === 1 ? 0 : column.offsetLeft - rooms.offsetWidth;
  }, [year, month, firstDay, categories.length]);
  const count = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: count }, (_, i) => {
    const date = new Date(year, month, i + 1);
    return { day: i + 1, date, weekday: date.toLocaleDateString("en-US", { weekday: "short" }) };
  });
  const monthStart = new Date(year, month, 1);
  const nextMonth = new Date(year, month + 1, 1);
  const selected = selectedDate ? midnight(selectedDate) : null;

  const stayOn = (roomId: string, date: Date) =>
    stays.find((s) => {
      if (s.roomId !== roomId) return false;
      const from = midnight(s.start);
      const to = midnight(s.end);
      const day = midnight(date);
      if (!(day >= from && day < to)) return false;
      return !selected || (selected >= from && selected < to);
    });
  // How many day columns a stay covers within this month.
  const span = (s: TimelineStay) => {
    const from = s.start < monthStart ? monthStart : s.start;
    const to = s.end > nextMonth ? nextMonth : s.end;
    return Math.max(1, Math.round((midnight(to).getTime() - midnight(from).getTime()) / DAY));
  };

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <div ref={scroller} className="overflow-x-auto">
        <div className="inline-block min-w-full align-middle">
          <table className="min-w-full border-collapse">
            <thead>
              <tr className="bg-gray-50">
                <th className="relative sticky left-0 z-20 w-48 bg-gray-50 px-4 py-3 text-left text-sm text-gray-600 after:absolute after:bottom-0 after:right-0 after:top-0 after:w-[2px] after:bg-gray-300 after:content-['']">
                  <div className="flex items-center gap-2">
                    <span>Rooms</span>
                    <ChevronDown className="h-4 w-4" />
                  </div>
                </th>
                {days.map((d) => (
                  <th
                    key={d.day}
                    data-day={d.day}
                    onClick={() => onSelectDate(selected && same(selected, d.date) ? null : d.date)}
                    className={cx(
                      "min-w-[100px] cursor-pointer border-r border-gray-200 px-4 py-3 text-center text-xs transition-colors",
                      hoverDayClassName,
                      selected && same(selected, d.date) ? selectedDayClassName : same(d.date, today) ? "bg-teal-50 font-semibold text-teal-800" : "bg-gray-50 text-gray-600",
                    )}
                  >
                    <div className="flex flex-col">
                      <span>{d.weekday}</span>
                      <span>{String(d.day).padStart(2, "0")}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <Fragment key={category.name}>
                  <tr className="border-t border-gray-200 bg-white">
                    <td className="sticky left-0 z-10 cursor-pointer bg-white px-4 py-2 hover:bg-gray-50" onClick={() => onToggle(category.name)}>
                      <div className="flex items-center gap-2 text-sm text-gray-900">
                        {expanded.includes(category.name) ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        {category.name}
                      </div>
                    </td>
                    <td colSpan={days.length} className="cursor-pointer bg-white hover:bg-gray-50" onClick={() => onToggle(category.name)} />
                  </tr>
                  {expanded.includes(category.name) &&
                    category.rooms.map((room) => (
                      <tr key={room.id} className="border-t border-gray-100">
                        <td className="relative sticky left-0 z-10 bg-white px-4 py-4 after:absolute after:bottom-0 after:right-0 after:top-0 after:w-[2px] after:bg-gray-300 after:content-['']">
                          <div className="text-sm text-gray-900">{category.name}</div>
                          <div className="text-xs text-gray-500">{room.name}</div>
                        </td>
                        {days.map((d) => {
                          const stay = stayOn(room.id, d.date);
                          // A stay from an earlier month is drawn from the first of this one.
                          const starts = stay && (same(midnight(stay.start), d.date) || (d.day === 1 && stay.start < monthStart));
                          const columns = stay ? span(stay) : 0;
                          return (
                            <td key={d.day} className="relative border-r border-gray-100 px-2 py-2">
                              {stay && starts ? (
                                <div
                                  role={stay.onClick ? "button" : undefined}
                                  onClick={stay.onClick}
                                  className={cx("absolute left-2 right-2 top-2 z-[5] rounded-lg border p-2 text-xs", stay.onClick && "cursor-pointer", stay.className)}
                                  style={{ width: `calc(${columns} * 100px + ${(columns - 1) * 16}px)` }}
                                >
                                  {stay.children}
                                </div>
                              ) : !stay && onAdd && (!canAdd || canAdd(d.date)) ? (
                                <button
                                  type="button"
                                  aria-label={`Add a stay to ${room.name} on ${d.day}`}
                                  onClick={() => onAdd(room.id, d.date)}
                                  className="flex h-full min-h-[60px] w-full cursor-pointer items-center justify-center rounded text-gray-300 transition-colors hover:bg-gray-50 hover:text-gray-400"
                                >
                                  <Plus className="h-4 w-4" />
                                </button>
                              ) : !stay ? (
                                <div className="min-h-[60px]" />
                              ) : null}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
