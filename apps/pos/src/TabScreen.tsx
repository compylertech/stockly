import { Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PosError, pos, type Bill, type MenuItem, type Me, type TabChip, type TabDetail, type TabLine } from "./api";
import { totalsOf, type TaxPart } from "./lib/sale";
import { BillAndPay } from "./BillAndPay";
import { MenuGrid } from "./MenuGrid";
import { Modal } from "./Modal";
import { DiscountModal } from "./SalePanel";
import { money } from "./ShiftGate";

const clock = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeStyle: "short" }).format(new Date(iso));
const TYPES: [TabDetail["orderType"], string][] = [
  ["DINE_IN", "Dine in"],
  ["TAKEAWAY", "Takeaway"],
  ["ROOM_SERVICE", "Room service"],
];

/**
 * A party's tab on the till: what has gone to the kitchen (locked, only voided with a reason), what is new and not sent yet, the menu to
 * add from, and the strip of every open tab. It refreshes every five seconds, so what another till adds shows here.
 */
export function TabScreen({ id, me, online, discountLimit = 10 }: { id: string; me: Me; online: boolean; discountLimit?: number }) {
  const [tab, setTab] = useState<TabDetail | null>(null);
  const [chips, setChips] = useState<TabChip[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [parts, setParts] = useState<TaxPart[]>([]);
  const [error, setError] = useState("");
  const [voiding, setVoiding] = useState<TabLine | null>(null);
  const [noting, setNoting] = useState<TabLine | null>(null);
  const [billing, setBilling] = useState(false);
  const [bill, setBill] = useState<Bill | null>(null);
  const [paying, setPaying] = useState(false);
  const [discounting, setDiscounting] = useState(false);
  const [notice, setNotice] = useState("");
  const manager = me.permissions.includes("POS_MANAGE");

  const load = useCallback(
    () =>
      Promise.all([pos.tab(id), pos.tabs(), pos.bill(id).catch(() => null)])
        .then(([t, c, b]) => (setTab(t), setChips(c), setBill(b), setError("")))
        .catch((e: PosError) => setError(e.code === "SERVER_UNAVAILABLE" ? "Tabs need a connection." : e.message)),
    [id],
  );
  useEffect(() => {
    setTab(null);
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [load]);
  useEffect(() => void pos.menu().then(setMenu).catch(() => {}), []);
  useEffect(() => {
    void pos
      .taxChoice()
      .then((choice) => setParts(choice.groups.find((g) => g.code === choice.group)?.taxes ?? []))
      .catch(() => {});
  }, []);

  const act = async (action: Parameters<typeof pos.tabAction>[0], change: Record<string, unknown>) => {
    setError("");
    try {
      const reply = await pos.tabAction(action, { id, ...change });
      await load();
      return reply;
    } catch (e) {
      setError((e as PosError).message);
      return null;
    }
  };

  const live = (tab?.lines ?? []).filter((l) => !l.voided);
  const fresh = live.filter((l) => !l.sentAt);
  const sent = (tab?.lines ?? []).filter((l) => l.sentAt);
  const totals = useMemo(() => totalsOf(live.map((l) => ({ price: l.unitPrice, count: l.qty })), null, parts), [live, parts]);
  const counts = (lines: TabLine[]) => lines.reduce<Record<string, number>>((m, l) => ({ ...m, [l.itemId]: (m[l.itemId] ?? 0) + l.qty }), {});
  const open = tab && (tab.status === "OPEN" || tab.status === "BILLED");
  const firstSent = sent.find((l) => !l.voided)?.sentAt;

  return (
    <div className="space-y-4">
      <nav aria-label="Open tabs" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Open tabs</span>
        {chips.map((c) => (
          <a
            key={c.id}
            href={`#/pos/tabs/${c.id}`}
            aria-current={c.id === id ? "page" : undefined}
            className={`rounded-full border px-3 py-1 ${c.id === id ? "border-primary bg-primary-soft font-semibold text-[#0B5454]" : c.status === "BILLED" ? "border-[#FEDF89] bg-[#FFFAEB] text-[#93370D]" : "border-border bg-white"}`}
          >
            {c.label} {money(c.total).replace(/\.00$/, "")}
            {c.status === "BILLED" ? " · bill" : ""}
          </a>
        ))}
        <a href="#/pos/tables" className="ml-auto text-sm font-semibold text-primary underline">
          Floor plan
        </a>
      </nav>

      {error && (
        <p role="alert" className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-sm text-[#93370D]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg border border-border bg-white px-3 py-2 text-sm">
          {notice}
        </p>
      )}
      {!tab && !error && <p role="status" className="text-sm text-muted-foreground">Loading the tab…</p>}
      {tab && !open && (
        <div className="rounded-2xl border border-border bg-white p-6 text-center">
          <h2 className="font-display text-lg font-semibold">Tab {tab.number} is {tab.status.toLowerCase()}</h2>
          <a href="#/pos/tables" className="mt-2 inline-block text-sm font-semibold text-primary underline">
            Back to the floor plan
          </a>
        </div>
      )}

      {tab && open && (
        <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
          <MenuGrid
            items={menu}
            inSale={counts(fresh)}
            onTab={counts(sent.filter((l) => !l.voided))}
            canPrice={false}
            onAdd={(m) => void act("add", { itemId: m.id })}
            setPrice={() => null}
          />
          <aside aria-label="Tab" className="h-fit space-y-4 rounded-2xl border border-border bg-white p-4">
            <div role="group" aria-label="Order type" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
              {TYPES.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={tab.orderType === key}
                  onClick={() => void act("type", { orderType: key })}
                  className={`h-9 rounded-lg text-sm ${tab.orderType === key ? "bg-white font-semibold shadow-sm" : "text-muted-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <header className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold">{tab.tableLabel ? `Table ${tab.tableLabel}` : "Held sale"}</h2>
                <p className="text-xs text-muted-foreground">
                  {tab.area ? `${tab.area} · ` : ""}seated {clock(tab.openedAt)} · tab #{tab.number}
                </p>
              </div>
              <div className="flex items-center gap-1 text-sm" role="group" aria-label="Guests">
                <span className="mr-1 text-xs text-muted-foreground">Guests</span>
                <button type="button" aria-label="Fewer guests" disabled={tab.guests <= 1} onClick={() => void act("guests", { guests: tab.guests - 1 })} className="h-8 w-8 rounded-lg border border-border disabled:opacity-40">
                  <Minus className="mx-auto h-3.5 w-3.5" />
                </button>
                <span aria-label="Guest count" className="w-6 text-center font-semibold">
                  {tab.guests}
                </span>
                <button type="button" aria-label="More guests" onClick={() => void act("guests", { guests: tab.guests + 1 })} className="h-8 w-8 rounded-lg border border-border">
                  <Plus className="mx-auto h-3.5 w-3.5" />
                </button>
              </div>
            </header>

            {!!sent.length && (
              <section aria-label="Sent to kitchen">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Sent to kitchen{firstSent ? ` · ${clock(firstSent)}` : ""}</h3>
                <ul className="divide-y divide-border">
                  {sent.map((l) => (
                    <li key={l.id} aria-label={`${l.qty} × ${l.name}`} className={`flex items-start gap-2 py-2 text-sm ${l.voided ? "opacity-60" : ""}`}>
                      <span className="w-6 font-semibold">{l.qty}×</span>
                      <span className="min-w-0 flex-1">
                        <span className={`block ${l.voided ? "line-through" : ""}`}>{l.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {l.voided ? `Voided: ${l.voidReason}` : l.servedAt ? `Served ${clock(l.servedAt)}` : "With the kitchen"}
                          {l.note ? ` · ${l.note}` : ""}
                        </span>
                        {!l.voided && (
                          <span className="mt-1 flex gap-3 text-xs">
                            {!l.servedAt && (
                              <button type="button" className="font-semibold text-primary" onClick={() => void act("serve", { lineId: l.id })}>
                                Mark served
                              </button>
                            )}
                            <button type="button" aria-label={`Void ${l.name}`} className="font-semibold text-danger" onClick={() => setVoiding(l)}>
                              Void
                            </button>
                          </span>
                        )}
                      </span>
                      <span className={`tabular-nums ${l.voided ? "line-through" : ""}`}>{money(l.unitPrice * l.qty)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-label="New, not sent yet">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#B54708]">New · not sent yet</h3>
              {!fresh.length ? (
                <p className="py-2 text-sm text-muted-foreground">Add something from the menu.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {fresh.map((l) => (
                    <li key={l.id} className="flex items-center gap-2 py-2 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{l.name}</span>
                        <button type="button" className="text-xs font-semibold text-primary" onClick={() => setNoting(l)}>
                          {l.note ? `Note: ${l.note}` : "Add note"}
                        </button>
                      </span>
                      <button type="button" aria-label={`Fewer ${l.name}`} onClick={() => void act("change", { lineId: l.id, qty: l.qty - 1 })} className="h-9 w-9 rounded-lg border border-border">
                        <Minus className="mx-auto h-3.5 w-3.5" />
                      </button>
                      <span aria-label={`${l.name} count`} className="w-6 text-center font-medium">
                        {l.qty}
                      </span>
                      <button type="button" aria-label={`More ${l.name}`} onClick={() => void act("change", { lineId: l.id, qty: l.qty + 1 })} className="h-9 w-9 rounded-lg border border-border">
                        <Plus className="mx-auto h-3.5 w-3.5" />
                      </button>
                      <span className="w-20 text-right tabular-nums">{money(l.unitPrice * l.qty)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="space-y-1 border-t border-border pt-3 text-sm">
              {!!bill?.discount && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Discount{bill.discountReason ? ` · ${bill.discountReason}` : ""}</span>
                  <span>−{money(bill.discount)}</span>
                </div>
              )}
              {totals.tax > 0 && (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Includes tax</span>
                  <span>{money(totals.tax)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground">Tab total</span>
                <span aria-label="Tab total" className="font-display text-[32px] font-semibold leading-none">
                  {money(bill ? bill.total : totals.total)}
                </span>
              </div>
            </div>

            <div className="grid gap-2">
              <button
                type="button"
                disabled={!fresh.length || !online}
                onClick={async () => {
                  const reply = await act("send", {});
                  if (reply?.sent) setNotice(`${reply.sent} line${reply.sent === 1 ? "" : "s"} sent to the kitchen.`);
                }}
                className="h-[52px] rounded-xl bg-primary text-base font-semibold text-primary-foreground disabled:opacity-50"
              >
                Send to kitchen · {fresh.reduce((n, l) => n + l.qty, 0)} new
              </button>
              <button
                type="button"
                disabled={!live.length || !online}
                onClick={async () => {
                  if (await act("bill", {})) setBilling(true);
                }}
                className="h-11 rounded-xl border border-border bg-white text-sm disabled:opacity-50"
              >
                Print bill
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={!live.length || !online} onClick={() => setDiscounting(true)} className="h-11 rounded-xl border border-border bg-white text-sm disabled:opacity-50">
                  {bill?.discount ? "Discount ✓" : "Discount"}
                </button>
                <button type="button" disabled={!live.length || !online} onClick={() => setPaying(true)} className="h-11 rounded-xl border border-primary bg-white text-sm font-semibold text-primary disabled:opacity-50">
                  Bill and pay
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {paying && tab && <BillAndPay tab={tab} tax={totals.tax} online={online} venue={me.organisation ?? "POS"} canRoom={me.permissions.includes("POS_ROOM_CHARGE") || manager} onClose={() => (setPaying(false), void load())} onFinished={(next) => (setPaying(false), (window.location.hash = next === "tables" ? "#/pos/tables" : "#/pos/till"))} />}
      {discounting && (
        <DiscountModal
          current={bill?.discountKind ? { kind: bill.discountKind, value: bill.discountValue ?? 0, reason: bill.discountReason ?? "" } : null}
          list={bill?.list ?? totals.total}
          manager={manager}
          limit={discountLimit}
          onClose={() => setDiscounting(false)}
          onApply={async (d) => {
            setDiscounting(false);
            try {
              await (d ? pos.billAction("discount", { id, kind: d.kind, value: d.value, reason: d.reason }) : pos.billAction("discount-clear", { id }));
              await load();
            } catch (e) {
              setError((e as PosError).message);
            }
          }}
        />
      )}
      {voiding && tab && <VoidDialog line={voiding} manager={manager} onClose={() => setVoiding(null)} onVoid={async (reason) => {
        const reply = await act("void", { lineId: voiding.id, reason });
        setVoiding(null);
        if (reply?.waiting) setNotice("That is worth more than a cashier may void. It has gone to a manager, and the line stays until one agrees.");
      }} />}
      {noting && <NoteDialog line={noting} onClose={() => setNoting(null)} onSave={async (note) => (await act("change", { lineId: noting.id, note }), setNoting(null))} />}
      {billing && tab && (
        <Modal
          title={`Bill · ${tab.tableLabel ? `Table ${tab.tableLabel}` : tab.number}`}
          description="The bill is printed. Adding to the tab reopens it."
          onClose={() => setBilling(false)}
          actions={
            <>
              <button type="button" onClick={() => window.print()} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
                Print
              </button>
              <button type="button" onClick={() => setBilling(false)} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
                Done
              </button>
            </>
          }
        >
          <article aria-label={`Bill ${tab.number}`} className="z-report space-y-3 text-sm">
            <header>
              <h3 className="font-display text-lg font-semibold">{tab.area ? `${tab.area} · ` : ""}{tab.tableLabel ? `Table ${tab.tableLabel}` : "Held sale"}</h3>
              <p className="text-xs text-muted-foreground">
                Tab {tab.number} · {tab.guests} guest{tab.guests === 1 ? "" : "s"} · {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date())}
              </p>
            </header>
            <ul className="divide-y divide-border">
              {live.map((l) => (
                <li key={l.id} className="flex justify-between py-1.5">
                  <span>
                    {l.qty} × {l.name}
                  </span>
                  <span>{money(l.unitPrice * l.qty)}</span>
                </li>
              ))}
            </ul>
            {totals.tax > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Includes tax</span>
                <span>{money(totals.tax)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-2 font-semibold">
              <span>Total</span>
              <span>{money(totals.total)}</span>
            </div>
          </article>
        </Modal>
      )}
    </div>
  );
}

function VoidDialog({ line, manager, onClose, onVoid }: { line: TabLine; manager: boolean; onClose: () => void; onVoid: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const value = line.unitPrice * line.qty;
  return (
    <Modal
      title={`Void ${line.qty} × ${line.name}`}
      description="This has gone to the kitchen, so it can only be voided, with a reason."
      onClose={onClose}
      dirty={reason !== ""}
      status={manager ? "Voids go into the audit trail." : `Over GH₵20.00 needs a manager to agree. This one is ${money(value)}.`}
      actions={
        <>
          <button type="button" onClick={onClose} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || reason.trim().length < 3}
            onClick={async () => (setBusy(true), await onVoid(reason.trim()))}
            className="h-11 rounded-lg bg-danger px-4 text-sm font-medium text-white disabled:opacity-50"
          >
            {manager || value <= 20 ? "Void line" : "Ask a manager to void"}
          </button>
        </>
      }
    >
      <label className="block text-sm font-medium">
        Reason
        <input className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
      </label>
    </Modal>
  );
}

function NoteDialog({ line, onClose, onSave }: { line: TabLine; onClose: () => void; onSave: (note: string) => Promise<void> }) {
  const [note, setNote] = useState(line.note ?? "");
  return (
    <Modal
      title={`Note for ${line.name}`}
      description="For the kitchen: no ice, one with lime."
      onClose={onClose}
      dirty={note !== (line.note ?? "")}
      actions={
        <>
          <button type="button" onClick={onClose} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Cancel
          </button>
          <button type="button" onClick={() => void onSave(note.trim())} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
            Save note
          </button>
        </>
      }
    >
      <input aria-label="Note" className="h-11 w-full rounded-xl border border-border bg-white px-3 text-sm" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}
