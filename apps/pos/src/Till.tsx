import { Minus, Plus, Printer } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PosError, pos, type MenuItem, type Me, type Payment, type Receipt } from "./api";
import { recall, recordTillSale, remember } from "./lib/queue";
import type { useTillQueue } from "./useTillQueue";

const money = (n: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(n);
const METHODS: [Payment["method"], string][] = [
  ["CASH", "Cash"],
  ["CARD", "Card"],
  ["MOBILE_MONEY", "Mobile money"],
];
const newId = () => crypto.randomUUID();

export function Till({ me, queue, onNoShift }: { me: Me; queue: ReturnType<typeof useTillQueue>; onNoShift?: () => void }) {
  const [menu, setMenu] = useState<MenuItem[] | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [method, setMethod] = useState<Payment["method"]>("CASH");
  const [given, setGiven] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [note, setNote] = useState("");
  // Set when the menu is the one remembered from the last time the server answered.
  const [staleAt, setStaleAt] = useState<number | null>(null);
  // One id per sale attempt: if the answer is lost and the cashier presses again, the sale is not made twice.
  const [attempt, setAttempt] = useState(newId);
  const manager = me.permissions.includes("POS_MANAGE");

  const load = useCallback(
    () =>
      pos
        .menu()
        .then((items) => (setMenu(items), setStaleAt(null), void remember("menu", items)))
        .catch(async (e: PosError) => {
          const known = e.code === "SERVER_UNAVAILABLE" ? await recall<MenuItem[]>("menu") : undefined;
          if (known) setMenu(known.value), setStaleAt(known.at);
          else setError(e.message);
        }),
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

  const finish = (done: Receipt, saidSo = "") => {
    setReceipt(done);
    setNote(saidSo);
    setCart({});
    setGiven("");
    setAttempt(newId());
  };

  /** No connection: the sale goes on disk, under the till's own number, and is sent when the server can be reached. */
  const keepHere = async (payments: Payment[]) => {
    const saved = await recordTillSale({
      id: attempt,
      lines: lines.map((l) => ({ recipeId: l.item.id, name: l.item.name, count: l.count, price: l.item.price ?? 0 })),
      payments,
      total,
    });
    // What was sold comes off what the till thinks is left, so the next customer isn't promised it too.
    const sold = new Map(lines.map((l) => [l.item.id, l.count]));
    const reduced = (menu ?? []).map((m) =>
      m.available !== undefined && sold.has(m.id) ? { ...m, available: Math.max(0, m.available - sold.get(m.id)!) } : m,
    );
    setMenu(reduced);
    void remember("menu", reduced);
    finish(
      {
        id: saved.id,
        number: saved.localNo,
        total,
        paid: payments.reduce((sum, p) => sum + p.amount, 0),
        change,
        soldAt: new Date(saved.soldAt).toISOString(),
        cashier: me.name,
        lines: lines.map((l) => ({ name: l.item.name, count: l.count, unitPrice: l.item.price ?? 0, total: (l.item.price ?? 0) * l.count })),
        payments,
        alreadyRecorded: false,
      },
      "Saved on this till. It will be sent to the server when the connection is back, and given its official receipt number then.",
    );
    void queue.refresh().then(() => queue.syncNow());
  };

  const complete = async () => {
    setBusy(true);
    setError("");
    const payments: Payment[] = [{ method, amount: method === "CASH" ? tendered : total }];
    try {
      if (!navigator.onLine) return await keepHere(payments);
      try {
        finish(await pos.sell({ requestId: attempt, lines: lines.map((l) => ({ recipeId: l.item.id, count: l.count })), payments }));
      } catch (e) {
        // Only "couldn't reach the server" is kept for later. Any other answer is the server's, and the sale is not made.
        if ((e as PosError).code !== "SERVER_UNAVAILABLE") throw e;
        // The server may have taken it and the answer been lost: sending it again later, with the same id, is safe.
        await keepHere(payments);
      }
    } catch (e) {
      setError(e instanceof PosError ? e.message : "The sale was NOT recorded: this browser couldn't save it.");
      // The shift this till remembers is not open any more.
      if (e instanceof PosError && e.code === "NO_SHIFT") onNoShift?.();
    } finally {
      setBusy(false);
    }
  };

  if (receipt)
    return (
      <ReceiptView
        receipt={receipt}
        note={note}
        onDone={() => {
          setReceipt(null);
          void load();
        }}
      />
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section aria-label="Menu">
        {staleAt && (
          <p role="status" className="mb-3 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-sm text-[#93370D]">
            Offline. This is the menu and prices as they were at {new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short" }).format(staleAt)}.
          </p>
        )}
        {menu && !menu.length && (
          <p className="text-sm text-muted-foreground">Nothing is on the menu yet. A dish appears here once an approver has activated its recipe in Stockly.</p>
        )}
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(menu ?? []).map((m) => (
            <li key={m.id} className="card-elevated flex flex-col justify-between gap-3 p-4">
              <div>
                <div className="font-medium">{m.name}</div>
                <div className="text-xs text-muted-foreground">
                  {m.department}
                  {m.retail ? (m.department ? " · " : "") + "Retail" : ""}
                </div>
              </div>
              {m.price === null ? (
                manager ? (
                  <SetPrice item={m} onSaved={load} />
                ) : (
                  <span className="text-xs text-muted-foreground">No price yet</span>
                )
              ) : (
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    {money(m.price)}
                    {m.available !== undefined && m.available <= 5 && (
                      <span className="block text-xs font-normal text-muted-foreground">{m.available === 0 ? "None left" : `${m.available} left`}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label={`Add ${m.name}`}
                    // The till doesn't sell what it hasn't got: online it is what the stores hold, offline what it held when last told, less what it has sold since.
                    disabled={m.available !== undefined && (cart[m.id] ?? 0) >= m.available}
                    onClick={() => change_(m.id, 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground disabled:opacity-40"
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

export function ReceiptView({ receipt, onDone, note }: { receipt: Receipt; onDone?: () => void; note?: string }) {
  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(receipt.soldAt));
  return (
    <article aria-label={`Receipt ${receipt.number}`} className="card-elevated mx-auto max-w-sm space-y-3 p-6 text-sm">
      <header className="text-center">
        <h2 className="font-display text-xl">Receipt {receipt.number}</h2>
        <p className="text-xs text-muted-foreground">
          {when} · {receipt.cashier}
        </p>
        {receipt.alreadyRecorded && <p className="mt-1 text-xs text-muted-foreground">This sale had already been recorded.</p>}
        {receipt.localNumber && <p className="mt-1 text-xs text-muted-foreground">Till number {receipt.localNumber}</p>}
        {receipt.stockShort && (
          <p role="status" className="mt-2 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-xs text-[#93370D]">
            The stock was short when this sale reached the server: {receipt.stockShort}. It stands, and a manager can see it.
          </p>
        )}
        {note && (
          <p role="status" className="mt-2 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-xs text-[#93370D]">
            {note}
          </p>
        )}
      </header>
      <ul className="divide-y divide-border">
        {receipt.lines.map((l) => (
          <li key={l.name} className="flex justify-between py-1.5">
            <span>
              {l.count} × {l.name}
              {(l.refunded ?? 0) > 0 && <span className="block text-xs text-muted-foreground">{l.refunded} refunded</span>}
            </span>
            <span>{money(l.total)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 border-t border-border pt-2">
        {!!receipt.taxes?.length && (
          <>
            <div className="flex justify-between text-muted-foreground">
              <dt>Price before tax</dt>
              <dd>{money(receipt.net ?? 0)}</dd>
            </div>
            {receipt.taxes.map((t) => (
              <div key={t.name} className="flex justify-between text-muted-foreground">
                <dt>
                  {t.name} ({t.rate}%)
                </dt>
                <dd>{money(t.amount)}</dd>
              </div>
            ))}
          </>
        )}
        <div className="flex justify-between font-medium">
          <dt>{receipt.taxes?.length ? "Total, tax included" : "Total"}</dt>
          <dd>{money(receipt.total)}</dd>
        </div>
        {receipt.payments.map((p, i) => (
          <div key={i} className="flex justify-between text-muted-foreground">
            <dt>{p.method.replace("_", " ").toLowerCase()}</dt>
            <dd>{money(p.amount)}</dd>
          </div>
        ))}
        {!!receipt.refunded && (
          <div className="flex justify-between text-muted-foreground">
            <dt>Refunded</dt>
            <dd>−{money(receipt.refunded)}</dd>
          </div>
        )}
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
