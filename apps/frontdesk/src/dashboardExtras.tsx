import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "./proto/components/ui/button";
import { usePayments, useBookings, useProperty, useRooms } from "./data/frontdesk";
import type { Dashboard } from "./data/frontdesk";
import { dailyReport, isoDay, MAX_REPORT_DAYS, rangeReport, reportDays, stayRows, WEEKDAYS } from "./dailyReport";
import { download, workbook } from "./xlsx";

const today = () => isoDay(new Date());
const Th = ({ children }: { children: string }) => <th className="py-2 pr-4 text-left text-xs font-medium text-gray-500">{children}</th>;
const Td = ({ children }: { children: React.ReactNode }) => <td className="py-2 pr-4 text-sm text-gray-900">{children || "-"}</td>;

function Table({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty: string }) {
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-gray-500">{empty}</p>;
  return (
    <table className="w-full">
      <thead>
        <tr className="border-b">{head.map((h) => <Th key={h}>{h}</Th>)}</tr>
      </thead>
      <tbody>
        {rows.map((cells, i) => (
          <tr key={i} className="border-b last:border-0">{cells.map((c, j) => <Td key={j}>{c}</Td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

/** The card index in the dashboard's row: arrivals, available rooms, occupied rooms, pending tasks, revenue today. */
export type CardKey = 0 | 1 | 2 | 3 | 4;

/** A small window over the dashboard with the list behind a card; it closes with Esc, a click outside, or its button. */
export function CardModal({ card, dash, onClose }: { card: CardKey; dash: Dashboard; onClose: () => void }) {
  const rooms = useRooms();
  const bookings = useBookings();
  const payments = usePayments();
  const closer = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closer.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const day = today();
  let title = "";
  let body: React.ReactNode = null;
  const waiting = (live: { loading: boolean; error: string | null; data: unknown[] }) => (live.loading && live.data.length === 0 ? <p role="status" className="py-8 text-center text-sm text-gray-500">Loading…</p> : live.error && live.data.length === 0 ? <p role="alert" className="py-8 text-center text-sm text-red-600">{live.error}</p> : null);

  if (card === 0) {
    title = "Arrivals today";
    const list = stayRows(bookings.data, day).arrivals;
    body = waiting(bookings) ?? <Table head={["Booking", "Guest", "Room", "Status"]} rows={list.map((b) => [b.id, b.name, b.room, b.status])} empty="Nobody is arriving today." />;
  } else if (card === 1) {
    title = "Available rooms";
    const list = rooms.data.filter((r) => r.status === "available");
    body = waiting(rooms) ?? <Table head={["Room", "Room type", "Floor", "Housekeeping"]} rows={list.map((r) => [r.number, r.type, String(r.floor), r.housekeeping ? r.housekeeping.charAt(0) + r.housekeeping.slice(1).toLowerCase() : ""])} empty="No room is available right now." />;
  } else if (card === 2) {
    title = "Occupied rooms";
    const list = rooms.data.filter((r) => r.status === "occupied");
    body = waiting(rooms) ?? <Table head={["Room", "Room type", "Guest", "Leaves"]} rows={list.map((r) => [r.number, r.type, r.guest ?? "", r.checkoutDate ?? ""])} empty="No room is occupied right now." />;
  } else if (card === 3) {
    title = "Pending tasks";
    body = <Table head={["Task", "Status", "Priority", "Due"]} rows={dash.tasks.items.map((t) => [t.title, t.status, t.priority, t.due])} empty="No task is open." />;
  } else {
    title = "Payments received today";
    const list = payments.data.filter((p) => p.date === day && p.status === "Received");
    body = waiting(payments) ?? (
      <>
        <Table head={["Guest", "Booking", "Method", "Amount"]} rows={list.map((p) => [p.guest, p.bookingNumber, p.method, p.amount])} empty="No payment has been received today." />
        {list.length > 0 && <p className="mt-3 text-right text-sm text-gray-900">Total: {dash.money.today}</p>}
      </>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-gray-900">{title}</h2>
          <button ref={closer} type="button" aria-label="Close" onClick={onClose} className="cursor-pointer rounded px-2 py-1 text-gray-500 hover:bg-gray-100">✕</button>
        </div>
        <div className="overflow-y-auto px-6 py-4">{body}</div>
      </div>
    </div>
  );
}

/** Reads the lists a report is made of, builds the workbook and hands it over; then says it is done. */
function ExportJob({ days, onDone }: { days: string[]; onDone: (error?: string) => void }) {
  const { current } = useProperty();
  const rooms = useRooms();
  const bookings = useBookings();
  const payments = usePayments();
  const done = useRef(false);
  const loading = [rooms, bookings, payments].some((l) => l.loading);
  const failed = [rooms, bookings, payments].find((l) => l.error && l.data.length === 0);
  useEffect(() => {
    if (done.current || loading) return;
    done.current = true;
    if (failed) return onDone("The report could not be made: " + failed.error);
    try {
      const hotel = current?.name ?? "Hotel";
      const base = { hotel, today: today(), rooms: rooms.data, bookings: bookings.data, payments: payments.data, generatedAt: new Date().toLocaleString("en-GB") };
      const slug = hotel.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "");
      if (days.length === 1) {
        download(workbook(dailyReport({ ...base, date: days[0] })), slug + "-daily-report-" + days[0] + ".xlsx");
      } else {
        download(workbook(rangeReport({ ...base, days })), slug + "-report-" + days[0] + "-to-" + days[days.length - 1] + ".xlsx");
      }
      onDone();
    } catch (e) {
      onDone("The report could not be made: " + (e as Error).message);
    }
  }, [loading, failed, current, days, rooms.data, bookings.data, payments.data, onDone]);
  return null;
}

const WORKDAYS = [1, 2, 3, 4, 5];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const mondayOf = (iso: string) => {
  const d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDay(d);
};
const plus = (iso: string, n: number) => isoDay(new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)) + n));

/** In the dashboard's header: Export opens a window to choose the days (from, to, and which weekdays), then saves one read-only Excel file. */
export function ExportControls() {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [weekdays, setWeekdays] = useState<number[]>(EVERY_DAY);
  const [running, setRunning] = useState<string[] | null>(null);
  const [message, setMessage] = useState("");
  const days = reportDays(from, to, weekdays);
  const tooMany = days.length > MAX_REPORT_DAYS;
  const problem = !from || !to ? "Choose the first and last day." : to < from ? "The last day is before the first." : weekdays.length === 0 ? "Choose at least one weekday." : days.length === 0 ? "None of the chosen weekdays fall between those dates." : tooMany ? "Choose at most " + MAX_REPORT_DAYS + " days." : "";
  const pick = (f: string, t: string, w: number[]) => { setFrom(f); setTo(t); setWeekdays(w); };
  const close = () => { if (!running) setOpen(false); };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const input = "h-9 cursor-pointer rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900";
  return (
    <>
      {message && <span role={message.startsWith("The report") ? "alert" : "status"} className="max-w-[16rem] text-xs text-gray-600">{message}</span>}
      <Button variant="outline" className="cursor-pointer h-9" onClick={() => { setMessage(""); setOpen(true); }}>
        <Download className="w-4 h-4 mr-2" />
        Export
      </Button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6" onClick={close}>
          <div role="dialog" aria-modal="true" aria-label="Export report" className="w-full max-w-md rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="text-gray-900">Export report</h2>
              <button type="button" aria-label="Close" onClick={close} className="cursor-pointer rounded px-2 py-1 text-gray-500 hover:bg-gray-100">✕</button>
            </div>
            <div className="space-y-4 px-6 py-4">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => pick(today(), today(), EVERY_DAY)} className="cursor-pointer rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50">Today</button>
                <button type="button" onClick={() => pick(mondayOf(today()), plus(mondayOf(today()), 4), WORKDAYS)} className="cursor-pointer rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50">This week, Monday to Friday</button>
                <button type="button" onClick={() => pick(mondayOf(today()), plus(mondayOf(today()), 6), EVERY_DAY)} className="cursor-pointer rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50">This whole week</button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <label className="block text-sm text-gray-700">From
                  <input aria-label="From" type="date" value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* no picker */ } }} className={input + " mt-1 w-full"} />
                </label>
                <label className="block text-sm text-gray-700">To
                  <input aria-label="To" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* no picker */ } }} className={input + " mt-1 w-full"} />
                </label>
              </div>
              <fieldset>
                <legend className="mb-2 text-sm text-gray-700">Days of the week</legend>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5, 6, 0].map((n) => {
                    const on = weekdays.includes(n);
                    return (
                      <label key={n} className={"flex cursor-pointer items-center gap-1 rounded-md border px-3 py-1 text-sm " + (on ? "border-teal-700 bg-teal-50 text-teal-900" : "border-gray-300 text-gray-600")}>
                        <input type="checkbox" className="sr-only" checked={on} onChange={() => setWeekdays(on ? weekdays.filter((w) => w !== n) : [...weekdays, n])} />
                        {WEEKDAYS[n]}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <p role={problem ? "alert" : "status"} className={"text-sm " + (problem ? "text-red-700" : "text-gray-600")}>{problem || (days.length === 1 ? "1 day: " + days[0] : days.length + " days, " + days[0] + " to " + days[days.length - 1])}</p>
            </div>
            <div className="flex justify-end gap-2 border-t px-6 py-4">
              <Button variant="outline" className="cursor-pointer" onClick={close}>Cancel</Button>
              <Button className="cursor-pointer" disabled={!!problem || !!running} onClick={() => { setMessage(""); setRunning(days); }}>
                <Download className="w-4 h-4 mr-2" />
                {running ? "Preparing…" : "Export"}
              </Button>
            </div>
          </div>
        </div>
      )}
      {running && <ExportJob key={running.join()} days={running} onDone={(error) => { setRunning(null); setOpen(false); setMessage(error ?? "Saved as a read-only Excel file."); }} />}
    </>
  );
}
