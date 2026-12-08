import { Printer } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PosError, onTheMenu, pos, type Customer, type Discount, type MenuItem, type Me, type Payment, type Receipt, type Shift, type TabChip } from "./api";
import { recall, recordTillSale, remember } from "./lib/queue";
import { totalsOf, type TaxPart } from "./lib/sale";
import { MenuGrid } from "./MenuGrid";
import { PickTable } from "./PickTable";
import { SaleComplete } from "./SaleComplete";
import { SalePanel } from "./SalePanel";
import { PaystackCheckout, openCheckoutTab } from "./PaystackCheckout";
import { ReceivedBanner } from "./PaystackReview";
import { useReceived } from "./useReceived";
import { money } from "./ShiftGate";
import type { useTillQueue } from "./useTillQueue";

const newId = () => crypto.randomUUID();
const clock = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeStyle: "short" }).format(new Date(iso));

export function Till({
  me,
  queue,
  shift,
  onCloseShift,
  onNoShift,
}: {
  me: Me;
  queue: ReturnType<typeof useTillQueue>;
  shift: Shift;
  onCloseShift: () => void;
  onNoShift?: () => void;
}) {
  const [menu, setMenu] = useState<MenuItem[] | null>(null);
  const [parts, setParts] = useState<TaxPart[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [discount, setDiscount] = useState<Discount | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [held, setHeld] = useState<TabChip[]>([]);
  const [placing, setPlacing] = useState(false);
  const [method, setMethod] = useState<Payment["method"]>("CASH");
  const [given, setGiven] = useState("");
  const [payer, setPayer] = useState("");
  const [error, setError] = useState("");
  // Whether card and mobile money go through Paystack's checkout, the checkout under way, and one already paid whose sale didn't go through.
  const [paystack, setPaystack] = useState(false);
  const [checkout, setCheckout] = useState<{ tab: Window | null } | null>(null);
  const [paidOnline, setPaidOnline] = useState<{ reference: string; amount: number } | null>(null);
  useEffect(() => {
    pos.onlinePayments().then((r) => setPaystack(r.enabled)).catch(() => setPaystack(false));
  }, []);
  // Paystack payments received that are on no sale, so a customer who paid and whose sale failed is never lost.
  const received = useReceived(paystack);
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
          const known = e.code === "SERVER_UNAVAILABLE" ? await recall<MenuItem[]>("menu").then((k) => k && { ...k, value: onTheMenu(k.value) }) : undefined;
          if (known) setMenu(known.value), setStaleAt(known.at);
          else setError(e.message);
        }),
    [],
  );
  useEffect(() => void load(), [load]);

  // The tax this till charges, for the "includes" line; the one remembered when the server can't be reached.
  useEffect(() => {
    pos
      .taxChoice()
      .then((choice) => {
        const taxes = choice.groups.find((g) => g.code === choice.group)?.taxes ?? [];
        setParts(taxes);
        void remember("tax", taxes);
      })
      .catch(async () => {
        const known = await recall<TaxPart[]>("tax");
        if (known) setParts(known.value);
      });
  }, []);

  // Sales put aside are tabs with no table, kept on the server so every till sees them.
  const loadHeld = useCallback(() => pos.tabs().then((all) => setHeld(all.filter((t) => t.held))).catch(() => {}), []);
  useEffect(() => void loadHeld(), [loadHeld]);

  const priced = useMemo(() => (menu ?? []).filter((m) => m.price !== null && !m.waiting), [menu]);
  const lines = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, count]) => ({ item: priced.find((m) => m.id === id)!, count }))
        .filter((l) => l.item),
    [cart, priced],
  );
  const totals = useMemo(() => totalsOf(lines.map((l) => ({ price: l.item.price ?? 0, count: l.count })), discount, parts), [lines, discount, parts]);
  const total = totals.total;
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

  const reset = () => {
    setCart({});
    setDiscount(null);
    setCustomer(null);
    setGiven("");
    setPayer("");
    setMethod("CASH");
    setAttempt(newId());
  };

  const finish = (done: Receipt, saidSo = "") => {
    setReceipt(done);
    setNote(saidSo);
    reset();
  };

  /** The lines in the panel, as a tab with no table: new lines, waiting to be sent. */
  const makeTab = async () => {
    const reply = await pos.tabAction("hold", { lines: lines.map((l) => ({ itemId: l.item.id, qty: l.count })) });
    return reply.id!;
  };
  const hold = async () => {
    setError("");
    try {
      await makeTab();
      reset();
      await loadHeld();
    } catch (e) {
      setError(e instanceof PosError ? (e.code === "SERVER_UNAVAILABLE" ? "Holding a sale needs a connection." : e.message) : "That couldn't be done.");
    }
  };
  const bringBack = () => {
    const oldest = held[0];
    if (oldest) window.location.hash = `#/pos/tabs/${oldest.id}`;
  };

  /** No connection: the sale goes on disk, under the till's own number, and is sent when the server can be reached. */
  const keepHere = async (payments: Payment[]) => {
    const saved = await recordTillSale({
      id: attempt,
      lines: lines.map((l) => ({ recipeId: l.item.id, name: l.item.name, count: l.count, price: l.item.price ?? 0 })),
      payments,
      total,
      discount,
      customer,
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
        discount: totals.discount || null,
        discountReason: discount?.reason ?? null,
        customer: customer?.name || customer?.phone || null,
      },
      "Saved on this till. It will be sent to the server when the connection is back, and given its official receipt number then.",
    );
    void queue.refresh().then(() => queue.syncNow());
  };

  // Card and mobile money are taken on Paystack's checkout when it can be reached; otherwise they are a record of what the customer did.
  const viaPaystack = paystack && queue.online && method !== "CASH";
  const complete = async (reference?: string, asMethod: Payment["method"] = method) => {
    setBusy(true);
    setError("");
    const payments: Payment[] = [
      asMethod === "CASH"
        ? { method: asMethod, amount: tendered }
        : reference
          ? { method: asMethod, amount: total, reference }
          : method === "MOBILE_MONEY"
            ? { method, amount: total, reference: payer.trim() }
            : { method, amount: total },
    ];
    try {
      if (!navigator.onLine) return await keepHere(payments);
      try {
        finish(
          await pos.sell({
            requestId: attempt,
            lines: lines.map((l) => ({ recipeId: l.item.id, count: l.count })),
            payments,
            discount,
            customer: customer && (customer.name || customer.phone) ? customer : null,
          }),
        );
      } catch (e) {
        // Only "couldn't reach the server" is kept for later. Any other answer is the server's, and the sale is not made.
        if ((e as PosError).code !== "SERVER_UNAVAILABLE") throw e;
        // The server may have taken it and the answer been lost: sending it again later, with the same id, is safe.
        await keepHere(payments);
      }
    } catch (e) {
      setError(e instanceof PosError ? e.message : "The sale was NOT recorded: this browser couldn't save it.");
      if (reference) setPaidOnline({ reference, amount: total });
      // The shift this till remembers is not open any more.
      if (e instanceof PosError && e.code === "NO_SHIFT") onNoShift?.();
    } finally {
      setBusy(false);
      void received.reload();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>
          <b>{shift.till}</b> <span className="text-muted-foreground">Shift open since {clock(shift.openedAt)} · {shift.cashier}</span>
        </span>
        <button type="button" onClick={onCloseShift} className="font-semibold text-primary underline">
          Close shift
        </button>
      </div>
      {staleAt && (
        <p role="status" className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-sm text-[#93370D]">
          Offline. This is the menu and prices as they were at {new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short" }).format(staleAt)}.
        </p>
      )}
      <ReceivedBanner rows={received.rows} canSettle={manager} onChanged={() => void received.reload()} />
      {receipt && (
        <SaleComplete
          receipt={receipt}
          venue={me.organisation ?? "POS"}
          note={note || undefined}
          onNew={() => {
            setReceipt(null);
            void load();
          }}
        />
      )}
      {placing && (
        <PickTable
          title="Put on a table"
          description="The lines go on that table's tab, still to be sent to the kitchen."
          onClose={() => setPlacing(false)}
          onPick={async (tableId) => {
            const id = await makeTab();
            await pos.tabAction("move", { id, tableId });
            reset();
            window.location.hash = `#/pos/tabs/${id}`;
          }}
        />
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <MenuGrid
          items={menu ?? []}
          inSale={cart}
          canPrice={manager}
          onAdd={(m) => change_(m.id, 1)}
          setPrice={(m) => <SetPrice item={m} onSaved={load} />}
        />
        <SalePanel
          lines={lines}
          totals={totals}
          discount={discount}
          customer={customer}
          method={method}
          given={given}
          payer={payer}
          online={queue.online}
          busy={busy}
          error={error}
          manager={manager}
          discountLimit={shift.discountLimit ?? 10}
          held={held.length}
          onPutOnTable={() => setPlacing(true)}
          onChange={change_}
          onClear={reset}
          onHold={hold}
          onResume={bringBack}
          onDiscount={(d) => (setDiscount(d), setAttempt(newId()))}
          onCustomer={setCustomer}
          onMethod={setMethod}
          onGiven={setGiven}
          onPayer={setPayer}
          paystack={viaPaystack}
          received={viaPaystack ? received.paid.filter((r) => r.amount === total) : []}
          onUseReceived={(r) => void complete(r.reference, r.method)}
          onComplete={() => {
            if (!viaPaystack) return void complete();
            // Paid already, and only the sale failed: send it again with the same payment.
            if (paidOnline && paidOnline.amount === total) return void complete(paidOnline.reference);
            // The tab must be opened by this click, before anything is awaited.
            setCheckout({ tab: openCheckoutTab() });
          }}
        />
        {checkout && (
          <PaystackCheckout
            amount={total}
            method={method as "CARD" | "MOBILE_MONEY"}
            tab={checkout.tab}
            onCancel={() => (setCheckout(null), void received.reload())}
            onPaid={(reference) => (setCheckout(null), void complete(reference))}
          />
        )}
      </div>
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
        {!!receipt.discount && (
          <div className="flex justify-between text-muted-foreground">
            <dt>Discount{receipt.discountReason ? ` · ${receipt.discountReason}` : ""}</dt>
            <dd>−{money(receipt.discount)}</dd>
          </div>
        )}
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
