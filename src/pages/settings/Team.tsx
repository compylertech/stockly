import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, Button, Checkbox, Dialog, Field, FormError, Input, Pager, Pill, Select, cx, usePaged } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { PERMISSIONS, activeUsers, roleOf, type User } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { isDemoWorkspace } from "../../templates";

export function Team() {
  const { s, me, a, can } = useWs();
  const run = useRun();
  const navigate = useNavigate();
  const readOnly = !can("settings.manage");
  const demo = isDemoWorkspace(s.cfg.id);
  const [editing, setEditing] = useState<User | "new" | null>(null);
  const [showAll, setShowAll] = useState(false);
  const people = showAll ? s.users : activeUsers(s);
  const { rows, pager } = usePaged(people, "main", showAll);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <Checkbox checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
          Show people without access
        </label>
        {!readOnly && (
          <Button variant="success" onClick={() => setEditing("new")}>
            <Plus className="h-4 w-4" /> Add staff
          </Button>
        )}
      </div>
      <ul className="divide-y divide-border rounded-lg border border-border">
        {rows.map((u) => {
          const active = u.active !== false;
          const role = roleOf(s, u.role);
          return (
            <li key={u.id} className={cx("flex flex-wrap items-center gap-4 px-4 py-3", !active && "opacity-60")}>
              <Avatar name={u.name} size={36} />
              <div className="min-w-40 flex-1">
                <div className="text-sm font-medium">
                  {u.name}
                  {u.id === me.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {u.dept}
                  {u.email ? ` · ${u.email}` : ""}
                </div>
              </div>
              {active ? (
                <Pill tone={role.lead ? "info" : "neutral"} dot={false}>
                  {role.label}
                </Pill>
              ) : (
                <Pill tone="neutral">No access</Pill>
              )}
              {/* Only administrators may edit or remove access, and switch user in a demo. */}
              {!readOnly && (
                <div className="flex flex-wrap gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(u)}>
                    Edit
                  </Button>
                  {u.id !== me.id && (
                    <Button size="sm" variant="ghost" onClick={() => run(a.setUserActive(u.id, !active))}>
                      {active ? "Remove access" : "Restore access"}
                    </Button>
                  )}
                  {demo && u.id !== me.id && active && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (run(a.switchUser(u.id))) navigate("/app/dashboard");
                      }}
                    >
                      Switch to
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Pager {...pager} noun="people" className="rounded-lg border" />
      {editing && <StaffDialog user={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function StaffDialog({ user, onClose }: { user?: User; onClose: () => void }) {
  const { s, a, toast, L } = useWs();
  const departments = [...new Set([...s.cfg.departments, ...s.users.map((u) => u.dept)])];
  const [form, setForm] = useState({
    name: user?.name ?? "",
    role: user?.role ?? s.cfg.roles[0].key,
    dept: user?.dept ?? s.cfg.departments[0],
    email: user?.email ?? "",
  });
  const [error, setError] = useState("");
  const role = roleOf(s, form.role);
  const department = L.department.toLowerCase();

  return (
    <Dialog
      open
      onClose={onClose}
      title={user ? `Edit ${user.name}` : "Add staff"}
      description="Each person signs in with their own account. Their role decides what they can see and change."
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const result = a.saveUser({ id: user?.id, ...form });
          if (!result.ok) return setError(result.msg);
          toast(result.msg);
          onClose();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="staff-name">
            <Input id="staff-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </Field>
          <Field label="Email" htmlFor="staff-email" hint="For sign-in invitations in production">
            <Input id="staff-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="Role" htmlFor="staff-role">
            <Select id="staff-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {s.cfg.roles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={L.department}
            htmlFor="staff-dept"
            hint={role.perms.includes("stock.all_depts") ? `This role works across every ${department}.` : `Stock actions are limited to this ${department}.`}
          >
            <Select id="staff-dept" value={form.dept} onChange={(e) => setForm({ ...form, dept: e.target.value })}>
              {departments.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="rounded-lg border border-border bg-[#FCFCFD] p-3 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{role.label} can:</span> {role.perms.map((p) => PERMISSIONS[p].toLowerCase()).join(", ") || "view only"}
          .
        </div>
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{user ? "Save" : "Add staff"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
