import type { OnlineRow } from "@stockly/ui";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import type { Customer, Discount, MenuItem, Payment } from "./api";
import { Modal } from "./Modal";
import { overLimit, quickAmounts } from "./lib/sale";
import { money } from "./ShiftGate";

export interface PanelLine {
  item: MenuItem;
  count: number;
}

const METHODS: [Payment["method"], string][] = [
  ["CASH", "Cash"],
  ["MOBILE_MONEY", "MoMo"],
  ["CARD", "Card"],
];

/**
 * The sale being made: its lines, the discount and customer, what it comes to, and how it is paid. It decides nothing itself: the
 * till passes in the state and hears of each change.
 */
export function SalePanel(p: {
  lines: PanelLine[];
  totals: { list: number; discount: number; total: number; tax: number };
  discount: Discount | null;
  customer: Customer | null;
  method: Payment["method"];
  given: string;
  payer: string;
  online: boolean;
  /** Card and mobile money are paid on Paystack's checkout, not recorded by hand. */
  paystack?: boolean;
  /** Paystack payments already received, of exactly this total, that are on no sale. */
  received?: OnlineRow[];
  onUseReceived?: (row: OnlineRow) => void;
  busy: boolean;
  error: string;
  manager: boolean;
  discountLimit: number;
  held: number;
  onChange: (id: string, by: number) => void;
  onClear: () => void;
  onHold: () => void;
  onResume: () => void;
  onPutOnTable: () => void;
  onDiscount: (d: Discount | null) => void;
  onCustomer: (c: Customer | null) => void;
  onMethod: (m: Payment["method"]) => void;
  onGiven: (v: string) => void;
  onPayer: (v: string) => void;
  onComplete: () => void;
}) {
  const [asking, setAsking] = useState<"discount" | "customer" | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const items = p.lines.reduce((n, l) => n + l.count, 0);
  const tendered = p.given === "" ? p.totals.total : Number(p.given);
  const change = p.method === "CASH" ? Math.max(0, Math.round((tendered - p.totals.total) * 100) / 100) : 0;
  const momoReady = p.paystack || p.method !== "MOBILE_MONEY" || /^[0-9+() -]{9,20}$/.test(p.payer.trim());
  const covered = p.method === "CASH" ? tendered >= p.totals.total : true;
  const ready = !p.busy && p.lines.length > 0 && covered && momoReady;
  const btn = "h-11 rounded-xl border border-border bg-white px-3 text-sm hover:bg-muted";

  return (
    <aside aria-label="Sale" className="h-fit space-y-4 rounded-2xl border border-border bg-white p-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Quick sale</h2>
          <p className="text-xs text-muted-foreground">
            Takeaway · {items} item{items === 1 ? "" : "s"}
            {!!p.lines.length && (
              <>
                {" · "}
                <button type="button" onClick={p.onPutOnTable} className="font-semibold text-primary underline">
                  Put on a table
                </button>
              </>
            )}
          </p>
        </div>
        {confirmClear ? (
          <span className="flex items-center gap-2 text-xs">
            Clear this sale?
            <button type="button" onClick={() => (setConfirmClear(false), p.onClear())} className="font-semibold text-danger">
              Clear
            </button>
            <button type="button" onClick={() => setConfirmClear(false)}>
              Keep
            </button>
          </span>
        ) : (
          <button type="button" disabled={!p.lines.length} onClick={() => setConfirmClear(true)} className="text-sm font-semibold text-danger disabled:opacity-40">
            Clear
          </button>
        )}
      </header>

      {!p.lines.length ? (
        <p className="text-sm text-muted-foreground">Add something from the menu.</p>
      ) : (
        <ul className="divide-y divide-border">
          {p.lines.map((l) => (
            <li key={l.item.id} className="flex items-center gap-2 py-2.5 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{l.item.name}</span>
                <span className="block text-xs text-muted-foreground">{money(l.item.price ?? 0)} each</span>
              </span>
              <button type="button" aria-label={`Fewer ${l.item.name}`} onClick={() => p.onChange(l.item.id, -1)} className="h-9 w-9 rounded-lg border border-border">
                <Minus className="mx-auto h-3.5 w-3.5" />
              </button>
              <span aria-label={`${l.item.name} count`} className="w-6 text-center font-medium">
                {l.count}
              </span>
              <button
                type="button"
                aria-label={`More ${l.item.name}`}
                disabled={l.item.available !== undefined && l.count >= l.item.available}
                onClick={() => p.onChange(l.item.id, 1)}
                className="h-9 w-9 rounded-lg border border-border disabled:opacity-40"
              >
                <Plus className="mx-auto h-3.5 w-3.5" />
              </button>
              <span className="w-20 text-right tabular-nums">{money((l.item.price ?? 0) * l.count)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-3 gap-2">
        <button type="button" disabled={!p.lines.length} onClick={p.onHold} className={`${btn} disabled:opacity-40`}>
          Hold
        </button>
        <button type="button" disabled={!p.lines.length} onClick={() => setAsking("discount")} className={`${btn} disabled:opacity-40 ${p.discount ? "border-primary text-primary" : ""}`}>
          {p.discount ? "Discount ✓" : "Discount"}
        </button>
        <button type="button" onClick={() => setAsking("customer")} className={`${btn} ${p.customer ? "border-primary text-primary" : ""}`}>
          {p.customer ? "Customer ✓" : "Customer"}
        </button>
      </div>
      {p.held > 0 && (
        <button type="button" onClick={p.onResume} className="w-full text-left text-xs text-primary underline">
          {p.held} sale{p.held === 1 ? "" : "s"} on hold · open the oldest
        </button>
      )}

      <div className="space-y-1 border-t border-border pt-3 text-sm">
        {p.totals.discount > 0 && (
          <div className="flex justify-between text-muted-foreground">
            <span>Discount{p.discount ? ` · ${p.discount.reason}` : ""}</span>
            <span>−{money(p.totals.discount)}</span>
          </div>
        )}
        {p.totals.tax > 0 && (
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Includes VAT and levies</span>
            <span>{money(p.totals.tax)}</span>
          </div>
        )}
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">Total</span>
          <span aria-label="Total" className="font-display text-[32px] font-semibold leading-none">
            {money(p.totals.total)}
          </span>
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-muted-foreground">Paid by</legend>
        <div className="grid grid-cols-3 gap-2">
          {METHODS.map(([key, label]) => {
            const needsLink = key === "MOBILE_MONEY" && !p.online;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={p.method === key}
                disabled={needsLink}
                title={needsLink ? "Needs a connection" : undefined}
                onClick={() => p.onMethod(key)}
                className={`h-11 rounded-xl border text-sm disabled:opacity-40 ${p.method === key ? "border-primary bg-primary-soft font-semibold text-primary-ink" : "border-border bg-white"}`}
              >
                {label}
              </button>
            );
          })}
        </div>
        {!p.online && <p className="mt-1 text-xs text-muted-foreground">Mobile money needs a connection.</p>}
      </fieldset>

      {p.method === "CASH" && (
        <div className="space-y-2">
          <label className="block text-sm font-medium">
            Cash received
            <input
              className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-right text-sm"
              inputMode="decimal"
              value={p.given}
              placeholder={p.totals.total ? p.totals.total.toFixed(2) : "0.00"}
              onChange={(e) => p.onGiven(e.target.value.replace(/[^0-9.]/g, ""))}
            />
          </label>
          {p.totals.total > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Quick amounts">
              <button type="button" onClick={() => p.onGiven(p.totals.total.toFixed(2))} className="h-9 rounded-lg border border-border px-3 text-xs">
                Exact
              </button>
              {quickAmounts(p.totals.total).map((a) => (
                <button key={a} type="button" onClick={() => p.onGiven(String(a))} className="h-9 rounded-lg border border-border px-3 text-xs">
                  {money(a).replace(/\.00$/, "")}
                </button>
              ))}
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Change</span>
            <span className="font-semibold">{money(change)}</span>
          </div>
        </div>
      )}
      {p.method === "MOBILE_MONEY" && !p.paystack && (
        <label className="block text-sm font-medium">
          Payer's mobile number
          <input
            className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm"
            inputMode="tel"
            value={p.payer}
            placeholder="024 555 0182"
            onChange={(e) => p.onPayer(e.target.value.replace(/[^0-9+() -]/g, ""))}
          />
        </label>
      )}

      {p.error && (
        <p role="alert" className="text-sm text-danger">
          {p.error}
        </p>
      )}
      {p.paystack && <p className="text-xs text-muted-foreground">{p.method === "CARD" ? "Card" : "Mobile money"} is paid on Paystack's checkout, which opens in a new tab.</p>}
      {!!p.received?.length && (
        <div className="space-y-1 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] p-2 text-xs text-[#93370D]">
          <p className="font-medium">A payment of {money(p.totals.total)} was already received through Paystack:</p>
          {p.received.map((r) => (
            <button key={r.reference} type="button" disabled={p.busy || !p.lines.length} onClick={() => p.onUseReceived?.(r)} className="block w-full rounded-md border border-[#FEDF89] bg-white px-2 py-1.5 text-left font-semibold disabled:opacity-50">
              Use the payment already received · {r.method === "CARD" ? "Card" : "Mobile money"} · {new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(r.startedAt))}
            </button>
          ))}
        </div>
      )}
      <button type="button" disabled={!ready} onClick={p.onComplete} className="h-[52px] w-full rounded-xl bg-primary text-base font-semibold text-primary-foreground disabled:opacity-50">
        {p.busy ? "Recording…" : p.paystack ? `Pay with Paystack · ${money(p.totals.total)}` : `Complete sale · ${money(p.totals.total)}`}
      </button>

      {asking === "discount" && (
        <DiscountModal current={p.discount} list={p.totals.list} manager={p.manager} limit={p.discountLimit} onClose={() => setAsking(null)} onApply={(d) => (p.onDiscount(d), setAsking(null))} />
      )}
      {asking === "customer" && <CustomerModal current={p.customer} onClose={() => setAsking(null)} onApply={(c) => (p.onCustomer(c), setAsking(null))} />}
    </aside>
  );
}

export function DiscountModal({
  current,
  list,
  manager,
  limit,
  onClose,
  onApply,
}: {
  current: Discount | null;
  list: number;
  manager: boolean;
  limit: number;
  onClose: () => void;
  onApply: (d: Discount | null) => void;
}) {
  const [kind, setKind] = useState<Discount["kind"]>(current?.kind ?? "PERCENT");
  const [value, setValue] = useState(current ? String(current.value) : "");
  const [reason, setReason] = useState(current?.reason ?? "");
  const n = Number(value);
  const off = kind === "PERCENT" ? Math.round(list * n) / 100 : n;
  const tooBig = n > 0 && (kind === "PERCENT" ? n > 100 : n > list);
  const needsManager = n > 0 && !tooBig && !manager && overLimit(list, off, limit);
  const ready = n > 0 && !tooBig && !needsManager && reason.trim().length >= 3;
  return (
    <Modal
      title="Discount"
      description="Money off this sale. Say why: it goes into the audit trail."
      onClose={onClose}
      dirty={value !== "" || reason !== ""}
      status={manager ? "You can give any discount up to the whole sale." : `Over ${limit}% of the sale needs a manager.`}
      actions={
        <>
          {current && (
            <button type="button" onClick={() => onApply(null)} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
              Remove discount
            </button>
          )}
          <button type="button" onClick={onClose} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Cancel
          </button>
          <button type="button" disabled={!ready} onClick={() => onApply({ kind, value: n, reason: reason.trim() })} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
            Apply discount
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Kind of discount">
          {(["PERCENT", "AMOUNT"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`h-11 rounded-xl border text-sm ${kind === k ? "border-primary bg-primary-soft font-semibold text-primary-ink" : "border-border"}`}
            >
              {k === "PERCENT" ? "Percent" : "Amount"}
            </button>
          ))}
        </div>
        <label className="block text-sm font-medium">
          {kind === "PERCENT" ? "Percent off" : "Amount off (GH₵)"}
          <input className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-right text-sm" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ""))} />
        </label>
        <label className="block text-sm font-medium">
          Reason
          <input className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
        </label>
        {n > 0 && !tooBig && <p className="text-sm text-muted-foreground">Takes {money(off)} off {money(list)}.</p>}
        {tooBig && (
          <p role="alert" className="text-sm text-danger">
            That is more than the sale.
          </p>
        )}
        {needsManager && (
          <p role="alert" className="text-sm text-danger">
            A discount over {limit}% of the sale needs a manager. Ask one to sign in and give it.
          </p>
        )}
      </div>
    </Modal>
  );
}

function CustomerModal({ current, onClose, onApply }: { current: Customer | null; onClose: () => void; onApply: (c: Customer | null) => void }) {
  const [name, setName] = useState(current?.name ?? "");
  const [phone, setPhone] = useState(current?.phone ?? "");
  const phoneOk = phone === "" || /^[0-9+() -]{9,20}$/.test(phone);
  return (
    <Modal
      title="Customer"
      description="Their name and phone number, to send the receipt to."
      onClose={onClose}
      dirty={name !== (current?.name ?? "") || phone !== (current?.phone ?? "")}
      status="Kept with the sale. Receipts by text message are not sent yet."
      actions={
        <>
          {current && (
            <button type="button" onClick={() => onApply(null)} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
              Remove
            </button>
          )}
          <button type="button" onClick={onClose} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Cancel
          </button>
          <button
            type="button"
            disabled={!phoneOk || (!name.trim() && !phone.trim())}
            onClick={() => onApply({ name: name.trim() || null, phone: phone.trim() || null })}
            className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            Save customer
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block text-sm font-medium">
          Name
          <input className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block text-sm font-medium">
          Phone number
          <input className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^0-9+() -]/g, ""))} />
        </label>
        {!phoneOk && (
          <p role="alert" className="text-sm text-danger">
            Check the number.
          </p>
        )}
      </div>
    </Modal>
  );
}
