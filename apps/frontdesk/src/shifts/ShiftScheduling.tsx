import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { Pending, addShifts, changeShift, removeShift, useAccount, useShifts, type ShiftKind, type ShiftRoster } from "../data/frontdesk";
import { Dialog } from "../ui";
import { Button } from "../proto/components/ui/button";

const bar = "rounded-lg border border-line bg-white px-3 py-2 text-sm";
const field = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
const KINDS: ShiftKind[] = ["Morning", "Afternoon", "Evening"];
const USUAL: Record<ShiftKind, string> = { Morning: "07:00 - 15:00", Afternoon: "15:00 - 23:00", Evening: "23:00 - 07:00" };
const COLOUR: Record<ShiftKind, string> = { Morning: "bg-[#c0d5ff]", Afternoon: "bg-[#ffd5c0]", Evening: "bg-[#c2f5da]" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
type Shift = ShiftRoster["shifts"][number];

/** The month's roster: each person's shifts by day, added over a run of days and changed or removed from the day's cell. */
export default function ShiftScheduling() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const days = new Date(year, month + 1, 0).getDate();
  const from = iso(year, month, 1);
  const to = iso(year, month, days);
  const live = useShifts(from, to);
  const account = useAccount().data[0];
  const admin = Boolean(account?.admin || account?.manager);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [adding, setAdding] = useState<{ user: string; day: string } | null>(null);
  const [editing, setEditing] = useState<Shift | null>(null);
  const roster = live.data[0];
  const people = roster?.people ?? [];
  const roles = useMemo(() => [...new Set(people.map((p) => p.role).filter(Boolean))].sort(), [people]);
  const shown = people.filter((p) => (role === "all" || p.role === role) && `${p.name} ${p.role}`.toLowerCase().includes(query.trim().toLowerCase()));
  const byCell = useMemo(() => {
    const m = new Map<string, Shift[]>();
    for (const s of roster?.shifts ?? []) m.set(`${s.userId}|${s.date}`, [...(m.get(`${s.userId}|${s.date}`) ?? []), s]);
    return m;
  }, [roster]);
  const step = (n: number) => {
    const d = new Date(year, month + n, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };
  const personName = (id: string) => people.find((p) => p.id === id)?.name ?? "";

  return (
    <div className="flex h-full flex-col overflow-auto bg-surface-subtle">
      <div className="flex min-h-[72px] flex-shrink-0 items-center justify-between gap-4 border-b bg-white px-6">
        <div>
          <h2 className="mb-1 text-ink">Shift Scheduling</h2>
          <p className="text-sm text-ink-muted">Who is planned to work which shift, day by day.</p>
        </div>
        {admin && <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" onClick={() => setAdding({ user: "", day: from })}><Plus className="mr-2 h-4 w-4" />Add Shift</Button>}
      </div>
      <div className="flex-1 space-y-4 overflow-auto p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input aria-label="Search staff" placeholder="Search..." value={query} onChange={(e) => setQuery(e.target.value)} className={`${bar} w-56 pl-9`} />
          </div>
          <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className={bar}>
            <option value="all">All Staff</option>
            {roles.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" aria-label="Previous month" className="cursor-pointer rounded border border-line bg-white p-2" onClick={() => step(-1)}><ChevronLeft className="h-4 w-4" /></button>
            <span aria-live="polite" className="min-w-[140px] text-center text-sm text-ink">{MONTHS[month]} {year}</span>
            <button type="button" aria-label="Next month" className="cursor-pointer rounded border border-line bg-white p-2" onClick={() => step(1)}><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="flex gap-3 text-xs text-ink-muted">{KINDS.map((k) => <span key={k} className="flex items-center gap-1"><span className={`inline-block h-3 w-3 rounded ${COLOUR[k]}`} />{k}</span>)}</div>

        <Pending live={live} what="the roster">
          <div className="overflow-x-auto rounded-lg border border-line bg-white">
            <table className="border-collapse text-sm" style={{ minWidth: 200 + days * 110 }}>
              <thead>
                <tr className="bg-surface-subtle">
                  <th scope="col" className="sticky left-0 z-10 w-[200px] border-b border-r border-line bg-surface-subtle p-3 text-left text-xs font-normal text-ink">STAFF LIST</th>
                  {Array.from({ length: days }, (_, i) => {
                    const d = new Date(year, month, i + 1);
                    return <th key={i} scope="col" className="w-[110px] border-b border-r border-line p-2 text-center text-xs font-normal text-ink-muted">{String(i + 1).padStart(2, "0")} {d.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase()}</th>;
                  })}
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id}>
                    <th scope="row" className="sticky left-0 z-10 border-b border-r border-line bg-white p-3 text-left font-normal"><span className="block text-ink">{p.name}</span><span className="block text-xs text-ink-muted">{p.role}</span></th>
                    {Array.from({ length: days }, (_, i) => {
                      const day = iso(year, month, i + 1);
                      const here = byCell.get(`${p.id}|${day}`) ?? [];
                      return (
                        <td key={i} className="h-[72px] border-b border-r border-line p-1 align-top">
                          {here.map((s) => (
                            <button key={s.id} type="button" disabled={!admin} aria-label={`${s.kind} shift of ${p.name} on ${day}`} onClick={() => setEditing(s)} className={`mb-1 w-full rounded p-1 text-center text-xs text-ink ${COLOUR[s.kind]} ${admin ? "cursor-pointer hover:opacity-90" : ""}`}>
                              {s.kind}<span className="block text-[11px] uppercase text-ink-muted">{s.start} - {s.end}</span>
                            </button>
                          ))}
                          {here.length === 0 && (admin
                            ? <button type="button" aria-label={`Add a shift for ${p.name} on ${day}`} onClick={() => setAdding({ user: p.id, day })} className="h-full min-h-[56px] w-full cursor-pointer text-xs text-ink-muted hover:bg-gray-50">No shift</button>
                            : <span className="block pt-4 text-center text-xs text-ink-muted">No shift</span>)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {shown.length === 0 && <tr><td colSpan={days + 1} className="py-8 text-center text-gray-500">{people.length === 0 ? "No staff yet." : "No staff match."}</td></tr>}
              </tbody>
            </table>
          </div>
        </Pending>
      </div>
      {adding && roster && <AddShift people={roster.people} start={adding} onClose={() => setAdding(null)} onDone={() => { setAdding(null); live.reload(); }} />}
      {editing && <EditShift shift={editing} who={personName(editing.userId)} onClose={() => setEditing(null)} onDone={() => { setEditing(null); live.reload(); }} />}
    </div>
  );
}

const Labelled = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="block text-sm text-gray-700"><span className="mb-2 block">{label}</span>{children}</label>;

function Hours({ kind, start, end, setStart, setEnd }: { kind: ShiftKind; start: string; end: string; setStart: (v: string) => void; setEnd: (v: string) => void }) {
  return (
    <div className="md:col-span-2">
      <div className="grid grid-cols-2 gap-4">
        <Labelled label="Starts"><input className={field} type="time" value={start} onChange={(e) => setStart(e.target.value)} /></Labelled>
        <Labelled label="Ends"><input className={field} type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></Labelled>
      </div>
      <p className="mt-1 text-xs text-gray-500">Leave both empty for the usual hours ({USUAL[kind]}). An end before the start runs past midnight.</p>
    </div>
  );
}

function AddShift({ people, start, onClose, onDone }: { people: ShiftRoster["people"]; start: { user: string; day: string }; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ user: start.user, from: start.day, to: start.day, kind: "Morning" as ShiftKind, start: "", end: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [told, setTold] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.user) return setProblem("Choose who is working.");
    if (f.to < f.from) return setProblem("The last day can't be before the first.");
    setBusy(true);
    setProblem("");
    try {
      const done = await addShifts({ user: f.user, from: f.from, to: f.to, kind: f.kind, ...(f.start && { start: f.start }), ...(f.end && { end: f.end }), notes: f.notes });
      if (done.skipped > 0) {
        setTold(`${done.added} added; ${done.skipped} already had this shift.`);
        setBusy(false);
        return;
      }
      onDone();
    } catch (e) {
      setProblem((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={told ? onDone : onClose} title="Add shift">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Labelled label="Staff"><select className={field} value={f.user} onChange={set("user")}><option value="">Choose…</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Labelled>
        <Labelled label="Shift"><select className={field} value={f.kind} onChange={set("kind")}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></Labelled>
        <Labelled label="From"><input className={field} type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value, to: f.to < e.target.value ? e.target.value : f.to })} /></Labelled>
        <Labelled label="To"><input className={field} type="date" value={f.to} min={f.from} onChange={set("to")} /></Labelled>
        <Hours kind={f.kind} start={f.start} end={f.end} setStart={(v) => setF({ ...f, start: v })} setEnd={(v) => setF({ ...f, end: v })} />
        <div className="md:col-span-2"><Labelled label="Note"><input className={field} maxLength={255} value={f.notes} onChange={set("notes")} /></Labelled></div>
      </div>
      {problem && <p role="alert" className="mt-3 text-sm text-red-600">{problem}</p>}
      {told && <p role="status" className="mt-3 text-sm text-brand">{told}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" className="cursor-pointer" onClick={told ? onDone : onClose}>{told ? "Close" : "Cancel"}</Button>
        {!told && <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy} onClick={save}>Add shift</Button>}
      </div>
    </Dialog>
  );
}

function EditShift({ shift, who, onClose, onDone }: { shift: Shift; who: string; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ kind: shift.kind, start: shift.start, end: shift.end, notes: shift.notes });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setProblem("");
    try {
      await work();
      onDone();
    } catch (e) {
      setProblem((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} title={`${who}, ${shift.date}`}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Labelled label="Shift"><select className={field} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ShiftKind })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></Labelled>
        <div />
        <Hours kind={f.kind} start={f.start} end={f.end} setStart={(v) => setF({ ...f, start: v })} setEnd={(v) => setF({ ...f, end: v })} />
        <div className="md:col-span-2"><Labelled label="Note"><input className={field} maxLength={255} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Labelled></div>
      </div>
      {problem && <p role="alert" className="mt-3 text-sm text-red-600">{problem}</p>}
      <div className="mt-4 flex justify-between gap-2">
        <Button variant="outline" className="cursor-pointer text-red-600" disabled={busy} onClick={() => run(() => removeShift(shift.id))}>Remove shift</Button>
        <span className="flex gap-2">
          <Button variant="outline" className="cursor-pointer" onClick={onClose}>Cancel</Button>
          <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy} onClick={() => run(() => changeShift({ id: shift.id, kind: f.kind, ...(f.start && { start: f.start }), ...(f.end && { end: f.end }), notes: f.notes }))}>Save</Button>
        </span>
      </div>
    </Dialog>
  );
}
