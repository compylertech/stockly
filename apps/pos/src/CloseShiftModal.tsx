import { useEffect, useMemo, useState } from "react";
import { PosError, pos, type Cashier, type Shift } from "./api";
import { Modal } from "./Modal";
import { DENOMINATIONS, DrawerCount, totalOf } from "./OpenShiftModal";
import { money } from "./ShiftGate";

const clock = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeStyle: "short" }).format(new Date(iso));
const dayTime = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
const cents = (n: number) => Math.round(n * 100) / 100;

function Row({ label, value, strong = false, tone }: { label: string; value: string; strong?: boolean; tone?: string }) {
  return (
    <div className={`flex justify-between gap-3 text-sm ${strong ? "font-semibold text-foreground" : "text-secondary-foreground"}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums" style={tone ? { color: tone } : undefined}>
        {value}
      </dd>
    </div>
  );
}

const verdict = (difference: number) =>
  difference === 0
    ? { text: "Balanced", color: "#067647" }
    : difference < 0
      ? { text: `Short ${money(-difference)}`, color: "#B42318" }
      : { text: `Over ${money(difference)}`, color: "#B54708" };

/**
 * Closes a shift: the drawer counted by note and coin against what the sales say should be there, a reason when it is off, and
 * whether the float stays for the next shift. A difference beyond the limit goes to an approver. After closing, the shift report.
 */
export function CloseShiftModal({
  shift,
  waiting,
  onClose,
  onCancel,
  onFinished,
  others = false,
}: {
  /** Someone else's shift, which a manager is closing or handing on for them. */
  others?: boolean;
  shift: Shift;
  /** Sales on this till that have not reached the server: the count would be taken without them. */
  waiting: number;
  onClose: (counted: number, note: string | null, counts: Record<string, number>, leaveFloat: boolean, handTo: string | null) => Promise<Shift>;
  onCancel: () => void;
  onFinished: () => void;
}) {
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [leave, setLeave] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Shift | null>(null);
  const [handTo, setHandTo] = useState("");
  const [cashiers, setCashiers] = useState<Cashier[]>([]);
  // Who the till can be passed to: only offered while the server can be reached.
  useEffect(() => void pos.cashiers().then(setCashiers).catch(() => setCashiers([])), []);
  const free = cashiers.filter((c) => !c.busy && c.name !== shift.cashier);
  const handing = free.find((c) => c.id === handTo);

  const counted = useMemo(() => totalOf(counts), [counts]);
  const entered = Object.keys(counts).length > 0;
  const difference = cents(counted - shift.expectedCash);
  const limit = shift.differenceLimit ?? 20;
  const standing = Math.min(shift.standingFloat ?? shift.openingFloat, counted);
  const result = verdict(difference);
  const ready = entered && !busy && waiting === 0 && (difference === 0 || note.trim() !== "");

  if (done) return <ShiftReportModal shift={done} onDone={onFinished} />;

  const close = async () => {
    setBusy(true);
    setError("");
    try {
      const sent = Object.fromEntries(DENOMINATIONS.filter((d) => Number(counts[d.key] || 0) > 0).map((d) => [d.key, Number(counts[d.key])]));
      setDone(await onClose(counted, note.trim() || null, sent, leave, handing?.id ?? null));
    } catch (e) {
      setError((e as PosError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`${handing ? "Hand over" : "Close shift"} · ${shift.till}`}
      description={
        others
          ? `This is ${shift.cashier}'s shift. Count the drawer, and either close it or hand the till on. Your name goes on the count.`
          : "Count the cash in the drawer. Mobile money and card are checked against the provider, not counted."
      }
      onClose={onCancel}
      dirty={entered}
      wide
      status={`Short or over by more than ${money(limit)} goes to a supervisor for approval.`}
      actions={
        <>
          <button type="button" onClick={onCancel} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Cancel
          </button>
          <button type="button" disabled={!ready} onClick={() => void close()} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
            {handing ? `Hand over to ${handing.name.split(" ")[0]}` : "Close shift"}
          </button>
        </>
      }
    >
      {waiting > 0 && (
        <p role="alert" className="mb-4 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-sm text-[#93370D]">
          {waiting} sale{waiting === 1 ? " is" : "s are"} still waiting to reach the server. Connect, let them send, then close the shift.
        </p>
      )}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <DrawerCount label="Cash in drawer" counts={counts} onChange={(key, value) => setCounts((c) => ({ ...c, [key]: value }))} />
          <div className="flex items-center justify-between border-t border-border pt-3">
            <span className="text-sm font-semibold">Counted</span>
            <span className="font-display text-[22px] font-semibold">{money(counted)}</span>
          </div>
        </div>
        <div className="space-y-4">
          <section aria-label="Shift summary" className="space-y-1.5 rounded-xl bg-[#F9FAFB] p-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Shift summary · {clock(shift.openedAt)} – {clock(new Date().toISOString())}
            </h3>
            <dl className="space-y-1.5">
              <Row label="Opening float" value={money(shift.openingFloat)} />
              <Row label={`Cash sales (${shift.cashSalesCount ?? 0})`} value={money(shift.cashSales ?? shift.cash)} />
              <Row label={`Cash refunds (${shift.cashRefundsCount ?? 0})`} value={shift.cashRefunds ? `−${money(shift.cashRefunds)}` : money(0)} />
              <div className="border-t border-border pt-1.5" />
              <Row label="Expected in drawer" value={money(shift.expectedCash)} strong />
              <Row label="Counted" value={money(counted)} strong />
              <Row label="Difference" value={entered ? result.text : "—"} strong tone={entered ? result.color : undefined} />
            </dl>
          </section>
          <section aria-label="Not in the drawer" className="space-y-1.5 rounded-xl bg-[#F9FAFB] p-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Not in the drawer</h3>
            <dl className="space-y-1.5">
              <Row label={`Mobile money (${shift.mobileMoneyCount ?? 0})`} value={money(shift.mobileMoney)} />
              <Row label={`Card (${shift.cardCount ?? 0})`} value={money(shift.card)} />
            </dl>
          </section>
          {entered && difference !== 0 && (
            <label className="block text-sm font-medium">
              Note on the difference
              <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm" />
            </label>
          )}
          {!!free.length && (
            <label className="block text-sm font-medium">
              Hand the till to
              <select value={handTo} onChange={(e) => setHandTo(e.target.value)} className="mt-1 h-11 w-full rounded-lg border border-border bg-white px-3 text-sm">
                <option value="">Nobody: just close the shift</option>
                {free.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {handing ? (
            <p className="rounded-lg bg-[#EFF8FF] px-3 py-2 text-sm text-[#175CD3]">
              Everything counted, {money(counted)}, stays in the drawer. {handing.name}'s shift opens on {shift.till} with that as the float.
            </p>
          ) : (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={leave} onChange={(e) => setLeave(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
              <span>Leave {money(standing)} in the drawer as tomorrow's float</span>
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

/** The shift report (Z report): what the till took and what the drawer held, to show or print. */
export function ShiftReportModal({ shift, onDone }: { shift: Shift; onDone: () => void }) {
  const result = verdict(shift.difference ?? 0);
  return (
    <Modal
      title={shift.handedOverTo ? "Till handed over" : "Shift closed"}
      description={`${shift.till} · ${shift.cashier}${shift.handedOverTo ? ` → ${shift.handedOverTo}` : ""}`}
      onClose={onDone}
      status={
        shift.approval === "PENDING"
          ? "The difference has gone to a supervisor for approval."
          : shift.approval === "APPROVED"
            ? "A supervisor approved the difference."
            : shift.approval === "REJECTED"
              ? "A supervisor did not accept the difference."
              : undefined
      }
      actions={
        <>
          <button type="button" onClick={() => window.print()} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Print report
          </button>
          <button type="button" onClick={onDone} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
            Done
          </button>
        </>
      }
    >
      <article aria-label={`Shift on ${shift.till}`} className="z-report space-y-4 text-sm">
        <header>
          <h3 className="font-display text-lg font-semibold">Shift report · {shift.till}</h3>
          <p className="text-xs text-muted-foreground">
            {shift.cashier} · {dayTime(shift.openedAt)}
            {shift.closedAt ? ` to ${dayTime(shift.closedAt)}` : ""}
          </p>
        </header>
        <dl className="space-y-1.5">
          <Row label={`Sales (${shift.sales})`} value={money(shift.total)} strong />
          <Row label="Opening float" value={money(shift.openingFloat)} />
          <Row label={`Cash sales (${shift.cashSalesCount ?? 0})`} value={money(shift.cashSales ?? shift.cash)} />
          <Row label={`Cash refunds (${shift.cashRefundsCount ?? 0})`} value={shift.cashRefunds ? `−${money(shift.cashRefunds)}` : money(0)} />
          <Row label="Expected in drawer" value={money(shift.expectedCash)} strong />
          <Row label="Counted" value={money(shift.countedCash ?? 0)} strong />
          <Row label="Difference" value={result.text} strong tone={result.color} />
          <div className="border-t border-border pt-1.5" />
          <Row label={`Mobile money (${shift.mobileMoneyCount ?? 0})`} value={money(shift.mobileMoney)} />
          <Row label={`Card (${shift.cardCount ?? 0})`} value={money(shift.card)} />
          {!!shift.voids && <Row label={`Voided sales (${shift.voids})`} value="not counted" />}
          <div className="border-t border-border pt-1.5" />
          <Row label="Left in the drawer" value={money(shift.leftInDrawer ?? 0)} strong />
        </dl>
        {shift.note && <p className="rounded-lg bg-[#F9FAFB] px-3 py-2 text-xs">“{shift.note}”</p>}
      </article>
    </Modal>
  );
}
