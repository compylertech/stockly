import { useEffect, useMemo, useState } from "react";
import { PosError, pos, type Me, type Till } from "./api";
import { Modal } from "./Modal";
import { money } from "./ShiftGate";

/** Notes then coins, largest first, as they sit in a drawer. */
export const DENOMINATIONS = [
  { key: "200", label: "GH₵200", value: 200 },
  { key: "100", label: "GH₵100", value: 100 },
  { key: "50", label: "GH₵50", value: 50 },
  { key: "20", label: "GH₵20", value: 20 },
  { key: "10", label: "GH₵10", value: 10 },
  { key: "5", label: "GH₵5", value: 5 },
  { key: "2", label: "GH₵2", value: 2 },
  { key: "1", label: "GH₵1", value: 1 },
  { key: "0.5", label: "50p", value: 0.5 },
  { key: "0.2", label: "20p", value: 0.2 },
  { key: "0.1", label: "10p", value: 0.1 },
] as const;

const clock = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeStyle: "short" }).format(new Date(iso));
const dayTime = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
const pesewas = (n: number) => Math.round(n * 100);

/** Count a drawer: a number of each note and coin, and what they come to. Shared by opening and (later) closing a shift. */
export function DrawerCount({ counts, onChange, label }: { counts: Record<string, string>; onChange: (key: string, value: string) => void; label: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold">{label}</h3>
        <span className="text-xs text-muted-foreground">Notes, then coins</span>
      </div>
      <ul className="mt-2 space-y-1.5">
        {DENOMINATIONS.map((d) => {
          const n = Number(counts[d.key] || 0);
          return (
            <li key={d.key} className="flex items-center gap-3">
              <span className="w-16 text-sm font-medium">{d.label}</span>
              <span aria-hidden className="text-xs text-muted-foreground">
                ×
              </span>
              <input
                inputMode="numeric"
                aria-label={`Number of ${d.label}`}
                value={counts[d.key] ?? ""}
                placeholder="0"
                onChange={(e) => onChange(d.key, e.target.value.replace(/\D/g, "").slice(0, 5))}
                className="h-10 w-20 rounded-lg border border-border bg-white px-2 text-right text-sm"
              />
              <span className={`ml-auto text-sm tabular-nums ${n ? "text-foreground" : "text-muted-foreground"}`}>{(n * d.value).toFixed(2)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const totalOf = (counts: Record<string, string>) =>
  DENOMINATIONS.reduce((sum, d) => sum + pesewas(Number(counts[d.key] || 0) * d.value), 0) / 100;

/** Opens a shift: which till, who, and the float counted by note and coin. Nothing can be sold until this is done. */
export function OpenShiftModal({
  me,
  onOpen,
  onClose,
  onTakeOver,
  onContinue,
  tillId,
}: {
  me: Me;
  /** A till the person already chose, such as from the Tills panel. */
  tillId?: string;
  /** A manager closing a shift left open, or handing its till on: asked with the shift's id. */
  onTakeOver?: (shiftId: string) => void;
  /** A manager continuing it as their own, without a count. */
  onContinue?: (shiftId: string) => void;
  onOpen: (tillId: string, openingFloat: number, counts: Record<string, number>, note: string) => Promise<void>;
  onClose: () => void;
}) {
  const [tills, setTills] = useState<Till[] | null>(null);
  const [till, setTill] = useState("");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    pos
      .tills()
      .then((all) => {
        const usable = all.filter((t) => t.active);
        setTills(usable);
        setTill(usable.find((t) => t.id === tillId && !t.openBy)?.id ?? usable.find((t) => !t.openBy)?.id ?? "");
      })
      .catch((e: PosError) => (setTills([]), setError(e.message)));
  }, []);

  const chosen = tills?.find((t) => t.id === till);
  const total = useMemo(() => totalOf(counts), [counts]);
  const left = chosen?.lastClose?.leftInDrawer;
  const differs = left === undefined ? 0 : Math.round((total - left) * 100) / 100;
  const needsNote = left !== undefined && differs !== 0;
  const dirty = Object.values(counts).some(Boolean) || note !== "";
  const ready = !!chosen && !chosen.openBy && !busy && (!needsNote || note.trim() !== "");

  const open = async () => {
    setBusy(true);
    setError("");
    try {
      const sent = Object.fromEntries(DENOMINATIONS.filter((d) => Number(counts[d.key] || 0) > 0).map((d) => [d.key, Number(counts[d.key])]));
      await onOpen(till, total, sent, note.trim());
    } catch (e) {
      setError((e as PosError).message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Open a shift"
      description="Pick the till and count the float you are starting with. Sales can only be made on an open shift."
      onClose={onClose}
      dirty={dirty}
      wide
      status="The float and who opened the shift go into the audit trail."
      actions={
        <>
          <button type="button" onClick={() => (dirty ? onClose() : onClose())} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Cancel
          </button>
          <button type="button" disabled={!ready} onClick={() => void open()} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
            Open shift · {money(total)}
          </button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-5">
          <fieldset>
            <legend className="text-sm font-semibold">Till</legend>
            {tills && !tills.length ? (
              <p className="mt-2 text-sm text-muted-foreground">There are no tills yet. A manager adds them on the Shifts tab.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {(tills ?? []).map((t) => {
                  const busyTill = !!t.openBy;
                  return (
                    <label
                      key={t.id}
                      className={`flex items-center gap-3 rounded-xl border p-3 ${till === t.id ? "border-primary ring-1 ring-primary" : "border-border"} ${busyTill ? "opacity-60" : "cursor-pointer"}`}
                    >
                      <input type="radio" name="till" className="h-4 w-4 accent-[var(--primary)]" checked={till === t.id} disabled={busyTill} onChange={() => setTill(t.id)} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{t.name}</span>
                        <span className="block text-xs text-muted-foreground">{busyTill && t.openSince ? `Open since ${clock(t.openSince)}` : "Ready to open"}</span>
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${busyTill ? "bg-muted text-secondary-foreground" : "bg-[#ECFDF3] text-[#067647]"}`}>
                        {busyTill ? t.openBy : "Free"}
                      </span>
                      {busyTill && onContinue && t.openShiftId && (
                        <button type="button" onClick={(e) => (e.preventDefault(), onContinue(t.openShiftId!))} className="ml-1 rounded-lg border border-primary bg-white px-2 py-1 text-xs font-semibold text-primary hover:bg-primary-soft">
                          Take over
                        </button>
                      )}
                      {busyTill && onTakeOver && t.openShiftId && (
                        <button type="button" onClick={(e) => (e.preventDefault(), onTakeOver(t.openShiftId!))} className="ml-1 rounded-lg border border-border bg-white px-2 py-1 text-xs font-medium text-primary hover:bg-muted">
                          Close or hand over
                        </button>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
          <div>
            <h3 className="text-sm font-semibold">Cashier</h3>
            <div className="mt-2 flex items-center gap-3 rounded-xl bg-[#F9FAFB] p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EEF4FF] text-xs font-semibold text-[#3538CD]">
                {me.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}
              </span>
              <span>
                <span className="block text-sm font-semibold">{me.name}</span>
                <span className="block text-xs text-muted-foreground">{me.roleLabels?.[0] ?? "Staff"} · signed in</span>
              </span>
            </div>
          </div>
          {chosen?.lastClose && (
            <p className="rounded-xl bg-[#EFF8FF] p-3 text-sm text-[#175CD3]">
              {chosen.name} was closed {dayTime(chosen.lastClose.at)} with {money(chosen.lastClose.leftInDrawer)} left in the drawer. Your count should match it.
            </p>
          )}
        </div>
        <div className="space-y-3">
          <DrawerCount label="Opening float" counts={counts} onChange={(key, value) => setCounts((c) => ({ ...c, [key]: value }))} />
          <div className="flex items-center justify-between border-t border-border pt-3">
            <span className="text-sm font-semibold">Float counted</span>
            <span className="font-display text-[22px] font-semibold">{money(total)}</span>
          </div>
          {chosen?.lastClose && (
            <p className="text-right">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${needsNote ? "bg-[#FFFAEB] text-[#93370D]" : "bg-[#ECFDF3] text-[#067647]"}`}>
                {needsNote ? `${money(Math.abs(differs))} different` : "Matches last close"}
              </span>
            </p>
          )}
          {needsNote && (
            <label className="block text-sm font-medium">
              Why is it different?
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
                rows={2}
                className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
              />
            </label>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}
    </Modal>
  );
}
