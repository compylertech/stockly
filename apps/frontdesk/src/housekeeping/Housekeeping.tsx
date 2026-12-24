import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Pending, setHousekeeping, setHousekeepingDetails, useBookings, useRooms, type Room } from "../data/frontdesk";
import { pillClass } from "../proto/lib/status-tone";
import { Pagination } from "../proto/components/Pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../proto/components/ui/table";

const field = "rounded-lg border border-line bg-white px-3 py-2 text-sm";
const STATES = { CLEAN: "Cleaned", DIRTY: "Dirty", CLEANING: "Cleaning", INSPECTED: "Inspected" } as const;
const TONE = { Cleaned: "success", Inspected: "success", Cleaning: "info", Dirty: "danger", "Out of service": "warning" } as const;
const PRIORITY = { HIGH: "High", NORMAL: "Normal", LOW: "Low" } as const;
const PRIORITY_TONE = { High: "danger", Normal: "neutral", Low: "info" } as const;
const BOOKING_TONE = { "Check in": "info", "Check out": "warning", "In house": "success", Vacant: "neutral" } as const;

/** What the room's cleaning state reads, with out of service first: a room out of service is not cleaned or dirty. */
const stateOf = (r: Room) => (r.status === "maintenance" ? "Out of service" : STATES[r.housekeeping ?? "CLEAN"]);

/** Every room's cleaning state, with what is due in or out of it today, and a way to say that cleaning started, finished or was inspected. */
export default function Housekeeping() {
  const rooms = useRooms();
  const bookings = useBookings();
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [state, setState] = useState("all");
  const [booking, setBooking] = useState("all");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [editing, setEditing] = useState<Room | null>(null);
  const [priority, setPriority] = useState<"" | "LOW" | "NORMAL" | "HIGH">("");
  const [note, setNote] = useState("");

  const due = useMemo(() => {
    const by = new Map<string, string>();
    for (const b of bookings.data) {
      if (b.status === "Due in") by.set(b.roomId, "Check in");
      if (b.status === "Due out") by.set(b.roomId, "Check out");
    }
    return by;
  }, [bookings.data]);
  const bookingOf = (r: Room) => due.get(r.id) ?? (r.status === "occupied" ? "In house" : "Vacant");

  const types = useMemo(() => [...new Set(rooms.data.map((r) => r.type))].sort(), [rooms.data]);
  const shown = useMemo(
    () =>
      rooms.data.filter(
        (r) =>
          (type === "all" || r.type === type) &&
          (state === "all" || stateOf(r) === state) &&
          (booking === "all" || bookingOf(r) === booking) &&
          `${r.number} ${r.type}`.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rooms.data, type, state, booking, query, due],
  );
  const pages = Math.max(1, Math.ceil(shown.length / perPage));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * perPage, current * perPage);

  const change = async (room: Room, to: "CLEANING" | "CLEAN" | "INSPECTED") => {
    setBusy(room.id);
    setProblem("");
    try {
      await setHousekeeping(room.id, to);
      rooms.reload();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const edit = (room: Room) => {
    setEditing(room);
    setPriority(room.priority ?? "");
    setNote(room.note ?? "");
    setProblem("");
  };
  const saveDetails = async () => {
    if (!editing) return;
    setBusy(editing.id);
    setProblem("");
    try {
      await setHousekeepingDetails(editing.id, priority, note);
      setEditing(null);
      rooms.reload();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const reset = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => { set(e.target.value); setPage(1); };

  return (
    <div className="flex h-full flex-col overflow-auto bg-surface-subtle">
      <div className="flex min-h-[72px] flex-shrink-0 items-center border-b bg-white px-6">
        <div>
          <h2 className="mb-1 text-ink">Housekeeping</h2>
          <p className="text-sm text-ink-muted">Where each room stands for cleaning, and what is due in or out of it today.</p>
        </div>
      </div>
      <div className="flex-1 space-y-6 overflow-auto p-6">
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input aria-label="Search rooms" placeholder="Search..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className={`${field} w-56 pl-9`} />
          </div>
          <select aria-label="Room type" value={type} onChange={reset(setType)} className={field}>
            <option value="all">All Room Types</option>
            {types.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select aria-label="Housekeeping status" value={state} onChange={reset(setState)} className={field}>
            <option value="all">All Housekeeping Status</option>
            {["Cleaning", "Cleaned", "Inspected", "Dirty", "Out of service"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select aria-label="Booking status" value={booking} onChange={reset(setBooking)} className={field}>
            <option value="all">All Booking Status</option>
            {["Check in", "In house", "Check out", "Vacant"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        {problem && <p role="alert" className="text-sm text-pill-danger-fg">{problem}</p>}

        <Pending live={rooms} what="the rooms">
          <div className="overflow-hidden rounded-lg border border-line bg-white">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {["Room number", "Room", "Housekeeping Status", "Priority", "Booking status", "Guest", "Arrival", "Note"].map((h, i) => (
                      <TableHead key={h} className={`text-ink-muted ${i === 0 ? "pl-6" : ""}`}>{h}</TableHead>
                    ))}
                    <TableHead className="w-[300px]"><span className="sr-only">Change status</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const s = stateOf(r);
                    const b = bookingOf(r);
                    return (
                      <TableRow key={r.id} className="h-[58px]">
                        <TableCell className="pl-6 text-sm text-ink">{r.number}</TableCell>
                        <TableCell className="text-sm text-ink">{r.type}</TableCell>
                        <TableCell><span className={pillClass(TONE[s])}>{s}</span></TableCell>
                        <TableCell><span className={pillClass(PRIORITY_TONE[PRIORITY[r.priority ?? "NORMAL"]])}>{PRIORITY[r.priority ?? "NORMAL"]}</span></TableCell>
                        <TableCell><span className={pillClass(BOOKING_TONE[b as keyof typeof BOOKING_TONE])}>{b}</span></TableCell>
                        <TableCell className="text-sm text-ink-muted">{r.guest ?? "-"}</TableCell>
                        <TableCell className="text-sm text-ink-muted">{r.guest ? (r.arrived ? "Arrived " + r.arrived : "In the room") : r.arriving ? r.arriving.guest + " arriving today" + (r.arriving.time ? " at " + r.arriving.time : "") : "-"}</TableCell>
                        <TableCell className="max-w-[220px] truncate text-sm text-ink-muted" title={r.note}>{r.note ?? "-"}</TableCell>
                        <TableCell className="space-x-2 whitespace-nowrap">
                          <button type="button" aria-label={`Priority and note for room ${r.number}`} onClick={() => edit(r)} className={`${field} py-1`}>Priority and note</button>
                          {r.status !== "maintenance" && (
                            <select
                              aria-label={`Set room ${r.number}`}
                              value=""
                              disabled={busy === r.id}
                              onChange={(e) => e.target.value && change(r, e.target.value as "CLEANING" | "CLEAN" | "INSPECTED")}
                              className={`${field} py-1`}
                            >
                              <option value="">Change…</option>
                              {s !== "Cleaning" && <option value="CLEANING">Cleaning started</option>}
                              {s !== "Cleaned" && <option value="CLEAN">Marked clean</option>}
                              {s !== "Inspected" && <option value="INSPECTED">Inspected</option>}
                            </select>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {rows.length === 0 && (
                    <TableRow><TableCell colSpan={8} className="py-8 text-center text-gray-500">{rooms.data.length === 0 ? "No rooms yet." : "No rooms match."}</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
          <Pagination currentPage={current} totalPages={pages} onPageChange={setPage} itemsPerPage={perPage} onItemsPerPageChange={(n) => { setPerPage(n); setPage(1); }} />
        </Pending>
      </div>
      {editing && (
        <div role="dialog" aria-modal="true" aria-label={`Room ${editing.number} priority and note`} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h3 className="mb-4 text-ink">Room {editing.number}</h3>
            <label className="mb-4 block text-sm text-ink">
              <span className="mb-1 block">Priority</span>
              <select value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)} className={`${field} w-full`}>
                <option value="">Normal</option>
                <option value="HIGH">High</option>
                <option value="LOW">Low</option>
              </select>
            </label>
            <label className="mb-4 block text-sm text-ink">
              <span className="mb-1 block">Note for whoever cleans it</span>
              <textarea value={note} maxLength={500} rows={4} onChange={(e) => setNote(e.target.value)} className={`${field} w-full`} placeholder="Guest allergic to feather pillows, VIP arriving at 2pm…" />
            </label>
            {problem && <p role="alert" className="mb-3 text-sm text-pill-danger-fg">{problem}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setEditing(null)} className={field}>Cancel</button>
              <button type="button" disabled={busy === editing.id} onClick={saveDetails} className="rounded-lg bg-ink px-4 py-2 text-sm text-white disabled:opacity-60">{busy === editing.id ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
