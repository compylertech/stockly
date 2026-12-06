import { Minus, Plus, Printer } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PosError, pos, type MenuItem, type Me, type Payment, type Receipt } from "./api";

const money = (n: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(n);
const METHODS: [Payment["method"], string][] = [
  ["CASH", "Cash"],
  ["CARD", "Card"],
  ["MOBILE_MONEY", "Mobile money"],
];
const newId = () => crypto.randomUUID();

export function Till({ me }: { me: Me }) {
  const [menu, setMenu] = useState<MenuItem[] | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [method, setMethod] = useState<Payment["method"]>("CASH");
  const [given, setGiven] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  // One id per sale attempt: if the answer is lost and the cashier presses again, the sale is not made twice.
  const [attempt, setAttempt] = useState(newId);
  const manager = me.permissions.includes("POS_MANAGE");

  const load = useCallback(
    () =>
      pos
        .menu()
        .then(setMenu)
        .catch((e: PosError) => setError(e.message)),
    [],
  );
  useEffect(() => void load(), [load]);

  const priced = useMemo(() => (menu ?? []).filter((m) => m.price !== null), [menu]);
  const lines = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, count]) => ({ item: priced.find((m) => m.id === id)!, count }))
        .filter((l) => l.item),
    [cart, priced],
  );
  const total = Math.round(lines.reduce((sum, l) => sum + (l.item.price ?? 0) * l.count, 0) * 100) / 100;
  const tendered = given === "" ? total : Number(given);
  const change = method === "CASH" ? Math.max(0, Math.round((tendered - total) * 100) / 100) : 0;

  const change_ = (id: string, by: number) => {
    setAttempt(newId());
    setCart((c) => {
      const next = { ...c, [id]: (c[id] ?? 0) + by };
      if (next[id] <= 0) delete next[id];
      return next;
    });
  };

  const complete = async () => {
    setBusy(true);
    setError("");
    try {
      const amount = method === "CASH" ? tendered : total;
      const done = await pos.sell({ requestId: attempt, lines: lines.map((l) => ({ recipeId: l.item.id, count: l.count })), payments: [{ method, amount }] });
      setReceipt(done);
      setCart({});
      setGiven("");
      setAttempt(newId());
    } catch (e) {
      setError((e as PosError).message);
    } finally {
      setBusy(false);
    }
  };

  if (receipt) return <ReceiptView receipt={receipt} onDone={() => (setReceipt(null), void load())} />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section aria-label="Menu">
        {menu && !menu.length && (
          <p className="text-sm text-muted-foreground">Nothing is on the menu yet. A dish appears here once an approver has activated its recipe in Stockly.</p>
        )}
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(menu ?? []).map((m) => (
            <li key={m.id} className="card-elevated flex flex-col justify-between gap-3 p-4">
              <div>
                <div className="font-medium">{m.name}</div>
                <div className="text-xs text-muted-foreground">{m.department}</div>
              </div>
              {m.price === null ? (
                manager ? (
                  <SetPrice item={m} onSaved={load} />
                ) : (
                  <span className="text-xs text-muted-foreground">No price yet</span>
                )
              ) : (
                <div className="flex items-center justify-between">
                  <span className="font-medium">{money(m.price)}</span>
                  <button
                    type="button"
                    aria-label={`Add ${m.name}`}
                    onClick={() => change_(m.id, 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <aside aria-label="Sale" className="card-elevated h-fit space-y-4 p-4">
        <h2 className="font-display text-xl">Sale</h2>
        {!lines.length ? (
          <p className="text-sm text-muted-foreground">Add something from the menu.</p>
        ) : (
          <ul className="divide-y divide-border">
            {lines.map((l) => (
              <li key={l.item.id} className="flex items-center gap-2 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{l.item.name}</span>
                <button
                  type="button"
                  aria-label={`Fewer ${l.item.name}`}
                  onClick={() => change_(l.item.id, -1)}
                  className="h-8 w-8 rounded-md border border-border"
                >
                  <Minus className="mx-auto h-3.5 w-3.5" />
                </button>
                <span aria-label={`${l.item.name} count`} className="w-6 text-center">
                  {l.count}
                </span>
                <button
                  type="button"
                  aria-label={`More ${l.item.name}`}
                  onClick={() => change_(l.item.id, 1)}
                  className="h-8 w-8 rounded-md border border-border"
                >
                  <Plus className="mx-auto h-3.5 w-3.5" />
                </button>
                <span className="w-20 text-right">{money((l.item.price ?? 0) * l.count)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-baseline justify-between border-t border-border pt-3">
          <span className="text-sm text-muted-foreground">Total</span>
          <span aria-label="Total" className="font-display text-2xl">
            {money(total)}
          </span>
        </div>
        <div className="grid gap-3">
          <label className="block text-sm font-medium">
            Paid by
            <select
              className="mt-1 h-11 w-full rounded-md border border-border bg-white px-3 text-sm"
              value={method}
              onChange={(e) => setMethod(e.target.value as Payment["method"])}
            >
              {METHODS.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {method === "CASH" && (
            <label className="block text-sm font-medium">
              Cash received
              <input
                className="mt-1 h-11 w-full rounded-md border border-border bg-white px-3 text-right text-sm"
                inputMode="decimal"
                value={given}
                placeholder={total ? total.toFixed(2) : "0.00"}
                onChange={(e) => setGiven(e.target.value.replace(/[^0-9.]/g, ""))}
              />
              <span className="mt-1 block text-xs text-muted-foreground">Change: {money(change)}</span>
            </label>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={busy || !lines.length || (method === "CASH" && tendered < total)}
          onClick={complete}
          className="h-12 w-full rounded-md bg-primary text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          {busy ? "Recording…" : `Complete sale · ${money(total)}`}
        </button>
      </aside>
    </div>
  );
}

function SetPrice({ item, onSaved }: { item: MenuItem; onSaved: () => void }) {
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await pos.setPrice(item.id, Number(price));
          onSaved();
        } catch (err) {
          setError((err as PosError).message);
        }
      }}
    >
      <input
        aria-label={`Price for ${item.name}`}
        className="h-9 w-full rounded-md border border-border bg-white px-2 text-right text-sm"
        inputMode="decimal"
        value={price}
        placeholder="Set price"
        onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))}
      />
      <button type="submit" disabled={!price || Number(price) <= 0} className="h-9 rounded-md border border-border px-3 text-sm disabled:opacity-50">
        Save
      </button>
      {error && (
        <span role="alert" className="sr-only">
          {error}
        </span>
      )}
    </form>
  );
}

export function ReceiptView({ receipt, onDone }: { receipt: Receipt; onDone?: () => void }) {
  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(receipt.soldAt));
  return (
    <article aria-label={`Receipt ${receipt.number}`} className="card-elevated mx-auto max-w-sm space-y-3 p-6 text-sm">
      <header className="text-center">
        <h2 className="font-display text-xl">Receipt {receipt.number}</h2>
        <p className="text-xs text-muted-foreground">
          {when} · {receipt.cashier}
        </p>
        {receipt.alreadyRecorded && <p className="mt-1 text-xs text-muted-foreground">This sale had already been recorded.</p>}
      </header>
      <ul className="divide-y divide-border">
        {receipt.lines.map((l) => (
          <li key={l.name} className="flex justify-between py-1.5">
            <span>
              {l.count} × {l.name}
            </span>
            <span>{money(l.total)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 border-t border-border pt-2">
        <div className="flex justify-between font-medium">
          <dt>Total</dt>
          <dd>{money(receipt.total)}</dd>
        </div>
        {receipt.payments.map((p, i) => (
          <div key={i} className="flex justify-between text-muted-foreground">
            <dt>{p.method.replace("_", " ").toLowerCase()}</dt>
            <dd>{money(p.amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between">
          <dt>Change</dt>
          <dd>{money(receipt.change)}</dd>
        </div>
      </dl>
      {onDone && (
        <div className="flex gap-2 pt-2">
          <button type="button" onClick={() => window.print()} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-md border border-border">
            <Printer className="h-4 w-4" /> Print
          </button>
          <button type="button" onClick={onDone} className="h-11 flex-1 rounded-md bg-primary text-primary-foreground">
            New sale
          </button>
        </div>
      )}
    </article>
  );
}
