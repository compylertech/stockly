import { useEffect, useState } from "react";
import { PosError, pos, type Receipt } from "./api";
import { ReceiptView } from "./Till";
import type { TillSale } from "./lib/queue";

const money = (n: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(n);

export function Sales({ everyone, queued }: { everyone: boolean; queued: TillSale[] }) {
  const [sales, setSales] = useState<Receipt[] | null>(null);
  const [open, setOpen] = useState<Receipt | null>(null);
  const LABEL = { waiting: "Waiting to send", sent: "Sent", held: "Held for review" } as const;
  const [error, setError] = useState("");
  useEffect(() => {
    pos
      .sales()
      .then(setSales)
      .catch((e: PosError) => setError(e.message));
  }, []);
  if (open)
    return (
      <div className="space-y-4">
        <ReceiptView receipt={open} />
        <div className="text-center">
          <button type="button" onClick={() => setOpen(null)} className="h-10 rounded-md border border-border px-4 text-sm">
            Back to sales
          </button>
        </div>
      </div>
    );
  return (
    <section aria-label="Sales" className="card-elevated p-4">
      <h2 className="font-display text-xl">{everyone ? "Recent sales" : "Your recent sales"}</h2>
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
              <span>{money(s.total)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
