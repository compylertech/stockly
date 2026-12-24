import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "./proto/components/ui/button";
import { usePayments, useBookings, useProperty, useRooms } from "./data/frontdesk";
import type { Dashboard } from "./data/frontdesk";
import { dailyReport, isoDay, stayRows } from "./dailyReport";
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

/** Reads the lists a day's report is made of, builds the workbook and hands it over; then says it is done. */
function ExportJob({ date, onDone }: { date: string; onDone: (error?: string) => void }) {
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
      const sheets = dailyReport({ hotel, date, today: today(), rooms: rooms.data, bookings: bookings.data, payments: payments.data, generatedAt: new Date().toLocaleString("en-GB") });
      download(workbook(sheets), hotel.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") + "-daily-report-" + date + ".xlsx");
      onDone();
    } catch (e) {
      onDone("The report could not be made: " + (e as Error).message);
    }
  }, [loading, failed, current, date, rooms.data, bookings.data, payments.data, onDone]);
  return null;
}

/** In the dashboard's header: pick a date and Export, for that day's report as an Excel file that cannot be edited. */
export function ExportControls() {
  const [date, setDate] = useState(today());
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <>
      {message && <span role={message.startsWith("The report") ? "alert" : "status"} className="max-w-[16rem] text-xs text-gray-600">{message}</span>}
      <input
        aria-label="Report for"
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* no picker */ } }}
        className="h-9 cursor-pointer rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900"
      />
      <Button variant="outline" className="cursor-pointer h-9" disabled={running || !date} onClick={() => { setMessage(""); setRunning(true); }}>
        <Download className="w-4 h-4 mr-2" />
        {running ? "Preparing…" : "Export"}
      </Button>
      {running && <ExportJob key={date + Date.now()} date={date} onDone={(error) => { setRunning(false); setMessage(error ?? "Saved as a read-only Excel file."); }} />}
    </>
  );
}
