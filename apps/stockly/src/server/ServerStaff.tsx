// Who works in this organisation. Adding someone emails them a link to choose their password.
import { Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Avatar, Button, Checkbox, Dialog, Field, FormError, Input, Notice, Pager, Pill, Section, Select, usePaged } from "../components/ui";
import { AppLayout } from "../layouts/AppLayout";
import { useStore, useWs } from "../lib/store";
import { server, type Invitation, type ServerError, type Staff } from "./api";

export function ServerStaff() {
  const { s, me, toast } = useWs();
  const { departmentIds } = useStore();
  const [staff, setStaff] = useState<Staff | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const { rows, pager } = usePaged(staff?.people ?? [], "main");

  const load = useCallback(
    () =>
      server
        .staff()
        .then(setStaff)
        .catch((e: ServerError) => setError(e.message)),
    [],
  );
  useEffect(() => void load(), [load]);

  const departmentName = (id: string | null) => Object.entries(departmentIds).find(([, value]) => value === id)?.[0];
  const stores = (ids: string[]) =>
    s.cfg.locations
      .filter((l) => ids.includes(l.id))
      .map((l) => l.name)
      .join(", ");

  return (
    <AppLayout title="Staff" eyebrow={s.cfg.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="max-w-xl text-sm text-muted-foreground">
            Adding someone creates their HR record and sign-in. Their role decides what they may do; their stores decide what they see.
          </p>
          <Button variant="success" disabled={!staff} onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Add staff
          </Button>
        </div>
        {error && <Notice tone="warning">{error}</Notice>}
        <Section title="People" sub={staff ? `${staff.people.length} with a Stockly role` : "Loading…"}>
          <ul className="divide-y divide-border">
            {rows.map((p) => (
              <li key={p.userId} aria-label={p.name} className="flex flex-wrap items-center gap-4 py-3">
                <Avatar name={p.name} size={36} />
                <div className="min-w-48 flex-1">
                  <div className="text-sm font-medium">
                    {p.name}
                    {p.userId === me.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {[p.email, p.jobTitle, departmentName(p.departmentId), stores(p.storeIds)].filter(Boolean).join(" · ")}
                  </div>
                </div>
                {/* From the HR record. */}
                {!p.employmentStatus ? (
                  <Pill tone="warning">No HR record</Pill>
                ) : (
                  p.employmentStatus !== "ACTIVE" && <Pill tone="warning">{p.employmentStatus.replace("_", " ").toLowerCase()}</Pill>
                )}
                <Pill tone="neutral" dot={false}>
                  {staff!.roles.find((r) => r.key === p.roleKey)?.label ?? p.roleKey}
                </Pill>
                {p.userId !== me.id && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Send ${p.name} a password link`}
                    onClick={() =>
                      server
                        .sendLink(p.email)
                        .then(() => toast(`A password link is on its way to ${p.email}.`))
                        .catch((e: ServerError) => toast(e.message, "err"))
                    }
                  >
                    Send password link
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {staff && !staff.people.length && <p className="py-8 text-sm text-muted-foreground">No staff yet. Add the first person.</p>}
          <Pager {...pager} noun="people" className="-mx-6 -mb-6 mt-2" />
        </Section>
      </div>
      {adding && staff && (
        <AddStaff
          roles={staff.roles}
          people={staff.people}
          onClose={() => setAdding(false)}
          onAdded={(email) => {
            setAdding(false);
            toast(`Invited. ${email} will get a link to choose a password.`);
            void load();
          }}
        />
      )}
    </AppLayout>
  );
}

function AddStaff({
  roles,
  people,
  onClose,
  onAdded,
}: {
  roles: Staff["roles"];
  people: Staff["people"];
  onClose: () => void;
  onAdded: (email: string) => void;
}) {
  const { s } = useWs();
  const { departmentIds } = useStore();
  const [form, setForm] = useState<Invitation>({
    firstName: "",
    lastName: "",
    email: "",
    roleKey: "",
    departmentId: null,
    jobTitle: null,
    hireDate: null,
    managerUserId: null,
    storeIds: [],
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Invitation>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };

  return (
    <Dialog open onClose={onClose} title="Add staff" description="They get an email with a link to choose their password. The link lasts one hour.">
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.firstName.trim() || !form.lastName.trim()) return setError("Enter their first and last name.");
          if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError("Enter their email address.");
          if (!form.roleKey) return setError("Choose a role.");
          setBusy(true);
          server
            .invite({ ...form, email: form.email.trim() })
            .then(() => onAdded(form.email.trim()))
            .catch((failure: ServerError) => {
              setError(failure.message);
              setBusy(false);
            });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" htmlFor="staff-first">
            <Input id="staff-first" value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} />
          </Field>
          <Field label="Last name" htmlFor="staff-last">
            <Input id="staff-last" value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} />
          </Field>
          <Field label="Email" htmlFor="staff-email">
            <Input id="staff-email" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} />
          </Field>
          <Field label="Role" htmlFor="staff-role">
            <Select id="staff-role" value={form.roleKey} onChange={(e) => set({ roleKey: e.target.value })}>
              <option value="">Choose a role</option>
              {roles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Department" htmlFor="staff-dept" hint="Limits which items they can move">
            <Select id="staff-dept" value={form.departmentId ?? ""} onChange={(e) => set({ departmentId: e.target.value || null })}>
              <option value="">None</option>
              {s.cfg.departments.map((d) => (
                <option key={d} value={departmentIds[d]}>
                  {d}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Job title" htmlFor="staff-title" hint="Left empty: the role's name">
            <Input id="staff-title" maxLength={150} value={form.jobTitle ?? ""} onChange={(e) => set({ jobTitle: e.target.value || null })} />
          </Field>
          <Field label="Start date" htmlFor="staff-start" hint="Optional">
            <Input id="staff-start" type="date" value={form.hireDate ?? ""} onChange={(e) => set({ hireDate: e.target.value || null })} />
          </Field>
          <Field label="Reports to" htmlFor="staff-manager" hint="Optional">
            <Select id="staff-manager" value={form.managerUserId ?? ""} onChange={(e) => set({ managerUserId: e.target.value || null })}>
              <option value="">Nobody chosen</option>
              {[...new Map(people.map((p) => [p.userId, p.name]))].map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-xs font-medium text-secondary-foreground">Stores they work in</legend>
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            {s.cfg.locations.map((l) => (
              <label key={l.id} className="flex items-center gap-2">
                <Checkbox
                  checked={form.storeIds.includes(l.id)}
                  onChange={(e) => set({ storeIds: e.target.checked ? [...form.storeIds, l.id] : form.storeIds.filter((id) => id !== l.id) })}
                />
                {l.name}
              </label>
            ))}
          </div>
        </fieldset>
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Adding…" : "Send invitation"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
