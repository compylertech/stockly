import { useCallback, useEffect, useState } from "react";

/** One Paystack checkout the till started, and where it went. */
export interface OnlineRow {
  reference: string;
  amount: number;
  method: "CARD" | "MOBILE_MONEY";
  /** WAITING: the customer hasn't finished. */
  status: "PAID" | "WAITING" | "FAILED";
  startedAt: string;
  paidAt: string | null;
  cashier: string;
  tabId: string | null;
  /** Where a paid one went. UNCLAIMED is the one someone has to deal with. */
  state: "UNCLAIMED" | "ON_SALE" | "ON_TAB" | "REFUNDED" | "HANDLED";
  label: string | null;
  note: string | null;
}
export interface OnlineTotals {
  started: number;
  paidCount: number;
  paid: number;
  onSales: number;
  unclaimed: number;
  unclaimedCount: number;
  refunded: number;
  handled: number;
  failed: number;
  waiting: number;
}
/** What the screen needs from whichever app shows it. */
export interface OnlineApi {
  unclaimed: () => Promise<OnlineRow[]>;
  report: (from: string, to: string) => Promise<{ rows: OnlineRow[]; totals: OnlineTotals }>;
  check: (reference: string) => Promise<unknown>;
  refund: (reference: string, note: string) => Promise<unknown>;
  handled: (reference: string, note: string) => Promise<unknown>;
}

const cedis = (n: number) => `GH₵${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const day = (d: Date) => d.toISOString().slice(0, 10);
const NAME = { CARD: "Card", MOBILE_MONEY: "Mobile money" } as const;
const RANGES = [
  ["7", "Last 7 days"],
  ["14", "Last 14 days"],
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
] as const;

/** How a row reads: what Paystack says, and where the money went. */
function Where({ row }: { row: OnlineRow }) {
  if (row.status === "WAITING") return <span className="rounded-full bg-[#EFF8FF] px-2 py-0.5 text-xs text-[#175CD3]">Waiting for the customer</span>;
  if (row.status === "FAILED") return <span className="rounded-full bg-[#F2F4F7] px-2 py-0.5 text-xs text-[#475467]">Failed, nothing taken</span>;
  if (row.state === "UNCLAIMED") return <span className="rounded-full bg-[#FFFAEB] px-2 py-0.5 text-xs font-medium text-[#93370D]">Paid, not on a sale</span>;
  const text = row.state === "ON_SALE" ? `On sale ${row.label ?? ""}` : row.state === "ON_TAB" ? `On tab ${row.label ?? ""}` : (row.label ?? row.state);
  return (
    <span className="rounded-full bg-[#ECFDF3] px-2 py-0.5 text-xs text-[#067647]">
      {text.trim()}
      {row.note ? ` · ${row.note}` : ""}
    </span>
  );
}

/**
 * Paystack checkouts and where each went. `pending` lists the ones that were paid, or are still open, and are on no sale: the till's own,
 * or everyone's for a manager. Otherwise it is the reconciliation of a stretch of days, with totals. A manager can refund a paid one on
 * Paystack, or mark it handled with a note; anyone can ask Paystack again about one still open.
 */
export function OnlinePayments({ api, canSettle, pending = false, onChanged }: { api: OnlineApi; canSettle: boolean; pending?: boolean; onChanged?: () => void }) {
  const [range, setRange] = useState("14");
  const [data, setData] = useState<{ rows: OnlineRow[]; totals: OnlineTotals | null } | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState("");
  const [asking, setAsking] = useState<{ row: OnlineRow; kind: "refund" | "handled" } | null>(null);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      if (pending) setData({ rows: await api.unclaimed(), totals: null });
      else {
        const to = new Date();
        const from = new Date(to.getTime() - (Number(range) - 1) * 86_400_000);
        setData(await api.report(day(from), day(to)));
      }
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [api, pending, range]);
  useEffect(() => void load(), [load]);

  const act = async (reference: string, run: () => Promise<unknown>, done: string) => {
    setBusy(reference);
    setError("");
    setSaved("");
    try {
      await run();
      setSaved(done);
      setAsking(null);
      setNote("");
      await load();
      onChanged?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const rows = data?.rows ?? [];
  const t = data?.totals;
  return (
    <section aria-label="Online payments" className="space-y-3">
      {!pending && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="max-w-xl text-sm text-muted-foreground">
            Every card and mobile money payment taken through Paystack's checkout, and the sale or tab it went to. A payment that was taken but is on no sale needs dealing with.
          </p>
          <label className="text-sm">
            <span className="sr-only">Period</span>
            <select aria-label="Period" className="h-10 rounded-md border border-border bg-white px-2 text-sm" value={range} onChange={(e) => setRange(e.target.value)}>
              {RANGES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {t && (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Totals">
          {(
            [
              ["Paid through Paystack", cedis(t.paid), `${t.paidCount} payment${t.paidCount === 1 ? "" : "s"}`],
              ["On sales and tabs", cedis(t.onSales), ""],
              ["Paid, not on a sale", cedis(t.unclaimed), `${t.unclaimedCount} to deal with`],
              ["Refunded or handled", cedis(t.refunded + t.handled), `${t.failed} failed · ${t.waiting} waiting`],
            ] as const
          ).map(([label, value, sub]) => (
            <div key={label} className={`rounded-xl border p-3 ${label === "Paid, not on a sale" && t.unclaimedCount ? "border-[#FEDF89] bg-[#FFFAEB]" : "border-border bg-white"}`}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-display text-lg font-semibold">{value}</dd>
              {sub && <dd className="text-xs text-muted-foreground">{sub}</dd>}
            </div>
          ))}
        </dl>
      )}
      {saved && (
        <p role="status" className="text-sm">
          {saved}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
      {data && !rows.length && <p className="text-sm text-muted-foreground">{pending ? "Nothing is waiting: every Paystack payment is on a sale." : "No Paystack checkouts in this period."}</p>}
      {!!rows.length && (
        <ul className="divide-y divide-border rounded-xl border border-border bg-white">
          {rows.map((r) => (
            <li key={r.reference} aria-label={`${cedis(r.amount)} ${NAME[r.method]} ${r.reference.slice(-6)}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 text-sm">
              <span className="min-w-24 font-semibold">{cedis(r.amount)}</span>
              <span className="min-w-40 flex-1">
                <span className="block">
                  {NAME[r.method]} · {r.cashier || "—"}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {when(r.startedAt)} · ref …{r.reference.slice(-6)}
                </span>
              </span>
              <Where row={r} />
              <span className="flex gap-2">
                {r.status === "WAITING" && (
                  <button type="button" disabled={busy === r.reference} onClick={() => void act(r.reference, () => api.check(r.reference), "Asked Paystack again.")} className="h-9 rounded-md border border-border px-3">
                    Check now
                  </button>
                )}
                {canSettle && r.status === "PAID" && r.state === "UNCLAIMED" && (
                  <>
                    <button type="button" disabled={busy === r.reference} onClick={() => (setAsking({ row: r, kind: "refund" }), setNote(""))} className="h-9 rounded-md border border-border px-3">
                      Refund
                    </button>
                    <button type="button" disabled={busy === r.reference} onClick={() => (setAsking({ row: r, kind: "handled" }), setNote(""))} className="h-9 rounded-md border border-border px-3">
                      Mark handled
                    </button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {pending && !!rows.some((r) => r.status === "PAID") && (
        <p className="text-xs text-muted-foreground">
          To use a payment, take a sale or a tab share for exactly the same amount and choose “Use a payment already received”. {canSettle ? "Or refund it to the customer on Paystack." : "A manager can refund it to the customer."}
        </p>
      )}
      {asking && (
        <form
          aria-label={asking.kind === "refund" ? "Refund on Paystack" : "Mark handled"}
          className="space-y-2 rounded-xl border border-border bg-muted p-3 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            const { row, kind } = asking;
            void act(row.reference, () => (kind === "refund" ? api.refund(row.reference, note.trim()) : api.handled(row.reference, note.trim())), kind === "refund" ? `${cedis(row.amount)} is being refunded on Paystack.` : "Marked as handled.");
          }}
        >
          <p className="font-medium">
            {asking.kind === "refund"
              ? `Refund ${cedis(asking.row.amount)} to the customer on Paystack?`
              : `Mark ${cedis(asking.row.amount)} as dealt with outside the till?`}
          </p>
          <label className="block">
            {asking.kind === "refund" ? "Note (optional)" : "How was it dealt with?"}
            <input className="mt-1 h-10 w-full rounded-md border border-border bg-white px-3" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={asking.kind === "refund" ? "Customer left without the order" : "Repaid in cash, or belongs to sale R…"} required={asking.kind === "handled"} />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={!!busy || (asking.kind === "handled" && note.trim().length < 3)} className="h-9 rounded-md bg-primary px-3 text-primary-foreground disabled:opacity-50">
              {asking.kind === "refund" ? "Refund on Paystack" : "Mark handled"}
            </button>
            <button type="button" onClick={() => setAsking(null)} className="h-9 rounded-md border border-border bg-white px-3">
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
