import { useState } from "react";
import { Mail, UserPlus } from "lucide-react";
import { Pending, inviteStaff, resendInvite, setStaffActive, setStaffRoles, useStaff, type StaffPerson } from "../data/frontdesk";
import { Button } from "../proto/components/ui/button";

const field = "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand";

/** The people who work at the hotel: who they are, which roles they hold and whether they can sign in. */
export default function UsersTab({ property }: { property: string }) {
  const live = useStaff();
  const staff = live.data[0];
  const [inviting, setInviting] = useState(false);
  const [note, setNote] = useState<{ text: string; failed?: boolean } | null>(null);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setNote(null);
    try {
      await work();
      setNote({ text: done });
      live.reload();
    } catch (e) {
      setNote({ text: (e as Error).message, failed: true });
    }
  };
  return (
    <Pending live={live} what="the staff">
      {staff && (
        <div>
          <div className="mb-6 flex items-center justify-between">
            <p className="text-sm text-gray-500">{staff.people.length} {staff.people.length === 1 ? "person" : "people"} with a role.</p>
            <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" onClick={() => setInviting(!inviting)}>
              <UserPlus className="mr-2 h-4 w-4" />Invite User
            </Button>
          </div>
          {note && (
            <p role={note.failed ? "alert" : "status"} className={`mb-4 text-sm ${note.failed ? "text-red-600" : "text-green-700"}`}>{note.text}</p>
          )}
          {inviting && (
            <Invite
              roles={staff.assignable}
              onCancel={() => setInviting(false)}
              onSend={(v) => run(() => inviteStaff({ ...v, property }).then(() => setInviting(false)), `Invitation sent to ${v.email}.`)}
            />
          )}
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-normal">Name</th>
                  <th className="px-4 py-3 font-normal">Roles</th>
                  <th className="px-4 py-3 font-normal">Status</th>
                  <th className="px-4 py-3 text-right font-normal">Actions</th>
                </tr>
              </thead>
              <tbody>
                {staff.people.map((p) => (
                  <Row key={p.id} person={p} roles={staff.assignable} run={run} property={property} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Pending>
  );
}

function Row({ person, roles, run, property }: { person: StaffPerson; roles: { name: string; label: string }[]; run: (w: () => Promise<unknown>, done: string) => Promise<void>; property: string }) {
  const [editing, setEditing] = useState(false);
  const [chosen, setChosen] = useState<string[]>(person.roles.map((r) => r.name));
  const name = `${person.firstName} ${person.lastName}`.trim();
  return (
    <>
      <tr className="border-t border-gray-200">
        <td className="px-4 py-3">
          <div className="text-gray-900">{name}</div>
          <div className="flex items-center gap-1 text-gray-500"><Mail className="h-3 w-3" />{person.email}</div>
        </td>
        <td className="px-4 py-3">
          <div className="flex flex-wrap gap-1">
            {person.roles.map((r) => (
              <span key={r.name} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{r.label}</span>
            ))}
          </div>
        </td>
        <td className="px-4 py-3">
          <span className={`rounded-full px-2 py-0.5 text-xs ${person.active ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}>{person.active ? "Active" : "Switched off"}</span>
        </td>
        <td className="px-4 py-3 text-right">
          <div className="flex justify-end gap-2">
            <Button variant="outline" className="h-8 cursor-pointer" aria-label={`Edit roles of ${name}`} onClick={() => { setChosen(person.roles.map((r) => r.name)); setEditing(!editing); }}>Edit roles</Button>
            {person.active && <Button variant="outline" className="h-8 cursor-pointer" aria-label={`Resend invite to ${name}`} onClick={() => run(() => resendInvite(person.id), `A new invitation was sent to ${person.email}.`)}>Resend invite</Button>}
            <Button variant="outline" className="h-8 cursor-pointer" aria-label={`${person.active ? "Switch off" : "Switch on"} ${name}`} onClick={() => run(() => setStaffActive({ user: person.id, active: !person.active, property }), `${name} is ${person.active ? "switched off" : "switched on"}.`)}>
              {person.active ? "Switch off" : "Switch on"}
            </Button>
          </div>
        </td>
      </tr>
      {editing && (
        <tr className="border-t border-gray-100 bg-gray-50">
          <td colSpan={4} className="px-4 py-4">
            <RolePicker roles={roles} chosen={chosen} onChange={setChosen} />
            <div className="mt-4 flex gap-2">
              <Button variant="outline" className="h-8 cursor-pointer" onClick={() => setEditing(false)}>Cancel</Button>
              <Button className="h-8 cursor-pointer bg-brand text-white hover:bg-brand/90" onClick={() => run(() => setStaffRoles({ user: person.id, roles: chosen, property }).then(() => setEditing(false)), `${name}'s roles are saved.`)}>Save roles</Button>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function RolePicker({ roles, chosen, onChange }: { roles: { name: string; label: string }[]; chosen: string[]; onChange: (v: string[]) => void }) {
  const toggle = (name: string) => onChange(chosen.includes(name) ? chosen.filter((n) => n !== name) : [...chosen, name]);
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-gray-700">Roles</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {roles.map((r) => (
          <label key={r.name} className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={chosen.includes(r.name)} onChange={() => toggle(r.name)} />
            {r.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Invite({ roles, onSend, onCancel }: { roles: { name: string; label: string }[]; onSend: (v: { firstName: string; lastName: string; email: string; phone: string; roles: string[] }) => void; onCancel: () => void }) {
  const [v, setV] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [chosen, setChosen] = useState<string[]>([]);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  const ready = v.firstName.trim() && v.lastName.trim() && v.email.trim() && chosen.length > 0;
  return (
    <section className="mb-6 rounded-lg border border-gray-200 bg-white p-6" aria-label="Invite a user">
      <h3 className="mb-4 text-gray-900">Invite a user</h3>
      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="block text-sm text-gray-700"><span className="mb-2 block">First Name <span className="text-red-500">*</span></span><input className={field} value={v.firstName} onChange={set("firstName")} maxLength={100} /></label>
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Last Name <span className="text-red-500">*</span></span><input className={field} value={v.lastName} onChange={set("lastName")} maxLength={100} /></label>
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Email <span className="text-red-500">*</span></span><input className={field} type="email" value={v.email} onChange={set("email")} maxLength={255} /></label>
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Phone Number</span><input className={field} type="tel" value={v.phone} onChange={set("phone")} maxLength={20} /></label>
      </div>
      <RolePicker roles={roles} chosen={chosen} onChange={setChosen} />
      <p className="mt-3 text-sm text-gray-500">They get an email with a link, good for three days, to choose their password.</p>
      <div className="mt-4 flex gap-2">
        <Button variant="outline" className="h-9 cursor-pointer" onClick={onCancel}>Cancel</Button>
        <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={!ready} onClick={() => onSend({ ...v, roles: chosen })}>Send Invitation</Button>
      </div>
    </section>
  );
}
