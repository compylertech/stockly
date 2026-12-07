import { useCallback, useEffect, useState } from "react";
import { PosError, pos, type Receipt } from "./api";
import { Approvals, AskUndo } from "./Undo";
import { ReceiptView } from "./Till";
import type { TillSale } from "./lib/queue";

const money = (n: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(n);

export function Sales({ everyone, queued, canDecide }: { everyone: boolean; queued: TillSale[]; canDecide: boolean }) {
  const [sales, setSales] = useState<Receipt[] | null>(null);
  const [open, setOpen] = useState<Receipt | null>(null);
  const LABEL = { waiting: "Waiting to send", sent: "Sent", held: "Held for review" } as const;
  const [error, setError] = useState("");
  const [undoing, setUndoing] = useState<Receipt | null>(null);
  const [asked, setAsked] = useState("");
  const load = useCallback(
    () =>
      pos
        .sales()
        .then(setSales)
        .catch((e: PosError) => setError(e.message)),
    [],
  );
  useEffect(() => void load(), [load]);
  if (undoing)
    return (
      <AskUndo
        receipt={undoing}
        onCancel={() => setUndoing(null)}
        onDone={() => {
          setAsked(`Asked for approval to take back ${undoing.number}.`);
          setUndoing(null);
          setOpen(null);
          void load();
        }}
      />
    );
  if (open)
    return (
      <div className="space-y-4">
        <ReceiptView receipt={open} />
        {open.undone && <p className="mx-auto max-w-sm rounded-lg bg-secondary px-3 py-2 text-center text-sm">{open.undone}</p>}
        <div className="flex justify-center gap-2">
          {open.status === "COMPLETED" && (open.lines.some((l) => (l.refunded ?? 0) < l.count) || !open.lines.length) && (
            <button type="button" onClick={() => setUndoing(open)} className="h-10 rounded-md border border-border px-4 text-sm">
              Void or refund
            </button>
          )}
          <button type="button" onClick={() => setOpen(null)} className="h-10 rounded-md border border-border px-4 text-sm">
            Back to sales
          </button>
        </div>
      </div>
    );
  return (
    <div className="space-y-4">
      <Approvals canDecide={canDecide} onChanged={() => void load()} />
      <section aria-label="Sales" className="card-elevated p-4">
        <h2 className="font-display text-xl">{everyone ? "Recent sales" : "Your recent sales"}</h2>
        {asked && (
          <p role="status" className="mt-2 text-sm">
            {asked}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        )}
        {queued.filter((q) => q.status !== "sent").length > 0 && (
          <div className="mt-3 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] p-3">
            <h3 className="text-sm font-medium text-[#93370D]">Sold on this till, not yet recorded on the server</h3>
            <ul aria-label="Sales waiting" className="mt-1 divide-y divide-[#FEDF89] text-sm">
              {queued
                .filter((q) => q.status !== "sent")
                .map((q) => (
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
        {sales && !sales.length && <p className="mt-2 text-sm text-muted-foreground">No sales yet.</p>}
        <ul className="mt-2 divide-y divide-border">
          {(sales ?? []).map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => setOpen(s)} className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm">
                <span>
                  <span className="font-medium">{s.number}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short" }).format(new Date(s.soldAt))}
                    {everyone ? ` · ${s.cashier}` : ""}
                  </span>
                </span>
                <span>
                  {s.status && s.status !== "COMPLETED" && <b className="mr-2 text-xs">{s.status === "CANCELLED" ? "Voided" : "Refunded"}</b>}
                  {s.status === "COMPLETED" && (s.refunded ?? 0) > 0 && <b className="mr-2 text-xs">Part refunded</b>}
                  {s.stockShort && <b className="mr-2 text-xs text-[#93370D]">Stock short</b>}
                  {money(s.total)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
