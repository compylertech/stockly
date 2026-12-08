import { useCallback, useEffect, useState } from "react";
import { PosError, pos, type Shift, type Store, type Till } from "./api";
import { Loader } from "@stockly/ui";
import { EditTillModal } from "./EditTillModal";
import { CloseShiftModal } from "./CloseShiftModal";
import { TakeOverModal } from "./TakeOverModal";
import { ShiftSummary, money } from "./ShiftGate";

export function Shifts({ manager, ownShiftId, onTaken, onOpenShift }: { manager: boolean; ownShiftId?: string | null; onTaken?: () => void; onOpenShift?: (tillId: string) => void }) {
  const [shifts, setShifts] = useState<Shift[] | null>(null);
  const [open, setOpen] = useState<Shift | null>(null);
  const [handling, setHandling] = useState(false);
  const [taking, setTaking] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [added, setAdded] = useState("");
  const [tills, setTills] = useState<Till[] | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [storeId, setStoreId] = useState("");
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<Till | null>(null);
  const load = useCallback(
    () =>
      pos
        .shifts()
        .then(setShifts)
        .catch((e: PosError) => setError(e.message)),
    [],
  );
  const loadTills = useCallback(() => void pos.tills().then(setTills).catch(() => setTills([])), []);
  useEffect(() => void load(), [load]);
  useEffect(() => {
    loadTills();
    if (manager) void pos.stores().then(setStores).catch(() => {});
  }, [loadTills, manager]);

  if (open)
    return (
      <div className="space-y-4">
        <ShiftSummary shift={open} />
        {manager && !open.closedAt && open.id !== ownShiftId && (
          <div className="flex flex-wrap justify-center gap-2 text-center">
            {!ownShiftId && (
              <button type="button" onClick={() => setTaking(true)} className="h-10 rounded-md border border-primary bg-white px-4 text-sm font-medium text-primary">
                Take over
              </button>
            )}
            <button type="button" onClick={() => setHandling(true)} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
              Close or hand over
            </button>
          </div>
        )}
        {taking && <TakeOverModal shift={open} onCancel={() => setTaking(false)} onTaken={() => (setTaking(false), setOpen(null), onTaken?.())} />}
        {handling && (
          <CloseShiftModal
            others
            shift={open}
            waiting={0}
            onClose={(counted, note, counts, leave, handTo) => pos.closeShift(open.id, counted, note, counts, leave, handTo).then((r) => r.shift)}
            onCancel={() => setHandling(false)}
            onFinished={() => (setHandling(false), setOpen(null), void load())}
          />
        )}
        <div className="text-center">
          <button type="button" onClick={() => setOpen(null)} className="h-10 rounded-md border border-border px-4 text-sm">
            Back to shifts
          </button>
        </div>
      </div>
    );
  if (!shifts && !tills && !error) return <Loader label="Loading shifts…" />;
  return (
    <section aria-label="Shifts" className="card-elevated space-y-4 p-4">
      <h2 className="font-display text-xl">{manager ? "Recent shifts" : "Your recent shifts"}</h2>
      {manager && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await pos.addTill(name.trim(), storeId || undefined);
              setAdded(`Till “${name.trim()}” added.`);
              setName("");
              setError("");
              loadTills();
            } catch (err) {
              setAdded("");
              setError((err as PosError).message);
            }
          }}
        >
          <label className="text-sm font-medium">
            New till
            <input
              className="mt-1 block h-10 rounded-md border border-border bg-white px-3 text-sm"
              value={name}
              maxLength={60}
              placeholder="Pool bar"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {stores.length > 0 && (
            <label className="text-sm font-medium">
              Sells from
              <select className="mt-1 block h-10 rounded-md border border-border bg-white px-3 text-sm" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
                <option value="">Any store</option>
                {stores.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="submit" disabled={!name.trim()} className="h-10 rounded-md border border-border px-4 text-sm disabled:opacity-50">
            Add till
          </button>
        </form>
      )}
      {added && (
        <p role="status" className="text-sm">
          {added}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {shifts && !shifts.length && <p className="text-sm text-muted-foreground">No shifts yet.</p>}
      {shifts && shifts.length > 0 && tills && tills.length > 1 && (
        <label className="block text-xs font-medium">
          Till
          <select aria-label="Filter by till" className="ml-2 h-9 rounded-md border border-border bg-white px-2 text-sm" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All tills</option>
            {tills.map((t) => (
              <option key={t.id} value={t.name}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <ul className="divide-y divide-border">
        {(shifts ?? []).filter((x) => !filter || x.till === filter).map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => setOpen(s)} className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left text-sm">
              <span>
                <span className="font-medium">{s.till}</span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short" }).format(new Date(s.openedAt))}
                  {manager ? ` · ${s.cashier}` : ""}
                </span>
              </span>
              <span className="text-xs">
                {s.sales} sale{s.sales === 1 ? "" : "s"} · {money(s.total)} ·{" "}
                {s.closedAt === null
                  ? "open"
                  : s.difference === 0
                    ? "balanced"
                    : `${(s.difference ?? 0) > 0 ? "over" : "short"} ${money(Math.abs(s.difference ?? 0))}`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div aria-label="Tills" role="region" className="border-t border-border pt-4">
        <h3 className="font-display text-lg">Tills</h3>
        {!tills && <Loader compact label="Loading tills…" />}
        {tills && !tills.length && <p className="mt-2 text-sm text-muted-foreground">No tills yet.</p>}
        <ul className="mt-2 divide-y divide-border text-sm">
          {(tills ?? []).filter((t) => t.active || manager).sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)).map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span>
                <span className="font-medium">{t.name}</span>
                <span className="ml-2 text-xs text-muted-foreground">{t.store ? `Sells from ${t.store}` : "Any store"}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${t.openBy ? "bg-[#ECFDF3] text-[#067647]" : "bg-secondary text-muted-foreground"}`}>
                  {!t.active ? "Not in use" : t.openBy ? `Open · ${t.openBy}` : "Free"}
                </span>
                {manager && (
                  <button type="button" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t)} className="h-9 rounded-md border border-border bg-white px-3 text-sm">
                    Edit
                  </button>
                )}
                {t.active && !t.openBy && !ownShiftId && onOpenShift && (
                  <button type="button" onClick={() => onOpenShift(t.id)} className="h-9 rounded-md border border-primary bg-white px-3 text-sm font-medium text-primary">
                    Open shift
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {editing && (
        <EditTillModal
          till={editing}
          stores={stores}
          onClose={() => setEditing(null)}
          onSaved={(message) => (setEditing(null), setAdded(message), loadTills())}
        />
      )}
    </section>
  );
}
