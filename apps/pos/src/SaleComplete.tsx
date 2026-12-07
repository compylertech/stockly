import { Check } from "lucide-react";
import { useState } from "react";
import { PosError, pos, type Receipt } from "./api";
import { Modal } from "./Modal";
import { money } from "./ShiftGate";

const METHOD: Record<string, string> = { CASH: "Cash", CARD: "Card", MOBILE_MONEY: "Mobile money", ROOM: "Charged to room" };

/**
 * The sale is done: what happened to stock and the tab, the receipt (print, none, or by text message), what becomes of the table, and the
 * receipt as the customer will see it.
 */
export function SaleComplete({
  receipt,
  venue,
  place,
  table,
  note,
  onNew,
  onBack,
}: {
  receipt: Receipt;
  /** The business's name, at the head of the receipt. */
  venue: string;
  /** "Restaurant · Table T7" for a tab; nothing for a quick sale. */
  place?: string | null;
  /** The table the tab sat at, when there was one: what becomes of it is asked. */
  table?: { id: string; label: string } | null;
  /** Said when the sale was kept on the till for later, or came up short of stock. */
  note?: string;
  onNew: () => void;
  onBack?: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [free, setFree] = useState<"later" | "now">("later");
  const payments = receipt.payments.length;
  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(receipt.soldAt));
  const phoneOk = /^[0-9+() -]{9,20}$/.test(phone.trim());

  /** Leaves the dialog, freeing the table at once if that was chosen. */
  const leave = async (go: () => void) => {
    if (table && free === "now") await pos.floorAction("table-free", { id: table.id }).catch(() => {});
    go();
  };

  return (
    <Modal
      title={table ? `${table.label.startsWith("Table") ? table.label : "Table " + table.label} is paid` : "Sale complete"}
      description={
        table
          ? `${money(receipt.total)} in ${payments} payment${payments === 1 ? "" : "s"}. Stock for every item has been taken from Stockly and the tab is closed.`
          : `${money(receipt.total)} in ${payments} payment${payments === 1 ? "" : "s"}. ${receipt.localNumber ? "" : "Stock for every item has been taken from Stockly."}`
      }
      wide
      onClose={() => leave(onBack ?? onNew)}
      status={note ?? (receipt.stockShort ? `The stock was short when this sale was recorded: ${receipt.stockShort}.` : undefined)}
      actions={
        <>
          {onBack && (
            <button type="button" onClick={() => void leave(onBack)} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
              Back to tables
            </button>
          )}
          <button type="button" onClick={() => void leave(onNew)} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
            New sale
          </button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF3] text-[#067647]">
            <Check className="h-6 w-6" aria-hidden />
          </span>
          <section aria-label="Receipt" className="space-y-2">
            <h3 className="text-sm font-semibold">Receipt</h3>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => window.print()} className="h-11 rounded-xl border border-border bg-white text-sm">
                Print
              </button>
              <button type="button" onClick={() => setSent(null)} className="h-11 rounded-xl border border-border bg-white text-sm">
                No receipt
              </button>
            </div>
            <div className="flex gap-2">
              <input
                aria-label="Phone number for the receipt"
                className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-white px-3 text-sm"
                inputMode="tel"
                value={phone}
                placeholder="024 555 0182"
                onChange={(e) => setPhone(e.target.value.replace(/[^0-9+() -]/g, ""))}
              />
              <button
                type="button"
                disabled={!phoneOk || busy || !!receipt.localNumber}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await pos.receiptText(receipt.id, phone.trim());
                    setSent({ ok: r.sent, text: r.message });
                  } catch (e) {
                    setSent({ ok: false, text: e instanceof PosError ? e.message : "That couldn't be sent." });
                  } finally {
                    setBusy(false);
                  }
                }}
                className="h-11 rounded-xl border border-border bg-white px-4 text-sm disabled:opacity-50"
              >
                Send SMS
              </button>
            </div>
            {sent && (
              <p role="status" className={`text-xs ${sent.ok ? "text-success" : "text-muted-foreground"}`}>
                {sent.text}
              </p>
            )}
          </section>
          {table && (
            <fieldset className="space-y-2 text-sm">
              <legend className="mb-1 text-sm font-semibold">{table.label.startsWith("Table") ? table.label : `Table ${table.label}`} now</legend>
              <label className="flex items-center gap-2">
                <input type="radio" name="free" checked={free === "later"} onChange={() => setFree("later")} className="accent-[var(--primary)]" />
                Needs clearing, then free
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="free" checked={free === "now"} onChange={() => setFree("now")} className="accent-[var(--primary)]" />
                Free right away
              </label>
            </fieldset>
          )}
        </div>

        <div className="rounded-xl bg-[#F2F4F7] p-4">
          <article aria-label={`Receipt ${receipt.number}`} className="z-report mx-auto max-w-[300px] space-y-2 bg-white p-4 font-mono text-[11px] leading-relaxed shadow-sm">
            <header className="text-center">
              <div className="font-bold uppercase">{venue}</div>
              {place && <div>{place}</div>}
              <div>
                {when} · {receipt.number}
              </div>
            </header>
            <hr className="border-dashed border-[#98A2B3]" />
            <ul>
              {receipt.lines.map((l, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span>
                    {l.count} {l.name}
                  </span>
                  <span>{l.total.toFixed(2)}</span>
                </li>
              ))}
            </ul>
            <hr className="border-dashed border-[#98A2B3]" />
            {!!receipt.discount && (
              <div className="flex justify-between">
                <span>Discount</span>
                <span>-{receipt.discount.toFixed(2)}</span>
              </div>
            )}
            {!!receipt.taxes?.length && receipt.net !== undefined && (
              <div className="flex justify-between">
                <span>Price before tax</span>
                <span>{receipt.net.toFixed(2)}</span>
              </div>
            )}
            {receipt.taxes?.map((t) => (
              <div key={t.name} className="flex justify-between">
                <span>
                  {t.name} ({t.rate}%)
                </span>
                <span>{t.amount.toFixed(2)}</span>
              </div>
            ))}
            <div className="flex justify-between font-bold">
              <span>{receipt.taxes?.length ? "Total, tax included" : "TOTAL"}</span>
              <span>{receipt.total.toFixed(2)}</span>
            </div>
            <hr className="border-dashed border-[#98A2B3]" />
            {receipt.payments.map((p, i) => (
              <div key={i} className="flex justify-between">
                <span>{METHOD[p.method] ?? p.method}</span>
                <span>{p.amount.toFixed(2)}</span>
              </div>
            ))}
            {receipt.change > 0 && (
              <div className="flex justify-between">
                <span>Change</span>
                <span>{receipt.change.toFixed(2)}</span>
              </div>
            )}
            <hr className="border-dashed border-[#98A2B3]" />
            <div className="text-center">Served by {receipt.cashier} · Thank you</div>
          </article>
        </div>
      </div>
    </Modal>
  );
}
