import { useCallback, useEffect, useMemo, useState } from "react";
import { PosError, pos, type Receipt, type SalesPage, type Till } from "./api";
import { Loader, OnlinePayments } from "@stockly/ui";
import { Approvals, AskUndo } from "./Undo";
import { ReceivedBanner } from "./PaystackReview";
import { useReceived } from "./useReceived";
import type { TillSale } from "./lib/queue";

const money = (n: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(n);
const time = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeStyle: "short" }).format(new Date(iso));
const METHOD: Record<string, string> = { CASH: "Cash", CARD: "Card", MOBILE_MONEY: "Mobile money", ROOM: "Charged to room" };
const today = () => new Date().toLocaleDateString("en-CA");

/** The reconciliation's calls, as the POS makes them. */
const onlineApi = {
  unclaimed: pos.onlineUnclaimed,
  report: pos.onlineReport,
  check: (reference: string) => pos.onlineStatus(reference),
  refund: pos.onlineRefund,
  handled: pos.onlineHandled,
};

const pill = (status: string, refunded: number) =>
  status === "CANCELLED"
    ? { text: "Voided", cls: "bg-[#FEF3F2] text-[#B42318]" }
    : status === "REFUNDED"
      ? { text: "Refunded", cls: "bg-[#FFFAEB] text-[#B54708]" }
      : refunded > 0
        ? { text: `Refunded ${refunded.toFixed(2)}`, cls: "bg-[#FFFAEB] text-[#B54708]" }
        : { text: "Completed", cls: "bg-[#ECFDF3] text-[#067647]" };

/**
 * Every sale of a day, a page at a time: the day's figures, filters, the list, and one sale's receipt to print, refund or void. What is sold
 * on this till but not yet sent shows apart, since the server doesn't know it yet.
 */
export function Sales({
  everyone,
  queued,
  waiting,
  canDecide,
  canRefund,
  canVoid,
  canSettle,
  paystack,
}: {
  /** May refund a Paystack payment that is on no sale, or mark it handled. */
  canSettle: boolean;
  /** Card and mobile money go through Paystack's checkout here. */
  paystack: boolean;
  everyone: boolean;
  queued: TillSale[];
  waiting: number;
  canDecide: boolean;
  canRefund: boolean;
  canVoid: boolean;
}) {
  const [day, setDay] = useState(today());
  const [till, setTill] = useState("");
  const [method, setMethod] = useState("");
  const [text, setText] = useState("");
  const [typed, setTyped] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<SalesPage | null>(null);
  const [tills, setTills] = useState<Till[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Receipt | null>(null);
  const [undoing, setUndoing] = useState<"VOID" | "REFUND" | null>(null);
  const [asked, setAsked] = useState("");
  const [reconciling, setReconciling] = useState(false);
  const received = useReceived(paystack);
  const zone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);
  const LABEL = { waiting: "Waiting to send", sent: "Sent", held: "Held for review" } as const;

  // A search waits for a pause in typing.
  useEffect(() => {
    const timer = setTimeout(() => (setText(typed), setPage(0)), 300);
    return () => clearTimeout(timer);
  }, [typed]);
  useEffect(() => void pos.tills().then(setTills).catch(() => {}), []);

  const load = useCallback(
    () =>
      pos
        .salesSearch({ day, zone, till, method, q: text, page })
        .then((d) => (setData(d), setError("")))
        .catch((e: PosError) => setError(e.code === "SERVER_UNAVAILABLE" ? "Sales need a connection. What was sold on this till is below." : e.message)),
    [day, zone, till, method, text, page],
  );
  useEffect(() => void load(), [load]);

  const choose = (id: string) => pos.sale(id).then(setOpen).catch((e: PosError) => setError(e.message));
  const kpis = data?.kpis;
  const lastDay = data ? Math.max(0, Math.ceil(data.total / data.size) - 1) : 0;
  const field = "mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm";
  const waitingSales = queued.filter((q) => q.status !== "sent");

  if (open && undoing)
    return (
      <AskUndo
        receipt={open}
        start={undoing}
        onCancel={() => setUndoing(null)}
        onDone={() => {
          setAsked(`Asked for approval to take back ${open.number}.`);
          setUndoing(null);
          setOpen(null);
          void load();
        }}
      />
    );

  const kpi = (label: string, value: string, hint: string) => (
    <div className="rounded-2xl border border-border bg-white p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-display text-[24px] font-semibold leading-tight">{value}</div>
      <div className="text-xs text-muted-foreground">{hint}</div>
    </div>
  );
  const change = kpis && kpis.averageBefore > 0 ? kpis.average - kpis.averageBefore : null;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-2xl font-semibold">Sales</h2>
        <p className="text-sm text-muted-foreground">{everyone ? "Every sale from this workspace's tills. Select one to see its receipt, refund or void it." : "Your sales. Select one to see its receipt."}</p>
      </div>
      <Approvals canDecide={canDecide} onChanged={() => void load()} />
      <ReceivedBanner rows={received.rows} canSettle={canSettle} onChanged={() => void received.reload()} />
      {everyone && paystack && (
        <details className="card-elevated p-4" onToggle={(e) => setReconciling((e.currentTarget as HTMLDetailsElement).open)}>
          <summary className="cursor-pointer text-sm font-semibold">Paystack payments · reconciliation</summary>
          {reconciling && (
            <div className="mt-3">
              <OnlinePayments api={onlineApi} canSettle={canSettle} onChanged={() => void received.reload()} />
            </div>
          )}
        </details>
      )}
      {asked && (
        <p role="status" className="text-sm">
          {asked}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-sm text-[#93370D]">
          {error}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis ? (
          <>
            {kpi(day === today() ? "Takings today" : "Takings", money(kpis.takings), `${kpis.sales} sale${kpis.sales === 1 ? "" : "s"} · ${kpis.tills} till${kpis.tills === 1 ? "" : "s"}`)}
            {kpi("Average sale", money(kpis.average), change === null ? "No sales the day before" : `${change >= 0 ? "Up" : "Down"} from ${money(kpis.averageBefore)} the day before`)}
            {kpi("Refunds and voids", money(kpis.refunds), `${kpis.refundCount} refund${kpis.refundCount === 1 ? "" : "s"} · ${kpis.voidCount} void${kpis.voidCount === 1 ? "" : "s"}`)}
            {kpi("Waiting to send", `${waiting} sale${waiting === 1 ? "" : "s"}`, waiting ? "Sends when the till is online" : "Everything is sent")}
          </>
        ) : (
          <div className="sm:col-span-2 lg:col-span-4">
            <Loader compact label="Loading sales…" />
          </div>
        )}
      </div>

      {waitingSales.length > 0 && (
        <div className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] p-3">
          <h3 className="text-sm font-medium text-[#93370D]">Sold on this till, not yet recorded on the server</h3>
          <ul aria-label="Sales waiting" className="mt-1 divide-y divide-[#FEDF89] text-sm">
            {waitingSales.map((q) => (
              <li key={q.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <span>
                  <span className="font-mono text-xs">{q.localNo}</span> · {q.lines.map((l) => `${l.count} × ${l.name}`).join(", ")}
                  {q.problem && <span className="block text-xs">{q.problem}</span>}
                </span>
                <span className="text-xs font-medium">
                  {money(q.total)} · {LABEL[q.status]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <section aria-label="Sales" className="rounded-2xl border border-border bg-white p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="text-xs font-medium sm:col-span-1">
              Search
              <input type="search" aria-label="Search receipt number or item" className={field} placeholder="Receipt number or item" value={typed} onChange={(e) => setTyped(e.target.value)} />
            </label>
            <label className="text-xs font-medium">
              Day
              <input type="date" className={field} value={day} max={today()} onChange={(e) => (setDay(e.target.value || today()), setPage(0))} />
            </label>
            <label className="text-xs font-medium">
              Till
              <select className={field} value={till} onChange={(e) => (setTill(e.target.value), setPage(0))}>
                <option value="">All tills</option>
                {tills.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium">
              Paid by
              <select className={field} value={method} onChange={(e) => (setMethod(e.target.value), setPage(0))}>
                <option value="">Any payment</option>
                {Object.entries(METHOD).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>

          
          {data && !data.rows.length && (
            <p className="mt-6 text-sm text-muted-foreground">{text || till || method ? "No sale matches that." : day === today() ? "No sales today. They appear here as they are made." : "No sales on that day."}</p>
          )}
          {data && !!data.rows.length && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Receipt</th>
                    <th className="py-2 pr-3 font-medium">Time</th>
                    <th className="py-2 pr-3 font-medium">Items</th>
                    <th className="py-2 pr-3 font-medium">Paid by</th>
                    <th className="py-2 pr-3 text-right font-medium">Total (GH₵)</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => {
                    const p = pill(r.status, r.refunded);
                    return (
                      <tr key={r.id} className={`border-t border-border ${open?.id === r.id ? "bg-primary-soft" : ""}`}>
                        <td className="py-2.5 pr-3 font-mono text-xs">
                          <button type="button" onClick={() => void choose(r.id)} className="underline-offset-2 hover:underline">
                            {r.number}
                          </button>
                        </td>
                        <td className="py-2.5 pr-3 text-muted-foreground">{time(r.at)}</td>
                        <td className="max-w-[220px] truncate py-2.5 pr-3" title={r.items}>
                          {r.items}
                        </td>
                        <td className="py-2.5 pr-3 text-muted-foreground">{r.methods.map((m) => METHOD[m] ?? m).join(", ")}</td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">{r.total.toFixed(2)}</td>
                        <td className="py-2.5">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${p.cls}`}>{p.text}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {data && data.total > 0 && (
            <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Showing {data.page * data.size + 1}–{Math.min(data.total, (data.page + 1) * data.size)} of {data.total} sale{data.total === 1 ? "" : "s"}
              </span>
              <span className="flex gap-2">
                <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="h-9 rounded-lg border border-border px-3 text-sm disabled:opacity-40">
                  Previous
                </button>
                <button type="button" disabled={page >= lastDay} onClick={() => setPage(page + 1)} className="h-9 rounded-lg border border-border px-3 text-sm disabled:opacity-40">
                  Next
                </button>
              </span>
            </div>
          )}
        </section>

        <aside aria-label="Receipt" className="h-fit space-y-3 rounded-2xl border border-border bg-white p-4">
          {!open ? (
            <p className="text-sm text-muted-foreground">Select a sale to see its receipt.</p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs text-muted-foreground">{open.number}</div>
                  <div className="font-display text-[28px] font-semibold leading-tight">{money(open.total)}</div>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${pill(open.status ?? "COMPLETED", open.refunded ?? 0).cls}`}>{pill(open.status ?? "COMPLETED", open.refunded ?? 0).text}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {time(open.soldAt)} · served by {open.cashier}
              </p>
              <ul className="divide-y divide-border text-sm">
                {open.lines.map((l, i) => (
                  <li key={i} className="flex justify-between gap-2 py-1.5">
                    <span>
                      {l.count} × {l.name}
                      {(l.refunded ?? 0) > 0 && <span className="block text-xs text-muted-foreground">{l.refunded} refunded</span>}
                    </span>
                    <span className="tabular-nums">{money(l.total)}</span>
                  </li>
                ))}
              </ul>
              <dl className="space-y-1 border-t border-border pt-2 text-sm text-muted-foreground">
                {!!open.discount && (
                  <div className="flex justify-between">
                    <dt>Discount{open.discountReason ? ` · ${open.discountReason}` : ""}</dt>
                    <dd>−{money(open.discount)}</dd>
                  </div>
                )}
                {!!open.tax && (
                  <div className="flex justify-between">
                    <dt>Tax included</dt>
                    <dd>{money(open.tax)}</dd>
                  </div>
                )}
                {open.payments.map((p, i) => (
                  <div key={i} className="flex justify-between">
                    <dt>{METHOD[p.method] ?? p.method}</dt>
                    <dd>{money(p.amount)}</dd>
                  </div>
                ))}
                {open.change > 0 && (
                  <div className="flex justify-between">
                    <dt>Change</dt>
                    <dd>{money(open.change)}</dd>
                  </div>
                )}
              </dl>
              {open.stockShort && <p className="rounded-lg bg-[#FFFAEB] px-3 py-2 text-xs text-[#93370D]">Stock short: {open.stockShort}</p>}
              {open.undone && <p className="rounded-lg bg-secondary px-3 py-2 text-xs">{open.undone}</p>}
              <div className="grid grid-cols-3 gap-2">
                <button type="button" onClick={() => window.print()} className="h-10 rounded-lg border border-border bg-white text-sm">
                  Print
                </button>
                {canRefund && open.status === "COMPLETED" && (open.lines.some((l) => (l.refunded ?? 0) < l.count) || !open.lines.length) && (
                  <button type="button" onClick={() => setUndoing("REFUND")} className="h-10 rounded-lg border border-border bg-white text-sm">
                    Refund
                  </button>
                )}
                {canVoid && open.status === "COMPLETED" && !(open.refunded ?? 0) && (
                  <button type="button" onClick={() => setUndoing("VOID")} className="h-10 rounded-lg border border-border bg-white text-sm font-medium text-danger">
                    Void
                  </button>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
