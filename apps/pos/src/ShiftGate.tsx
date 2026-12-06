import { useEffect, useState } from "react";
import { PosError, pos, type Shift, type Till } from "./api";

export const money = (n: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(n);
const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));

/** Asks which till and how much cash is in the drawer, before anything can be sold. */
export function OpenShift({ onOpen }: { onOpen: (tillId: string, openingFloat: number) => Promise<void> }) {
  const [tills, setTills] = useState<Till[] | null>(null);
  const [till, setTill] = useState("");
  const [float, setFloat] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    pos
      .tills()
      .then((all) => (setTills(all.filter((t) => t.active)), setTill(all.find((t) => t.active)?.id ?? "")))
      .catch((e: PosError) => setError(e.message));
  }, []);
  const field = "mt-1 h-11 w-full rounded-md border border-border bg-white px-3 text-sm";
  return (
    <form
      className="card-elevated mx-auto max-w-sm space-y-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await onOpen(till, Number(float || 0));
        } catch (err) {
          setError((err as PosError).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="font-display text-2xl">Open your shift</h2>
      {tills && !tills.length ? (
        <p className="text-sm text-muted-foreground">There are no tills yet. A manager adds them on the Shifts tab.</p>
      ) : (
        <>
          <label className="block text-sm font-medium">
            Till
            <select className={field} value={till} onChange={(e) => setTill(e.target.value)}>
              {(tills ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Cash in the drawer to start (float)
            <input
              className={`${field} text-right`}
              inputMode="decimal"
              value={float}
              placeholder="0.00"
              onChange={(e) => setFloat(e.target.value.replace(/[^0-9.]/g, ""))}
            />
          </label>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || !till}
        className="h-11 w-full rounded-md bg-primary text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        Open shift
      </button>
    </form>
  );
}

/** Count the drawer. The count is blind: what the sales say should be there is shown only once it is in. */
export function CloseShift({
  shift,
  waiting,
  onClose,
  onCancel,
  onFinished,
}: {
  shift: Shift;
  waiting: number;
  onClose: (counted: number, note: string | null) => Promise<Shift>;
  onCancel: () => void;
  onFinished: () => void;
}) {
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [needNote, setNeedNote] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Shift | null>(null);
  const field = "mt-1 h-11 w-full rounded-md border border-border bg-white px-3 text-sm";

  if (done) return <ShiftSummary shift={done} onDone={onFinished} />;
  return (
    <form
      className="card-elevated mx-auto max-w-sm space-y-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          setDone(await onClose(Number(counted), note.trim() || null));
        } catch (err) {
          const problem = err as PosError;
          if (problem.code === "NOTE_REQUIRED") setNeedNote(true);
          setError(problem.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="font-display text-2xl">Close {shift.till}</h2>
      {waiting > 0 && (
        <p role="alert" className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-sm text-[#93370D]">
          {waiting} sale{waiting === 1 ? " is" : "s are"} still waiting to reach the server. Connect, let them send, then close the shift.
        </p>
      )}
      <label className="block text-sm font-medium">
        Cash counted in the drawer, float included
        <input className={`${field} text-right`} inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value.replace(/[^0-9.]/g, ""))} />
      </label>
      {needNote && (
        <label className="block text-sm font-medium">
          Why is it different?
          <textarea
            className="mt-1 w-full rounded-md border border-border bg-white p-3 text-sm"
            rows={3}
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="h-11 flex-1 rounded-md border border-border text-sm">
          Not yet
        </button>
        <button
          type="submit"
          disabled={busy || counted === "" || waiting > 0}
          className="h-11 flex-1 rounded-md bg-primary text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          Close shift
        </button>
      </div>
    </form>
  );
}

export function ShiftSummary({ shift, onDone }: { shift: Shift; onDone?: () => void }) {
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between ${strong ? "font-medium" : "text-muted-foreground"}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
  return (
    <article aria-label={`Shift on ${shift.till}`} className="card-elevated mx-auto max-w-sm space-y-3 p-6 text-sm">
      <header>
        <h2 className="font-display text-xl">Shift on {shift.till}</h2>
        <p className="text-xs text-muted-foreground">
          {shift.cashier} · {when(shift.openedAt)}
          {shift.closedAt ? ` to ${when(shift.closedAt)}` : " · open"}
        </p>
      </header>
      <dl className="space-y-1">
        {row(`Sales (${shift.sales})`, money(shift.total), true)}
        {row("Cash taken, less change", money(shift.cash))}
        {row("Card", money(shift.card))}
        {!!shift.refunds && row("Refunds paid back", money(shift.refunds))}
        {!!shift.voids && row(`Voided sales (${shift.voids})`, "not counted")}
        {row("Mobile money", money(shift.mobileMoney))}
        <div className="border-t border-border pt-1" />
        {row("Float", money(shift.openingFloat))}
        {row("Cash that should be there", money(shift.expectedCash), true)}
        {shift.countedCash !== null && row("Cash counted", money(shift.countedCash), true)}
        {shift.difference !== null && row("Difference", `${shift.difference > 0 ? "+" : ""}${money(shift.difference)}`, shift.difference !== 0)}
      </dl>
      {shift.note && <p className="rounded-lg bg-secondary px-3 py-2 text-xs">“{shift.note}”</p>}
      {shift.lateSales > 0 && (
        <p className="text-xs text-[#93370D]">
          {shift.lateSales} sale{shift.lateSales === 1 ? "" : "s"} reached the server after this shift closed, so the cash that should be there has moved since
          it was counted.
        </p>
      )}
      {onDone && (
        <button type="button" onClick={onDone} className="h-11 w-full rounded-md bg-primary text-primary-foreground">
          Done
        </button>
      )}
    </article>
  );
}
