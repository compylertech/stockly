import { useEffect, useState } from "react";
import { PosError, pos, type Receipt } from "./api";
import { ReceiptView } from "./Till";

const money = (n: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(n);

export function Sales({ everyone }: { everyone: boolean }) {
  const [sales, setSales] = useState<Receipt[] | null>(null);
  const [open, setOpen] = useState<Receipt | null>(null);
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
