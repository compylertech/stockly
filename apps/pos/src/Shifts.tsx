import { useCallback, useEffect, useState } from "react";
import { PosError, pos, type Shift } from "./api";
import { CloseShiftModal } from "./CloseShiftModal";
import { TakeOverModal } from "./TakeOverModal";
import { ShiftSummary, money } from "./ShiftGate";

export function Shifts({ manager, ownShiftId, onTaken }: { manager: boolean; ownShiftId?: string | null; onTaken?: () => void }) {
  const [shifts, setShifts] = useState<Shift[] | null>(null);
  const [open, setOpen] = useState<Shift | null>(null);
  const [handling, setHandling] = useState(false);
  const [taking, setTaking] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [added, setAdded] = useState("");
  const load = useCallback(
    () =>
      pos
        .shifts()
        .then(setShifts)
        .catch((e: PosError) => setError(e.message)),
    [],
  );
  useEffect(() => void load(), [load]);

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
  return (
    <section aria-label="Shifts" className="card-elevated space-y-4 p-4">
      <h2 className="font-display text-xl">{manager ? "Recent shifts" : "Your recent shifts"}</h2>
      {manager && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await pos.addTill(name.trim());
              setAdded(`Till “${name.trim()}” added.`);
              setName("");
              setError("");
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
      <ul className="divide-y divide-border">
        {(shifts ?? []).map((s) => (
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
    </section>
  );
}
