import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { Shell } from "../layout/Shell";
import { HOLDING, STATUS_LABEL, addDays, clock, daysFrom, fromDay, guestOf, shortDay } from "../data/domain";
import { useRecords } from "../data/store";
import type { Booking, BookingStatus } from "../data/types";
import { Button, cx } from "../ui";

const WINDOW = 14;
const BAR: Record<BookingStatus, string> = {
  pending: "bg-[var(--pill-warning-bg)] text-[var(--pill-warning-fg)] border-[var(--pill-warning-fg)]/30",
  confirmed: "bg-[var(--pill-info-bg)] text-[var(--pill-info-fg)] border-[var(--pill-info-fg)]/30",
  "checked-in": "bg-[var(--pill-success-bg)] text-[var(--pill-success-fg)] border-[var(--pill-success-fg)]/30",
  "checked-out": "bg-[var(--pill-neutral-bg)] text-[var(--pill-neutral-fg)] border-border",
  cancelled: "",
};

/** The calendar of stays: a row for every room, a column for every day, and a bar across the nights of each stay. */
export function Calendar() {
  const s = useRecords();
  const today = clock.today();
  const [start, setStart] = useState(addDays(today, -1));
  const days = daysFrom(start, WINDOW);
  const column = (day: string) => Math.max(0, Math.min(WINDOW, Math.round((fromDay(day).getTime() - fromDay(start).getTime()) / 86_400_000)));
  const grid = { gridTemplateColumns: `9rem repeat(${WINDOW}, minmax(3.25rem, 1fr))` };

  const bars = (list: Booking[], label: (b: Booking) => string) =>
    list
      .filter((b) => HOLDING.includes(b.status) || b.status === "checked-out")
      .filter((b) => b.checkIn < addDays(start, WINDOW) && b.checkOut > start)
      .map((b) => (
        <Link
          key={b.id}
          to={`/frontdesk/bookings/${b.id}`}
          aria-label={`${b.id}, ${guestOf(s, b.guestId).name}, ${shortDay(b.checkIn)} to ${shortDay(b.checkOut)}, ${STATUS_LABEL[b.status]}`}
          title={`${guestOf(s, b.guestId).name} · ${shortDay(b.checkIn)} to ${shortDay(b.checkOut)}`}
          className={cx("z-10 my-1 flex items-center truncate rounded-md border px-2 text-xs font-medium hover:brightness-95", BAR[b.status])}
          style={{ gridRow: 1, gridColumn: `${column(b.checkIn) + 2} / ${column(b.checkOut) + 2}` }}
        >
          <span className="truncate">{label(b)}</span>
        </Link>
      ));

  const row = (key: string, name: React.ReactNode, list: Booking[], label: (b: Booking) => string) => (
    <div key={key} className="relative grid items-stretch border-b border-border last:border-b-0" style={grid}>
      <div className="sticky left-0 z-20 flex items-center border-r border-border bg-card px-3 py-2 text-sm">{name}</div>
      {days.map((d, i) => (
        <div key={d} className={cx("border-r border-border/60 last:border-r-0", d === today && "bg-primary-soft/60")} style={{ gridRow: 1, gridColumn: i + 2 }} />
      ))}
      {bars(list, label)}
    </div>
  );

  return (
    <Shell
      title="Calendar"
      eyebrow="Reservations"
      actions={
        <>
          <Button variant="outline" size="sm" onClick={() => setStart(addDays(start, -7))} aria-label="Earlier">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setStart(addDays(today, -1))}>
            Today
          </Button>
          <Button variant="outline" size="sm" onClick={() => setStart(addDays(start, 7))} aria-label="Later">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Link to="/frontdesk/bookings/new" className="inline-flex h-8 items-center gap-2 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary-ink">
            <Plus className="h-4 w-4" /> New booking
          </Link>
        </>
      }
    >
      <div className="card-elevated overflow-x-auto">
        <div className="min-w-[56rem]">
          <div className="grid border-b border-border bg-[#FCFCFD] text-xs text-muted-foreground" style={grid}>
            <div className="sticky left-0 z-20 border-r border-border bg-[#FCFCFD] px-3 py-2 font-medium">
              {shortDay(days[0])} – {shortDay(days[WINDOW - 1])}
            </div>
            {days.map((d) => (
              <div key={d} className={cx("border-r border-border/60 px-1 py-2 text-center last:border-r-0", d === today && "bg-primary-soft font-semibold text-primary-ink")}>
                <div>{shortDay(d).split(" ")[0]}</div>
                <div className="text-sm text-foreground">{fromDay(d).getDate()}</div>
              </div>
            ))}
          </div>
          {s.roomTypes.map((type) => (
            <Fragment key={type.id}>
              <div className="border-b border-border bg-secondary px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-secondary-foreground">{type.name}</div>
              {s.rooms
                .filter((r) => r.typeId === type.id)
                .map((room) =>
                  row(
                    room.id,
                    <span>
                      <span className="font-medium text-foreground">Room {room.number}</span>
                      {room.status === "maintenance" && <span className="ml-2 text-[11px] text-danger">out of service</span>}
                    </span>,
                    s.bookings.filter((b) => b.roomId === room.id),
                    (b) => guestOf(s, b.guestId).name,
                  ),
                )}
              {row(
                `${type.id}-open`,
                <span className="text-xs italic text-muted-foreground">No room yet</span>,
                s.bookings.filter((b) => b.roomTypeId === type.id && !b.roomId),
                (b) => guestOf(s, b.guestId).name,
              )}
            </Fragment>
          ))}
        </div>
      </div>
      <ul className="mt-4 flex flex-wrap gap-4 text-xs text-muted-foreground" aria-label="Key">
        {(["pending", "confirmed", "checked-in", "checked-out"] as BookingStatus[]).map((st) => (
          <li key={st} className="flex items-center gap-1.5">
            <span className={cx("h-3 w-5 rounded border", BAR[st])} /> {STATUS_LABEL[st]}
          </li>
        ))}
      </ul>
    </Shell>
  );
}
