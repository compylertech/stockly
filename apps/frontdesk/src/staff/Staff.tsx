import { useMemo, useState } from "react";
import { Pencil, Search } from "lucide-react";
import { Pending, saveStaffProfile, useAccount, useStaffDirectory, type StaffPerson } from "../data/frontdesk";
import { Dialog } from "../ui";
import { Link } from "../compat/router";
import { pillClass } from "../proto/lib/status-tone";
import { Button } from "../proto/components/ui/button";
import { Pagination } from "../proto/components/Pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../proto/components/ui/table";

const field = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
const bar = "rounded-lg border border-line bg-white px-3 py-2 text-sm";
const TYPES = [["FULL_TIME", "Full time"], ["PART_TIME", "Part time"], ["CONTRACT", "Contract"], ["INTERN", "Intern"], ["TEMPORARY", "Temporary"]];
const STATUSES = [["ACTIVE", "Active"], ["ON_LEAVE", "On leave"], ["SUSPENDED", "Suspended"], ["TERMINATED", "Terminated"]];
const TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = { ACTIVE: "success", ON_LEAVE: "warning", SUSPENDED: "warning", TERMINATED: "danger" };

/** The hotel's staff with what HR holds on each. Who may sign in is the Users tab's; this is the person's job. */
export default function Staff() {
  const live = useStaffDirectory();
  const account = useAccount();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [editing, setEditing] = useState<StaffPerson | null>(null);
  const [notice, setNotice] = useState("");
  const directory = live.data[0];
  const people = directory?.people ?? [];
  const shown = useMemo(
    () =>
      people.filter(
        (p) =>
          (department === "all" || p.departmentId === department) &&
          (status === "all" || (status === "none" ? !p.profileId : p.status === status)) &&
          `${p.name} ${p.email} ${p.staffId} ${p.role} ${p.jobTitle}`.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [people, department, status, query],
  );
  const pages = Math.max(1, Math.ceil(shown.length / perPage));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * perPage, current * perPage);
  const can = Boolean(account.data[0]?.admin || account.data[0]?.manager);

  return (
    <div className="flex h-full flex-col overflow-auto bg-surface-subtle">
      <div className="flex-1 space-y-6 overflow-auto p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
              <input aria-label="Search staff" placeholder="Search..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className={`${bar} w-56 pl-9`} />
            </div>
            <select aria-label="Department" value={department} onChange={(e) => { setDepartment(e.target.value); setPage(1); }} className={bar}>
              <option value="all">All Departments</option>
              {directory?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={bar}>
              <option value="all">All Status</option>
              {STATUSES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              <option value="none">No HR details yet</option>
            </select>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-sm text-ink-muted">Who may sign in is set in Organisation Settings.</p>
            {account.data[0]?.admin && <Link to="/organisation-settings" className="inline-flex h-9 items-center rounded-md bg-brand px-4 text-sm text-white hover:bg-brand/90">Invite Staff</Link>}
          </div>
        </div>
        {notice && <p role="status" className="text-sm text-brand">{notice}</p>}

        <Pending live={live} what="the staff">
          <div className="overflow-hidden rounded-lg border border-line bg-white">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {["Staff ID", "Staff Name", "Email Address", "Role", "Department", "Job title", "Hire Date", "Status"].map((h, i) => (
                      <TableHead key={h} className={`text-ink-muted ${i === 0 ? "pl-6" : ""}`}>{h}</TableHead>
                    ))}
                    <TableHead className="w-[60px]"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => (
                    <TableRow key={p.userId} className="h-[58px]">
                      <TableCell className="pl-6 text-sm text-ink">{p.staffId}</TableCell>
                      <TableCell className="text-sm text-ink">{p.name}{!p.signIn && <span className="block text-xs text-ink-muted">Switched off</span>}</TableCell>
                      <TableCell className="text-sm text-ink">{p.email}</TableCell>
                      <TableCell className="text-sm text-ink">{p.role || "-"}</TableCell>
                      <TableCell className="text-sm text-ink">{p.department || "-"}</TableCell>
                      <TableCell className="text-sm text-ink">{p.jobTitle || "-"}</TableCell>
                      <TableCell className="text-sm text-ink">{p.hired}</TableCell>
                      <TableCell><span className={pillClass(TONE[p.status] ?? "neutral")}>{p.statusName}</span></TableCell>
                      <TableCell>
                        {can && <button type="button" aria-label={`Edit ${p.name}`} className="cursor-pointer rounded p-1.5 hover:bg-gray-100" onClick={() => { setEditing(p); setNotice(""); }}><Pencil className="h-4 w-4 text-ink-muted" /></button>}
                      </TableCell>
                    </TableRow>
                  ))}
                  {rows.length === 0 && <TableRow><TableCell colSpan={9} className="py-8 text-center text-gray-500">No staff match.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          </div>
          <Pagination currentPage={current} totalPages={pages} onPageChange={setPage} itemsPerPage={perPage} onItemsPerPageChange={(n) => { setPerPage(n); setPage(1); }} />
        </Pending>
      </div>
      {editing && directory && (
        <Edit person={editing} departments={directory.departments} onClose={() => setEditing(null)} onSaved={(text) => { setEditing(null); setNotice(text); live.reload(); }} />
      )}
    </div>
  );
}

function Edit({ person, departments, onClose, onSaved }: { person: StaffPerson; departments: { id: string; name: string }[]; onClose: () => void; onSaved: (text: string) => void }) {
  const [department, setDepartment] = useState(person.departmentId);
  const [jobTitle, setJobTitle] = useState(person.jobTitle);
  const [type, setType] = useState(person.type);
  const [status, setStatus] = useState(person.status || "ACTIVE");
  const [hireDate, setHireDate] = useState(person.hireDate);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const save = async () => {
    setBusy(true);
    setProblem("");
    try {
      await saveStaffProfile({ user: person.userId, profile: person.profileId || undefined, department, jobTitle, type, status, hireDate });
      onSaved(`${person.name}'s details are saved.`);
    } catch (e) {
      setProblem((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} title={`Edit ${person.name}`} description={person.profileId ? "Their HR details." : "HR has no details on them yet; saving makes them."}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Department</span>
          <select className={field} value={department} onChange={(e) => setDepartment(e.target.value)}>
            <option value="">{person.departmentId ? "" : "Not set"}</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Job title</span><input className={field} value={jobTitle} maxLength={150} onChange={(e) => setJobTitle(e.target.value)} /></label>
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Kind of work</span>
          <select className={field} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">{person.type ? "" : "Not set"}</option>
            {TYPES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Status</span>
          <select className={field} value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Hire date</span><input className={field} type="date" value={hireDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setHireDate(e.target.value)} /></label>
      </div>
      <p className="mt-3 text-xs text-gray-500">A department, job title or hire date once set can be changed but not cleared here.</p>
      {problem && <p role="alert" className="mt-3 text-sm text-red-600">{problem}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" className="cursor-pointer" onClick={onClose}>Cancel</Button>
        <Button className="cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy} onClick={save}>Save</Button>
      </div>
    </Dialog>
  );
}
