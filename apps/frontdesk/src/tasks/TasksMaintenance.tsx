import { useMemo, useState, type ReactNode } from "react";
import { Eye, Search } from "lucide-react";
import {
  Pending, addTaskComment, blockRoom, changeTask, createMaintenance, createTask, moveMaintenance, releaseRoomBlock, useAccount, useAssignees, useMaintenance, useRoomBlocks, useRooms, useTaskComments, useTasks,
  type MaintenanceRow, type TaskRow,
} from "../data/frontdesk";
import { Dialog } from "../ui";
import { pillClass } from "../proto/lib/status-tone";
import { Button } from "../proto/components/ui/button";
import { Pagination } from "../proto/components/Pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../proto/components/ui/table";

const bar = "rounded-lg border border-line bg-white px-3 py-2 text-sm";
const field = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
const PRIORITIES = [["low", "Low"], ["medium", "Medium"], ["high", "High"]] as const;
const TASK_STATES: TaskRow["status"][] = ["Pending", "In progress", "Done", "Cancelled"];
const TONE: Record<string, "neutral" | "info" | "success" | "danger" | "warning"> = { Pending: "neutral", "In progress": "info", Done: "success", Cancelled: "danger", "On hold": "warning" };
const ACTION_LABEL = { assign: "Assign", start: "Start", hold: "Put on hold", complete: "Complete", cancel: "Cancel" } as const;
const dayOf = (iso: string) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "-");
const priorityName = (p: string) => p[0].toUpperCase() + p.slice(1);

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm text-gray-700"><span className="mb-2 block">{label}</span>{children}</label>;
}

/** Tasks (housekeeping and guest service jobs, kept as tickets) and maintenance (work orders), of the property the desk is working in. */
export default function TasksMaintenance() {
  const [tab, setTab] = useState<"tasks" | "maintenance">("tasks");
  const account = useAccount();
  const admin = Boolean(account.data[0]?.admin);
  const me = account.data[0]?.id ?? "";
  const people = useAssignees(admin).data[0]?.people.filter((p) => p.active) ?? [];
  const assignees = people.length ? people.map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`.trim() })) : me ? [{ id: me, name: "Me" }] : [];

  return (
    <div className="flex h-full flex-col overflow-auto bg-surface-subtle">
      <div className="flex min-h-[72px] flex-shrink-0 items-center border-b bg-white px-6">
        <div>
          <h2 className="mb-1 text-ink">Tasks & Maintenance</h2>
          <p className="text-sm text-ink-muted">Housekeeping and guest service tasks, and repair jobs for the property.</p>
        </div>
      </div>
      <div className="flex-1 space-y-6 overflow-auto p-6">
        <div role="tablist" aria-label="Tasks or maintenance" className="flex gap-2 border-b border-line">
          {([["tasks", "Tasks"], ["maintenance", "Maintenance"]] as const).map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} type="button" onClick={() => setTab(key)} className={`cursor-pointer px-4 py-2 text-sm ${tab === key ? "border-b-2 border-brand text-brand" : "text-ink-muted"}`}>{label}</button>
          ))}
        </div>
        {tab === "tasks" ? <Tasks assignees={assignees} /> : <Maintenance assignees={assignees} />}
      </div>
    </div>
  );
}

type Assignee = { id: string; name: string };

function Tasks({ assignees }: { assignees: Assignee[] }) {
  const live = useTasks();
  const [query, setQuery] = useState("");
  const [assignee, setAssignee] = useState("all");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const shown = useMemo(
    () => live.data.filter((t) => (assignee === "all" || t.assigneeId === assignee) && (status === "all" || t.status === status) && (priority === "all" || t.priority === priority) && `${t.number} ${t.title} ${t.room} ${t.kind} ${t.assignee}`.toLowerCase().includes(query.trim().toLowerCase())),
    [live.data, assignee, status, priority, query],
  );
  const pages = Math.max(1, Math.ceil(shown.length / perPage));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * perPage, current * perPage);
  const reset = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => { set(e.target.value); setPage(1); };
  const named = [...new Map(live.data.filter((t) => t.assigneeId).map((t) => [t.assigneeId, t.assignee || "Someone"])).entries()];
  const change = async (t: TaskRow, input: Omit<Parameters<typeof changeTask>[0], "id">) => {
    setProblem("");
    try {
      await changeTask({ ...input, id: t.id });
      live.reload();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };
  const opened = live.data.find((t) => t.id === open) ?? null;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input aria-label="Search tasks" placeholder="Search..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className={`${bar} w-56 pl-9`} />
          </div>
          <select aria-label="Assignee" value={assignee} onChange={reset(setAssignee)} className={bar}>
            <option value="all">All Assignees</option>
            {named.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <select aria-label="Task status" value={status} onChange={reset(setStatus)} className={bar}>
            <option value="all">All Status</option>
            {TASK_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select aria-label="Task priority" value={priority} onChange={reset(setPriority)} className={bar}>
            <option value="all">All Priority</option>
            {PRIORITIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" onClick={() => setAdding(true)}>Add Task</Button>
      </div>
      {problem && <p role="alert" className="text-sm text-pill-danger-fg">{problem}</p>}
      <Pending live={live} what="the tasks">
        <div className="overflow-hidden rounded-lg border border-line bg-white">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {["Task ID", "Room", "Task name", "Task type", "Due", "Assigned to", "Priority", "Status"].map((h, i) => <TableHead key={h} className={`text-ink-muted ${i === 0 ? "pl-6" : ""}`}>{h}</TableHead>)}
                  <TableHead className="w-[60px]"><span className="sr-only">Details</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((t) => (
                  <TableRow key={t.id} className="h-[58px]">
                    <TableCell className="pl-6 text-sm text-ink">{t.number}</TableCell>
                    <TableCell className="text-sm text-ink">{t.room || "-"}</TableCell>
                    <TableCell className="text-sm text-ink">{t.title}</TableCell>
                    <TableCell className="text-sm text-ink-muted">{t.kind}</TableCell>
                    <TableCell className="text-sm text-ink">{dayOf(t.due)}</TableCell>
                    <TableCell className="text-sm text-ink">{t.assignee || "Unassigned"}</TableCell>
                    <TableCell className="text-sm text-ink">{priorityName(t.priority)}</TableCell>
                    <TableCell>
                      <select aria-label={`Status of ${t.number}`} value={t.status} onChange={(e) => change(t, { status: e.target.value as TaskRow["status"] })} className={`${pillClass(TONE[t.status])} cursor-pointer`}>
                        {TASK_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </TableCell>
                    <TableCell><button type="button" aria-label={`Details of ${t.number}`} className="cursor-pointer rounded p-1.5 hover:bg-gray-100" onClick={() => setOpen(t.id)}><Eye className="h-4 w-4 text-ink-muted" /></button></TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && <TableRow><TableCell colSpan={9} className="py-8 text-center text-gray-500">{live.data.length === 0 ? "No tasks yet." : "No tasks match."}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </div>
        <Pagination currentPage={current} totalPages={pages} onPageChange={setPage} itemsPerPage={perPage} onItemsPerPageChange={(n) => { setPerPage(n); setPage(1); }} />
      </Pending>
      {adding && <AddTask assignees={assignees} onClose={() => setAdding(false)} onDone={() => { setAdding(false); live.reload(); }} />}
      {opened && <TaskDetails task={opened} assignees={assignees} onClose={() => setOpen(null)} change={(input) => change(opened, input)} onComment={live.reload} />}
    </>
  );
}

function AddTask({ assignees, onClose, onDone }: { assignees: Assignee[]; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ title: "", kind: "Housekeeping", room: "", description: "", due: "", assignee: "", priority: "medium" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.title.trim()) return setProblem("Give the task a name.");
    setBusy(true);
    setProblem("");
    try {
      await createTask({ title: f.title, description: f.description, priority: f.priority as TaskRow["priority"], due: f.due, room: f.room, kind: f.kind, assignee: f.assignee });
      onDone();
    } catch (e) {
      setProblem((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} title="Add task">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Labelled label="Task name"><input className={field} value={f.title} maxLength={120} onChange={set("title")} /></Labelled>
        <Labelled label="Task type"><select className={field} value={f.kind} onChange={set("kind")}><option>Housekeeping</option><option>Guest Services</option></select></Labelled>
        <Labelled label="Room number"><input className={field} value={f.room} maxLength={20} onChange={set("room")} /></Labelled>
        <Labelled label="Due date"><input className={field} type="date" value={f.due} onChange={set("due")} /></Labelled>
        <Labelled label="Assign to"><select className={field} value={f.assignee} onChange={set("assignee")}><option value="">Nobody yet</option>{assignees.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Labelled>
        <Labelled label="Priority"><select className={field} value={f.priority} onChange={set("priority")}>{PRIORITIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Labelled>
      </div>
      <div className="mt-4"><Labelled label="Description"><textarea className={field} rows={3} maxLength={500} value={f.description} onChange={set("description")} /></Labelled></div>
      {problem && <p role="alert" className="mt-3 text-sm text-red-600">{problem}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" className="cursor-pointer" onClick={onClose}>Cancel</Button>
        <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy} onClick={save}>Add task</Button>
      </div>
    </Dialog>
  );
}

function TaskDetails({ task, assignees, onClose, change, onComment }: { task: TaskRow; assignees: Assignee[]; onClose: () => void; change: (input: { priority?: TaskRow["priority"]; assignee?: string }) => Promise<void>; onComment: () => void }) {
  const comments = useTaskComments(task.id);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const post = async () => {
    if (!text.trim()) return;
    setProblem("");
    try {
      await addTaskComment(task.id, text.trim());
      setText("");
      comments.reload();
      onComment();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };
  return (
    <Dialog open onClose={onClose} title={`${task.number}: ${task.title}`} description={`${task.kind}${task.room ? `, room ${task.room}` : ""}`}>
      <dl className="grid grid-cols-2 gap-4 text-sm">
        <div><dt className="mb-1 text-ink-muted">Status</dt><dd className="text-ink">{task.status}</dd></div>
        <div><dt className="mb-1 text-ink-muted">Due</dt><dd className="text-ink">{dayOf(task.due)}</dd></div>
        <div className="col-span-2"><dt className="mb-1 text-ink-muted">Description</dt><dd className="text-ink">{task.description || "-"}</dd></div>
      </dl>
      <div className="mt-4 grid grid-cols-2 gap-4">
        <Labelled label="Priority"><select className={field} value={task.priority} onChange={(e) => change({ priority: e.target.value as TaskRow["priority"] })}>{PRIORITIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Labelled>
        <Labelled label="Assigned to">
          <select className={field} value={task.assigneeId} onChange={(e) => e.target.value && change({ assignee: e.target.value })}>
            {!task.assigneeId && <option value="">Unassigned</option>}
            {task.assigneeId && !assignees.some((a) => a.id === task.assigneeId) && <option value={task.assigneeId}>{task.assignee}</option>}
            {assignees.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Labelled>
      </div>
      <h3 className="mb-2 mt-5 text-sm font-medium text-ink">Comments</h3>
      <ul className="max-h-48 space-y-2 overflow-auto text-sm">
        {comments.data.map((c) => <li key={c.id} className="rounded-lg bg-gray-50 p-3"><p className="text-ink">{c.text}</p><p className="mt-1 text-xs text-ink-muted">{c.author}, {c.date.slice(0, 10)}</p></li>)}
        {comments.data.length === 0 && !comments.loading && <li className="text-ink-muted">No comments yet.</li>}
      </ul>
      <div className="mt-3 flex gap-2">
        <input aria-label="Add a comment" className={field} placeholder="Add comment" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
        <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" onClick={post}>Post</Button>
      </div>
      {problem && <p role="alert" className="mt-3 text-sm text-red-600">{problem}</p>}
    </Dialog>
  );
}

function Maintenance({ assignees }: { assignees: Assignee[] }) {
  const live = useMaintenance();
  const blocks = useRoomBlocks();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [adding, setAdding] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const shown = useMemo(
    () => live.data.filter((m) => (status === "all" || m.status === status) && (priority === "all" || m.priority === priority) && `${m.number} ${m.title} ${m.room} ${m.assignee}`.toLowerCase().includes(query.trim().toLowerCase())),
    [live.data, status, priority, query],
  );
  const pages = Math.max(1, Math.ceil(shown.length / perPage));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * perPage, current * perPage);
  const reset = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => { set(e.target.value); setPage(1); };
  const release = async (id: string) => {
    setBusy(id);
    setProblem("");
    try {
      await releaseRoomBlock(id);
      blocks.reload();
      live.reload();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const move = async (m: MaintenanceRow, action: MaintenanceRow["actions"][number], assignee?: string) => {
    setBusy(m.id);
    setProblem("");
    try {
      await moveMaintenance(m.id, action, assignee);
      live.reload();
      if (action === "complete" || action === "cancel") blocks.reload();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input aria-label="Search maintenance" placeholder="Search..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className={`${bar} w-56 pl-9`} />
          </div>
          <select aria-label="Maintenance status" value={status} onChange={reset(setStatus)} className={bar}>
            <option value="all">All Status</option>
            {["Pending", "On hold", "In progress", "Done", "Cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select aria-label="Maintenance priority" value={priority} onChange={reset(setPriority)} className={bar}>
            <option value="all">All Priority</option>
            {PRIORITIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <span className="flex gap-2">
          <Button variant="outline" className="cursor-pointer" onClick={() => setBlocking(true)}>Block a room</Button>
          <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" onClick={() => setAdding(true)}>Add Maintenance</Button>
        </span>
      </div>
      {problem && <p role="alert" className="text-sm text-pill-danger-fg">{problem}</p>}
      <Pending live={live} what="the maintenance jobs">
        <div className="overflow-hidden rounded-lg border border-line bg-white">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {["Job", "Room", "Maintenance", "Scheduled", "Out of service", "Assigned to", "Priority", "Status"].map((h, i) => <TableHead key={h} className={`text-ink-muted ${i === 0 ? "pl-6" : ""}`}>{h}</TableHead>)}
                  <TableHead><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((m) => (
                  <TableRow key={m.id} className="h-[58px]">
                    <TableCell className="pl-6 text-sm text-ink">{m.number}</TableCell>
                    <TableCell className="text-sm text-ink">{m.room || "-"}</TableCell>
                    <TableCell className="text-sm text-ink">{m.title}{m.description && <span className="block text-xs text-ink-muted">{m.description}</span>}</TableCell>
                    <TableCell className="text-sm text-ink">{dayOf(m.scheduled)}</TableCell>
                    <TableCell className="text-sm text-ink">{m.blockFrom && m.blockTo ? `${dayOf(m.blockFrom)} to ${dayOf(m.blockTo)}` : "-"}</TableCell>
                    <TableCell className="text-sm text-ink">{m.assignee || "Unassigned"}</TableCell>
                    <TableCell className="text-sm text-ink">{priorityName(m.priority)}</TableCell>
                    <TableCell><span className={pillClass(TONE[m.status])}>{m.status}</span></TableCell>
                    <TableCell>
                      <span className="flex flex-wrap gap-1">
                        {m.actions.map((a) => a === "assign" ? (
                          <select key={a} aria-label={`Assign ${m.number}`} value="" disabled={busy === m.id || assignees.length === 0} onChange={(e) => e.target.value && move(m, "assign", e.target.value)} className={`${bar} py-1`}>
                            <option value="">Assign to…</option>
                            {assignees.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                          </select>
                        ) : <Button key={a} variant="outline" className="h-8 cursor-pointer" disabled={busy === m.id} aria-label={`${ACTION_LABEL[a]} ${m.number}`} onClick={() => move(m, a)}>{ACTION_LABEL[a]}</Button>)}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && <TableRow><TableCell colSpan={9} className="py-8 text-center text-gray-500">{live.data.length === 0 ? "No maintenance jobs yet." : "No jobs match."}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </div>
        <Pagination currentPage={current} totalPages={pages} onPageChange={setPage} itemsPerPage={perPage} onItemsPerPageChange={(n) => { setPerPage(n); setPage(1); }} />
      </Pending>
      <section aria-label="Rooms out of service" className="mt-6">
        <h3 className="mb-2 text-ink">Rooms out of service</h3>
        <p className="mb-3 text-sm text-ink-muted">A room here can't be booked for those nights, and the desk can't put a guest in it. The room is back on the day shown.</p>
        <Pending live={blocks} what="the rooms out of service">
          {blocks.data.length === 0 ? (
            <p className="text-sm text-ink-muted">No room is out of service.</p>
          ) : (
            <ul className="divide-y rounded-lg border border-line bg-white">
              {blocks.data.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span>
                    <b className="text-ink">{b.room}</b> · {dayOf(b.from)} to {dayOf(b.to)}
                    <span className="block text-ink-muted">{b.reason}{b.notes ? ` · ${b.notes}` : ""}{b.workOrderId ? " · from a maintenance job" : ""}</span>
                  </span>
                  <Button variant="outline" className="h-8 cursor-pointer" disabled={busy === b.id} aria-label={`Put room ${b.room} back in service`} onClick={() => release(b.id)}>Put back in service</Button>
                </li>
              ))}
            </ul>
          )}
        </Pending>
      </section>
      {adding && <AddMaintenance assignees={assignees} onClose={() => setAdding(false)} onDone={(warning) => { setAdding(false); if (warning) setProblem(warning); live.reload(); blocks.reload(); }} />}
      {blocking && <BlockRoom onClose={() => setBlocking(false)} onDone={() => { setBlocking(false); blocks.reload(); live.reload(); }} />}
    </>
  );
}

function AddMaintenance({ assignees, onClose, onDone }: { assignees: Assignee[]; onClose: () => void; onDone: (warning?: string) => void }) {
  const rooms = useRooms().data;
  const [f, setF] = useState({ title: "", room: "", description: "", scheduled: "", assignee: "", priority: "medium", blockFrom: "", blockTo: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.title.trim()) return setProblem("Say what needs doing.");
    if ((f.blockFrom || f.blockTo) && (!f.room || !f.blockFrom || !f.blockTo || f.blockTo <= f.blockFrom)) return setProblem("To take the room out of service, choose the room, the day it goes out and a later day it is back.");
    setBusy(true);
    setProblem("");
    try {
      const made = await createMaintenance({ title: f.title, description: f.description, priority: f.priority as TaskRow["priority"], room: f.room, scheduled: f.scheduled, assignee: f.assignee, ...(f.blockFrom && f.blockTo && { blockFrom: f.blockFrom, blockTo: f.blockTo }) });
      onDone(made.warning);
    } catch (e) {
      setProblem((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} title="Add maintenance" description="A repair job for a room or the property. Give dates below to keep the room out of service while it is done; leave them empty and the room stays bookable.">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Labelled label="What needs doing"><input className={field} value={f.title} maxLength={120} onChange={set("title")} /></Labelled>
        <Labelled label="Room"><select className={field} value={f.room} onChange={set("room")}><option value="">Whole property</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.number}</option>)}</select></Labelled>
        <Labelled label="Scheduled for"><input className={field} type="date" value={f.scheduled} onChange={set("scheduled")} /></Labelled>
        <Labelled label="Assign to"><select className={field} value={f.assignee} onChange={set("assignee")}><option value="">Nobody yet</option>{assignees.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Labelled>
        <Labelled label="Priority"><select className={field} value={f.priority} onChange={set("priority")}>{PRIORITIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Labelled>
        <Labelled label="Out of service from"><input className={field} type="date" disabled={!f.room} value={f.blockFrom} onChange={set("blockFrom")} /></Labelled>
        <Labelled label="Back in service on"><input className={field} type="date" disabled={!f.room} min={f.blockFrom || undefined} value={f.blockTo} onChange={set("blockTo")} /></Labelled>
      </div>
      <div className="mt-4"><Labelled label="Description"><textarea className={field} rows={3} maxLength={1000} value={f.description} onChange={set("description")} /></Labelled></div>
      {problem && <p role="alert" className="mt-3 text-sm text-red-600">{problem}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" className="cursor-pointer" onClick={onClose}>Cancel</Button>
        <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy} onClick={save}>Add maintenance</Button>
      </div>
    </Dialog>
  );
}

/** Takes a room out of service between two dates for a reason of its own, with no job behind it. */
function BlockRoom({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const rooms = useRooms().data;
  const [f, setF] = useState({ room: "", from: "", to: "", reason: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    if (!f.room || !f.from || !f.to || f.to <= f.from || !f.reason.trim()) return setProblem("Choose the room, the day it goes out of service and a later day it is back, and give a reason.");
    setBusy(true);
    setProblem("");
    try {
      await blockRoom({ room: f.room, from: f.from, to: f.to, reason: f.reason, ...(f.notes.trim() && { notes: f.notes }) });
      onDone();
    } catch (e) {
      setProblem((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} title="Block a room" description="Take a room out of service between two dates. It can't be booked for those nights, and a night with a guest in it can't be blocked.">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Labelled label="Room"><select className={field} value={f.room} onChange={set("room")}><option value="">Choose a room</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.number}</option>)}</select></Labelled>
        <Labelled label="Reason"><input className={field} value={f.reason} maxLength={200} onChange={set("reason")} /></Labelled>
        <Labelled label="Out of service from"><input className={field} type="date" value={f.from} onChange={set("from")} /></Labelled>
        <Labelled label="Back in service on"><input className={field} type="date" min={f.from || undefined} value={f.to} onChange={set("to")} /></Labelled>
      </div>
      <div className="mt-4"><Labelled label="Notes"><textarea className={field} rows={3} maxLength={500} value={f.notes} onChange={set("notes")} /></Labelled></div>
      {problem && <p role="alert" className="mt-3 text-sm text-red-600">{problem}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" className="cursor-pointer" onClick={onClose}>Cancel</Button>
        <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy} onClick={save}>Block room</Button>
      </div>
    </Dialog>
  );
}
