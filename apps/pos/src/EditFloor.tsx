import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useState } from "react";
import { PosError, pos, type Floor, type FloorAction } from "./api";
import { Modal } from "./Modal";

/** Lays the floor out: areas, and the tables in each with their seats and order. Managers only. */
export function EditFloor({ floor, onChange, onClose }: { floor: Floor; onChange: () => Promise<unknown>; onClose: () => void }) {
  const [error, setError] = useState("");
  const [area, setArea] = useState("");
  const [adding, setAdding] = useState<Record<string, { label: string; seats: string }>>({});

  const act = async (action: FloorAction, change: Record<string, unknown>) => {
    setError("");
    try {
      await pos.floorAction(action, change);
      await onChange();
      return true;
    } catch (e) {
      setError((e as PosError).message);
      return false;
    }
  };
  const input = "h-10 rounded-lg border border-border bg-white px-2 text-sm";

  return (
    <Modal
      title="Edit floor plan"
      description="Add areas and tables, name them, set their seats and put them in order. A table with a tab open can't be removed."
      onClose={onClose}
      wide
      status="Changes apply as you make them and go into the audit trail."
      actions={
        <button type="button" onClick={onClose} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
          Done
        </button>
      }
    >
      {error && (
        <p role="alert" className="mb-3 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="space-y-5">
        {floor.areas.map((a) => {
          const draft = adding[a.id] ?? { label: "", seats: "4" };
          return (
            <section key={a.id} aria-label={`Area ${a.name}`} className="space-y-2 rounded-xl border border-border p-3">
              <div className="flex items-center gap-2">
                <input
                  aria-label={`Name of ${a.name}`}
                  defaultValue={a.name}
                  className={`${input} flex-1 font-semibold`}
                  onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== a.name && void act("area-rename", { id: a.id, name: e.target.value.trim() })}
                />
                <button type="button" aria-label={`Remove area ${a.name}`} onClick={() => void act("area-remove", { id: a.id })} className="h-10 w-10 rounded-lg border border-border">
                  <Trash2 className="mx-auto h-4 w-4" />
                </button>
              </div>
              <ul className="space-y-1.5">
                {a.tables.map((t, i) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-2">
                    <input
                      aria-label={`Label of table ${t.label}`}
                      defaultValue={t.label}
                      className={`${input} w-24`}
                      onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== t.label && void act("table-change", { id: t.id, label: e.target.value.trim() })}
                    />
                    <span className="flex items-center gap-1 text-sm">
                      <button type="button" aria-label={`Fewer seats at ${t.label}`} disabled={t.seats <= 1} onClick={() => void act("table-change", { id: t.id, seats: t.seats - 1 })} className="h-9 w-9 rounded-lg border border-border">
                        −
                      </button>
                      <span aria-label={`Seats at ${t.label}`} className="w-16 text-center">
                        {t.seats} seats
                      </span>
                      <button type="button" aria-label={`More seats at ${t.label}`} disabled={t.seats >= 100} onClick={() => void act("table-change", { id: t.id, seats: t.seats + 1 })} className="h-9 w-9 rounded-lg border border-border">
                        +
                      </button>
                    </span>
                    <button type="button" aria-label={`Move ${t.label} up`} disabled={i === 0} onClick={() => void act("table-move", { id: t.id, direction: "up" })} className="h-9 w-9 rounded-lg border border-border disabled:opacity-40">
                      <ArrowUp className="mx-auto h-4 w-4" />
                    </button>
                    <button type="button" aria-label={`Move ${t.label} down`} disabled={i === a.tables.length - 1} onClick={() => void act("table-move", { id: t.id, direction: "down" })} className="h-9 w-9 rounded-lg border border-border disabled:opacity-40">
                      <ArrowDown className="mx-auto h-4 w-4" />
                    </button>
                    <button type="button" aria-label={`Remove table ${t.label}`} onClick={() => void act("table-remove", { id: t.id })} className="ml-auto h-9 w-9 rounded-lg border border-border">
                      <Trash2 className="mx-auto h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
              <form
                className="flex flex-wrap items-end gap-2 border-t border-border pt-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await act("table", { areaId: a.id, label: draft.label.trim(), seats: Number(draft.seats) })) setAdding({ ...adding, [a.id]: { label: "", seats: draft.seats } });
                }}
              >
                <label className="text-xs font-medium">
                  New table
                  <input aria-label={`New table in ${a.name}`} className={`${input} mt-1 block w-24`} value={draft.label} placeholder="T11" onChange={(e) => setAdding({ ...adding, [a.id]: { ...draft, label: e.target.value } })} />
                </label>
                <label className="text-xs font-medium">
                  Seats
                  <input aria-label={`Seats for new table in ${a.name}`} className={`${input} mt-1 block w-16 text-right`} inputMode="numeric" value={draft.seats} onChange={(e) => setAdding({ ...adding, [a.id]: { ...draft, seats: e.target.value.replace(/\D/g, "") } })} />
                </label>
                <button type="submit" disabled={!draft.label.trim() || !Number(draft.seats)} className="h-10 rounded-lg border border-border px-3 text-sm disabled:opacity-50">
                  Add table
                </button>
              </form>
            </section>
          );
        })}
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act("area", { name: area.trim() })) setArea("");
          }}
        >
          <label className="flex-1 text-sm font-medium">
            New area
            <input className={`${input} mt-1 block w-full`} value={area} placeholder="Pool deck" maxLength={60} onChange={(e) => setArea(e.target.value)} />
          </label>
          <button type="submit" disabled={!area.trim()} className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
            Add area
          </button>
        </form>
      </div>
    </Modal>
  );
}
