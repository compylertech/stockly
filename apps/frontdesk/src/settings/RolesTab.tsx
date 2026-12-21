import { useState } from "react";
import { Pending, saveHotelRole, useHotelRoles, type HotelRoles, type Level } from "../data/frontdesk";
import { Button } from "../proto/components/ui/button";

const LEVEL_LABEL: Record<Level, string> = { none: "No access", view: "View", edit: "Edit", full: "Full" };

/** What each hotel role can reach, area by area. Changing a level changes what everyone holding the role may do. */
export default function RolesTab() {
  const live = useHotelRoles();
  const view = live.data[0];
  return (
    <Pending live={live} what="the roles">
      {view && (
        <div className="space-y-6">
          <p className="text-sm text-gray-500">Choose how far each role reaches in each area. View lets them look; Edit lets them add and change; Full also lets them delete and manage.</p>
          {view.roles.map((r) => (
            <RoleCard key={r.name} role={r} areas={view.areas} saved={live.reload} />
          ))}
        </div>
      )}
    </Pending>
  );
}

function RoleCard({ role, areas, saved }: { role: HotelRoles["roles"][number]; areas: HotelRoles["areas"]; saved: () => void }) {
  const [levels, setLevels] = useState<Record<string, Level>>(role.levels);
  const [state, setState] = useState<{ busy: boolean; message?: string; failed?: boolean }>({ busy: false });
  const changed = areas.some((a) => levels[a.key] !== role.levels[a.key]);
  const save = async () => {
    setState({ busy: true });
    try {
      await saveHotelRole({ name: role.name, levels });
      setState({ busy: false, message: `${role.label} is saved.` });
      saved();
    } catch (e) {
      setState({ busy: false, failed: true, message: (e as Error).message });
    }
  };
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-6" aria-label={role.label}>
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="text-gray-900">{role.label}</h3>
        <span className="text-sm text-gray-500">{role.people} {role.people === 1 ? "person" : "people"}</span>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {areas.map((a) => (
          <label key={a.key} className="block text-sm text-gray-700">
            <span className="mb-2 block">{a.label}</span>
            <select className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" aria-label={`${role.label}: ${a.label}`} value={levels[a.key]} onChange={(e) => setLevels({ ...levels, [a.key]: e.target.value as Level })}>
              {a.levels.map((l) => (
                <option key={l} value={l}>{LEVEL_LABEL[l]}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {state.message && <p role={state.failed ? "alert" : "status"} className={`mt-4 text-sm ${state.failed ? "text-red-600" : "text-green-700"}`}>{state.message}</p>}
      <div className="mt-4 flex gap-2">
        <Button variant="outline" className="h-9 cursor-pointer" disabled={!changed || state.busy} onClick={() => setLevels(role.levels)}>Discard</Button>
        <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={!changed || state.busy} onClick={save}>{state.busy ? "Saving…" : "Save Changes"}</Button>
      </div>
    </section>
  );
}
