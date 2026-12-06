// Who works in this organisation. HR decides who may use Stockly: adding someone onboards them there, and ending
// their employment takes their access away.
import { Plus } from "lucide-react";
import { Fragment, type ComponentType, type ReactNode, useCallback, useEffect, useState } from "react";
import { Avatar, Button, Checkbox, Dialog, Field, FormError, Input, Notice, Pager, Pill, Section, Select, usePaged } from "../components/ui";
import { AppLayout } from "../layouts/AppLayout";
import { useStore, useWs } from "../lib/store";
import { server, type Access, type Invitation, type ServerError, type Staff } from "./api";

export function ServerStaff({ bare = false }: { bare?: boolean }) {
  const { s, me, toast } = useWs();
  const { departmentIds } = useStore();
  const [staff, setStaff] = useState<Staff | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [giving, setGiving] = useState<Existing | null>(null);
  const [ending, setEnding] = useState<Staff["people"][number] | null>(null);
  const [changing, setChanging] = useState<Staff["people"][number] | null>(null);
  const [suspending, setSuspending] = useState<Staff["people"][number] | null>(null);
  const { rows, pager } = usePaged(staff?.people ?? [], "main");
  const without = usePaged(staff?.others ?? [], "panel");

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

  const Frame: ComponentType<{ title?: string; eyebrow?: string; children: ReactNode }> = bare ? Fragment : (AppLayout as never);
  const frame = bare ? {} : { title: "Staff", eyebrow: s.cfg.name };
  return (
    <Frame {...frame}>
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
                  <Button size="sm" variant="ghost" aria-label={`Change ${p.name}'s role and stores`} onClick={() => setChanging(p)}>
                    Change
                  </Button>
                )}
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
                {p.userId !== me.id && p.profileId && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={p.employmentStatus === "SUSPENDED" ? `Lift ${p.name}'s suspension` : `Suspend ${p.name}`}
                    onClick={() => setSuspending(p)}
                  >
                    {p.employmentStatus === "SUSPENDED" ? "Lift suspension" : "Suspend"}
                  </Button>
                )}
                {p.userId !== me.id && p.profileId && (
                  <Button size="sm" variant="ghost" aria-label={`End ${p.name}'s employment`} onClick={() => setEnding(p)}>
                    End employment
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {staff && !staff.people.length && <p className="py-8 text-sm text-muted-foreground">No staff yet. Add the first person.</p>}
          <Pager {...pager} noun="people" className="-mx-6 -mb-6 mt-2" />
        </Section>
        {!!staff?.others.length && (
          <Section title="Employees without Stockly access" sub="From HR">
            <ul className="divide-y divide-border">
              {without.rows.map((p) => (
                <li key={p.userId} aria-label={p.name} className="flex flex-wrap items-center gap-4 py-3">
                  <Avatar name={p.name} size={36} />
                  <div className="min-w-48 flex-1">
                    <div className="text-sm font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{[p.email, p.jobTitle, departmentName(p.departmentId)].filter(Boolean).join(" · ")}</div>
                  </div>
                  {p.employmentStatus === "TERMINATED" && <Pill tone="neutral">Employment ended</Pill>}
                  <Button size="sm" variant="outline" aria-label={`Give ${p.name} access`} onClick={() => setGiving(p)}>
                    Give access
                  </Button>
                </li>
              ))}
            </ul>
            <Pager {...without.pager} noun="employees" className="-mx-6 -mb-6 mt-2" />
          </Section>
        )}
      </div>
      {adding && staff && (
        <AddStaff
          roles={staff.roles}
          people={staff.people}
          onClose={() => setAdding(false)}
          onExisting={(email) => {
            setAdding(false);
            setGiving({ email, name: email, departmentId: null, employmentStatus: null, accountOn: true });
          }}
          onAdded={(email) => {
            setAdding(false);
            toast(`Invited. ${email} will get a link to choose a password.`);
            void load();
          }}
        />
      )}
      {giving && staff && (
        <GiveAccess
          person={giving}
          roles={staff.roles}
          onClose={() => setGiving(null)}
          onGiven={() => {
            setGiving(null);
            toast(`${giving.name} now has access.`);
            void load();
          }}
        />
      )}
      {changing && staff && (
        <ChangeStaff
          person={changing}
          roles={staff.roles}
          onClose={() => setChanging(null)}
          onChanged={() => {
            setChanging(null);
            toast(`${changing.name} updated.`);
            void load();
          }}
        />
      )}
      {suspending && (
        <Suspension
          person={suspending}
          onClose={() => setSuspending(null)}
          onDone={(message) => {
            setSuspending(null);
            toast(message);
            void load();
          }}
        />
      )}
      {ending && (
        <EndEmployment
          person={ending}
          onClose={() => setEnding(null)}
          onEnded={() => {
            setEnding(null);
            toast(`${ending.name}'s employment has ended and their access is removed.`);
            void load();
          }}
        />
      )}
    </Frame>
  );
}

type Existing = Pick<Staff["others"][number], "email" | "name" | "departmentId" | "employmentStatus" | "accountOn">;

function Stores({ chosen, onChange }: { chosen: string[]; onChange: (ids: string[]) => void }) {
  const { s } = useWs();
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-medium text-secondary-foreground">Stores they work in</legend>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        {s.cfg.locations.map((l) => (
          <label key={l.id} className="flex items-center gap-2">
            <Checkbox checked={chosen.includes(l.id)} onChange={(e) => onChange(e.target.checked ? [...chosen, l.id] : chosen.filter((id) => id !== l.id))} />
            {l.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function RoleAndDepartment({
  roles,
  roleKey,
  departmentId,
  onChange,
}: {
  roles: Staff["roles"];
  roleKey: string;
  departmentId: string | null;
  onChange: (patch: { roleKey?: string; departmentId?: string | null }) => void;
}) {
  const { s } = useWs();
  const { departmentIds } = useStore();
  return (
    <>
      <Field label="Role" htmlFor="staff-role">
        <Select id="staff-role" value={roleKey} onChange={(e) => onChange({ roleKey: e.target.value })}>
          <option value="">Choose a role</option>
          {roles.map((r) => (
            <option key={r.key} value={r.key}>
              {r.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Department" htmlFor="staff-dept" hint="Limits which items they can move">
        <Select id="staff-dept" value={departmentId ?? ""} onChange={(e) => onChange({ departmentId: e.target.value || null })}>
          <option value="">None</option>
          {s.cfg.departments.map((d) => (
            <option key={d} value={departmentIds[d]}>
              {d}
            </option>
          ))}
        </Select>
      </Field>
    </>
  );
}

function GiveAccess({ person, roles, onClose, onGiven }: { person: Existing; roles: Staff["roles"]; onClose: () => void; onGiven: () => void }) {
  const ended = person.employmentStatus === "TERMINATED";
  const [form, setForm] = useState<Access>({ email: person.email, roleKey: "", departmentId: person.departmentId, storeIds: [], rehire: false });
  // An address typed in the invitation form: whether their employment ended is only known when the server says so.
  const [askRehire, setAskRehire] = useState(ended);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Access>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };

  return (
    <Dialog open onClose={onClose} title={`Give ${person.name} access`} description="They sign in with the account they already have.">
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.roleKey) return setError("Choose a role.");
          if (askRehire && !form.rehire) return setError("Confirm that they are employed again.");
          setBusy(true);
          server
            .giveAccess(form)
            .then(onGiven)
            .catch((failure: ServerError) => {
              if (failure.code === "EMPLOYMENT_ENDED") setAskRehire(true);
              setError(failure.message);
              setBusy(false);
            });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <RoleAndDepartment roles={roles} roleKey={form.roleKey} departmentId={form.departmentId} onChange={set} />
        </div>
        <Stores chosen={form.storeIds} onChange={(storeIds) => set({ storeIds })} />
        {askRehire && (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={form.rehire} onChange={(e) => set({ rehire: e.target.checked })} />
            They are employed again (updates their HR record)
          </label>
        )}
        {!person.accountOn && <Notice tone="warning">Their account is switched off. Giving access switches it back on.</Notice>}
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Give access"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function ChangeStaff({
  person,
  roles,
  onClose,
  onChanged,
}: {
  person: Staff["people"][number];
  roles: Staff["roles"];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [form, setForm] = useState({ roleKey: person.roleKey, departmentId: person.departmentId, storeIds: person.storeIds });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Change ${person.name}`}
      description="Stores apply at once. A new role signs them out, and they sign back in with it."
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          server
            .changeStaff(person.userId, form)
            .then(onChanged)
            .catch((failure: ServerError) => {
              setError(failure.message);
              setBusy(false);
            });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <RoleAndDepartment roles={roles} roleKey={form.roleKey} departmentId={form.departmentId} onChange={set} />
        </div>
        <Stores chosen={form.storeIds} onChange={(storeIds) => set({ storeIds })} />
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function Suspension({ person, onClose, onDone }: { person: Staff["people"][number]; onClose: () => void; onDone: (message: string) => void }) {
  const lifting = person.employmentStatus === "SUSPENDED";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open
      onClose={onClose}
      title={lifting ? `Lift ${person.name}'s suspension` : `Suspend ${person.name}`}
      description={
        lifting
          ? "HR records them as active again. They can sign in with the same password, role and stores."
          : "HR records the suspension. They are signed out and can't sign in until you lift it. Their role and stores are kept."
      }
    >
      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={lifting ? "primary" : "danger"}
          disabled={busy}
          onClick={() => {
            setBusy(true);
            server
              .suspend(person.profileId!, !lifting)
              .then(() => onDone(lifting ? `${person.name} can sign in again.` : `${person.name} is suspended.`))
              .catch((failure: ServerError) => {
                setError(failure.message);
                setBusy(false);
              });
          }}
        >
          {lifting ? "Lift suspension" : "Suspend"}
        </Button>
      </div>
    </Dialog>
  );
}

function EndEmployment({ person, onClose, onEnded }: { person: Staff["people"][number]; onClose: () => void; onEnded: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open
      onClose={onClose}
      title={`End ${person.name}'s employment`}
      description="HR records it from today. They lose their Stockly role and stores and are signed out at once."
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          server
            .endEmployment(person.profileId!, reason)
            .then(onEnded)
            .catch((failure: ServerError) => {
              setError(failure.message);
              setBusy(false);
            });
        }}
      >
        <Field label="Reason" htmlFor="end-reason" hint="Optional, kept on their HR record">
          <Input id="end-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={busy}>
            End employment
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function AddStaff({
  roles,
  people,
  onClose,
  onExisting,
  onAdded,
}: {
  roles: Staff["roles"];
  people: Staff["people"];
  onClose: () => void;
  onExisting: (email: string) => void;
  onAdded: (email: string) => void;
}) {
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
  const [taken, setTaken] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Invitation>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
    setTaken(false);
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
              setTaken(failure.code === "EMAIL_IN_USE");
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
          <RoleAndDepartment roles={roles} roleKey={form.roleKey} departmentId={form.departmentId} onChange={set} />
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
        <Stores chosen={form.storeIds} onChange={(storeIds) => set({ storeIds })} />
        <FormError>{error}</FormError>
        {taken && (
          <Button variant="outline" size="sm" onClick={() => onExisting(form.email.trim())}>
            Give that account access instead
          </Button>
        )}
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
