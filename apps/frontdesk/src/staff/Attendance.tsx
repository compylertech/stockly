import { useMemo, useState } from "react";
import { Eye, Search } from "lucide-react";
import { Pending, clockStaff, useAccount, useAttendance, type AttendanceRow } from "../data/frontdesk";
import { Dialog } from "../ui";
import { pillClass } from "../proto/lib/status-tone";
import { Button } from "../proto/components/ui/button";
import { Pagination } from "../proto/components/Pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../proto/components/ui/table";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86_400_000));
const field = "rounded-lg border border-line bg-white px-3 py-2 text-sm";
const TONE: Record<string, "success" | "neutral" | "warning" | "danger"> = { Working: "success", "Check Out": "neutral", "Not closed": "warning", Late: "warning", Absent: "danger" };

/** Who was at work and when, from the HR attendance records, with a way to clock yourself, or someone still working, in and out. */
export default function Attendance() {
  const [from, setFrom] = useState(daysAgo(6));
  const [to, setTo] = useState(iso(new Date()));
  const live = useAttendance(from, to);
  const account = useAccount();
  const me = account.data[0]?.id;
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [open, setOpen] = useState<AttendanceRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");

  const roles = useMemo(() => [...new Set(live.data.map((r) => r.role).filter(Boolean))].sort(), [live.data]);
  const shown = useMemo(
    () =>
      live.data.filter(
        (r) =>
          (role === "all" || r.role === role) &&
          (status === "all" || r.status === status) &&
          `${r.name} ${r.email} ${r.staffId} ${r.role}`.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [live.data, role, status, query],
  );
  const pages = Math.max(1, Math.ceil(shown.length / perPage));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * perPage, current * perPage);
  const working = live.data.some((r) => r.userId === me && r.status === "Working");

  const clock = async (action: "in" | "out", user: string | undefined, done: string) => {
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      await clockStaff(action, user);
      setNotice(done);
      live.reload();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-auto bg-surface-subtle">
      <div className="flex-1 space-y-6 overflow-auto p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
              <input aria-label="Search attendance" placeholder="Search..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className={`${field} w-56 pl-9`} />
            </div>
            <select aria-label="Role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className={field}>
              <option value="all">All Roles</option>
              {roles.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={field}>
              <option value="all">All Status</option>
              {["Working", "Not closed", "Check Out", "Late", "Absent", "On leave"].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <label className="text-sm text-ink-muted">From <input type="date" aria-label="From" value={from} max={to} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className={field} /></label>
            <label className="text-sm text-ink-muted">To <input type="date" aria-label="To" value={to} min={from} onChange={(e) => { setTo(e.target.value); setPage(1); }} className={field} /></label>
          </div>
          <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy || !me} onClick={() => clock(working ? "out" : "in", undefined, working ? "You are clocked out." : "You are clocked in.")}>
            {working ? "Clock me out" : "Clock me in"}
          </Button>
        </div>
        {notice && <p role="status" className="text-sm text-brand">{notice}</p>}
        {problem && <p role="alert" className="text-sm text-pill-danger-fg">{problem}</p>}

        <Pending live={live} what="the attendance">
          <div className="overflow-hidden rounded-lg border border-line bg-white">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {["Staff ID", "Staff Name", "Role", "Date", "Check in", "Check out", "Stay Time", "Status"].map((h, i) => (
                      <TableHead key={h} className={`text-ink-muted ${i === 0 ? "pl-6" : ""}`}>{h}</TableHead>
                    ))}
                    <TableHead className="w-[90px]"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id} className="h-[58px]">
                      <TableCell className="pl-6 text-sm text-ink">{r.staffId}</TableCell>
                      <TableCell className="text-sm text-ink">{r.name}</TableCell>
                      <TableCell className="text-sm text-ink">{r.role || "-"}</TableCell>
                      <TableCell className="text-sm text-ink">{r.date}</TableCell>
                      <TableCell className="text-sm text-ink">{r.checkIn}</TableCell>
                      <TableCell className="text-sm text-ink">{r.checkOut}</TableCell>
                      <TableCell className="text-sm text-ink">{r.stayTime}</TableCell>
                      <TableCell><span className={pillClass(TONE[r.status] ?? "neutral")}>{r.status}</span></TableCell>
                      <TableCell>
                        <span className="flex items-center gap-1">
                          {r.status === "Working" && r.userId !== me && (
                            <Button variant="outline" className="h-8 cursor-pointer" disabled={busy} aria-label={`Clock out ${r.name}`} onClick={() => clock("out", r.userId, `${r.name} is clocked out.`)}>Clock out</Button>
                          )}
                          <button type="button" aria-label={`Details of ${r.name} on ${r.date}`} className="cursor-pointer rounded p-1.5 hover:bg-gray-100" onClick={() => setOpen(r)}><Eye className="h-4 w-4 text-ink-muted" /></button>
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                  {rows.length === 0 && (
                    <TableRow><TableCell colSpan={9} className="py-8 text-center text-gray-500">{live.data.length === 0 ? "No attendance was recorded in these days." : "No records match."}</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
          <Pagination currentPage={current} totalPages={pages} onPageChange={setPage} itemsPerPage={perPage} onItemsPerPageChange={(n) => { setPerPage(n); setPage(1); }} />
        </Pending>
      </div>

      <Dialog open={open !== null} onClose={() => setOpen(null)} title="Attendance details">
        {open && (
          <div className="space-y-5 text-sm">
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <p className="text-base font-medium text-ink">{open.name}</p>
                <p className="text-ink-muted">{open.email || "-"}</p>
              </div>
              <span className={pillClass(TONE[open.status] ?? "neutral")}>{open.status}</span>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              <div><dt className="mb-1 text-ink-muted">Role</dt><dd className="text-ink">{open.role || "-"}</dd></div>
              <div><dt className="mb-1 text-ink-muted">Date</dt><dd className="text-ink">{open.date}</dd></div>
              <div><dt className="mb-1 text-ink-muted">Check in</dt><dd className="text-ink">{open.checkIn}</dd></div>
              <div><dt className="mb-1 text-ink-muted">Check out</dt><dd className="text-ink">{open.checkOut}</dd></div>
              <div><dt className="mb-1 text-ink-muted">Stay time</dt><dd className="text-ink">{open.stayTime}</dd></div>
              <div><dt className="mb-1 text-ink-muted">Recorded by</dt><dd className="text-ink">{open.source || "-"}</dd></div>
              <div className="col-span-2"><dt className="mb-1 text-ink-muted">Notes</dt><dd className="text-ink">{open.notes || "-"}</dd></div>
            </div>
            {open.status === "Working" && (
              <div className="flex justify-end border-t border-line pt-4">
                <Button
                  variant="outline"
                  className="cursor-pointer"
                  disabled={busy}
                  onClick={async () => {
                    await clock("out", open.userId === me ? undefined : open.userId, `${open.userId === me ? "You are" : `${open.name} is`} clocked out.`);
                    setOpen(null);
                  }}
                >
                  Clock out
                </Button>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
