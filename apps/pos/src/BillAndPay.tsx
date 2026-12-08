import { useCallback, useEffect, useState } from "react";
import { PosError, pos, type Bill, type BillResult, type BillShare, type Receipt, type RoomGuest, type TabDetail } from "./api";
import { quickAmounts } from "./lib/sale";
import { Modal } from "./Modal";
import { money } from "./ShiftGate";
import { SaleComplete } from "./SaleComplete";
import { PaystackCheckout, openCheckoutTab } from "./PaystackCheckout";
import { useReceived } from "./useReceived";

type Method = "CASH" | "MOBILE_MONEY" | "CARD" | "ROOM";
const METHODS: [Method, string][] = [
  ["CASH", "Cash"],
  ["MOBILE_MONEY", "Mobile money"],
  ["CARD", "Card"],
];
const NAME: Record<Method, string> = { CASH: "Cash", MOBILE_MONEY: "Mobile money", CARD: "Card", ROOM: "Charged to room" };
const NETWORKS = [
  ["MTN", "MTN"],
  ["VODAFONE", "Vodafone"],
  ["AIRTELTIGO", "AirtelTigo"],
] as const;
/** A recorded mobile money payment reads "MTN:0245550182" once Paystack was asked: show the network and the number. */
const phoneOf = (reference: string | null) => (reference?.startsWith("POS-C") ? "Paystack" : reference && reference.includes(":") ? reference.replace(":", " · ") : reference);
const numberOf = (reference: string | null) => (reference && reference.includes(":") ? reference.slice(reference.indexOf(":") + 1) : reference);

/**
 * Bill and pay: one bill, split evenly, or by item, and a payment from each payer. The tab becomes a sale only when everyone has
 * paid, and mobile money counts once the customer has approved it. Splitting is open until the first payment.
 */
export function BillAndPay({ tab, tax, online, venue, canRoom, onClose, onFinished }: { tab: TabDetail; tax: number; online: boolean; venue: string; canRoom: boolean; onClose: () => void; onFinished: (next: "tables" | "till") => void }) {
  const [bill, setBill] = useState<Bill | null>(null);
  const [payer, setPayer] = useState(1);
  const [method, setMethod] = useState<Method>("CASH");
  const [given, setGiven] = useState("");
  const [number, setNumber] = useState("");
  const [network, setNetwork] = useState<(typeof NETWORKS)[number][0]>("MTN");
  // What the network last said, and whether it wants a voucher code from the customer.
  const [prompt, setPrompt] = useState("");
  const [code, setCode] = useState("");
  // Charging to a room: the guests checked in, which room, and how the guest agrees.
  const [rooms, setRooms] = useState<RoomGuest[] | null>(null);
  const [booking, setBooking] = useState("");
  const [confirmBy, setConfirmBy] = useState<"SIGNATURE" | "CODE">("SIGNATURE");
  const [roomCode, setRoomCode] = useState("");
  const [roomTip, setRoomTip] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  // Card and mobile money go through Paystack's checkout when it is set up; this share's checkout, once opened.
  const [paystack, setPaystack] = useState(false);
  const [checkout, setCheckout] = useState<{ tab: Window | null } | null>(null);
  useEffect(() => {
    pos.onlinePayments().then((r) => setPaystack(r.enabled)).catch(() => setPaystack(false));
  }, []);
  const viaPaystack = paystack && online && (method === "CARD" || method === "MOBILE_MONEY");
  const received = useReceived(paystack);

  useEffect(() => {
    if (method !== "ROOM" || rooms) return;
    pos.rooms().then(setRooms).catch((e: PosError) => (setRooms([]), setError(e.message)));
  }, [method, rooms]);
  const guest = rooms?.find((r) => r.bookingId === booking);

  const refresh = useCallback(
    () =>
      pos
        .bill(tab.id)
        .then((b) => (setBill(b), b))
        .catch((e: PosError) => (setError(e.message), null)),
    [tab.id],
  );
  useEffect(() => void refresh(), [refresh]);

  // Whoever is next to pay: the first share with nothing against it.
  const next = (b: Bill) => b.shares.find((s) => s.status === null)?.payer ?? b.shares[0]?.payer ?? 1;
  useEffect(() => {
    if (bill && !bill.shares.some((s) => s.payer === payer && s.status === null)) setPayer(next(bill));
  }, [bill, payer]);

  const started = !!bill?.shares.some((s) => s.status !== null);
  const share: BillShare | undefined = bill?.shares.find((s) => s.payer === payer);
  const tendered = given === "" ? (share?.amount ?? 0) : Number(given);
  const change = method === "CASH" && share ? Math.max(0, Math.round((tendered - share.amount) * 100) / 100) : 0;
  const first = (name: string) => name.split(" ")[0];

  const act = async <T,>(run: () => Promise<T>): Promise<T | null> => {
    setBusy(true);
    setError("");
    try {
      return await run();
    } catch (e) {
      setError(e instanceof PosError ? e.message : "That couldn't be done.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const split = (change: Record<string, unknown>) => act(() => pos.billAction("split", { id: tab.id, ...change })).then((b) => b && setBill(b));
  // Splitting starts from the party's size for an even split, and from two for a split by item.
  const setMode = (mode: Bill["mode"]) => {
    const keep = bill && bill.mode !== "ONE" ? bill.count : null;
    const count = Math.min(30, Math.max(2, keep ?? (mode === "EVEN" ? tab.guests : 2)));
    return split(mode === "ONE" ? { mode } : mode === "EVEN" ? { mode, count } : { mode, count, assignments: (bill?.lines ?? []).map((l) => ({ lineId: l.id, payer: Math.min(l.payer, count) })) });
  };
  const setCount = (count: number) =>
    split(bill?.mode === "ITEM" ? { mode: "ITEM", count, assignments: bill.lines.map((l) => ({ lineId: l.id, payer: Math.min(l.payer, count) })) } : { mode: bill?.mode, count });
  const assign = (lineId: string, to: number) =>
    split({ mode: "ITEM", count: bill!.count, assignments: bill!.lines.map((l) => ({ lineId: l.id, payer: l.id === lineId ? to : l.payer })) });

  const settle = (result: BillResult | null) => {
    if (!result) return;
    setBill(result.bill);
    if (result.completed && result.receipt) setReceipt(result.receipt);
    setPrompt(result.prompt ?? "");
    setNeedsCode(!!result.otp);
    setCode("");
    setGiven("");
    setNumber("");
  };
  const pay = (checkoutReference?: string, asMethod: Method = method) =>
    act(() =>
      pos.billAction<BillResult>("pay", {
        id: tab.id,
        payer,
        method: asMethod,
        ...(method === "CASH" && given !== "" && { tendered: tendered }),
        ...(checkoutReference ? { reference: checkoutReference } : method === "MOBILE_MONEY" && { reference: number.trim(), network }),
        ...(method === "ROOM" && { bookingId: booking, confirmBy, ...(confirmBy === "CODE" && { code: roomCode.trim() }), ...(Number(roomTip) > 0 && { tip: Math.round(Number(roomTip) * 100) / 100 }) }),
      }),
    ).then(settle);

  const waiting = bill?.shares.find((s) => s.status === "WAITING");

  // A prompt on a customer's phone: ask the network every few seconds whether it was approved.
  const waitingId = waiting?.provider ? waiting.paymentId : null;
  useEffect(() => {
    if (!waitingId || receipt) return;
    const timer = setInterval(() => void pos.billAction<BillResult>("check", { id: tab.id, paymentId: waitingId }).then(settle).catch(() => {}), 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitingId, receipt, tab.id]);
  // Everyone has paid but the sale wasn't made (the network approved while the till was away): make it now.
  const unsold = !!bill && !bill.orderId && bill.shares.length > 0 && bill.shares.every((s) => s.status === "PAID");
  useEffect(() => {
    if (unsold && !receipt) void pos.billAction<BillResult>("complete", { id: tab.id }).then(settle).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unsold, receipt]);

  if (receipt)
    return (
      <SaleComplete
        receipt={receipt}
        venue={venue}
        place={`${tab.area ? tab.area + " · " : ""}${tab.tableLabel ? "Table " + tab.tableLabel : tab.number}`}
        table={tab.tableId && tab.tableLabel ? { id: tab.tableId, label: tab.tableLabel } : null}
        onBack={() => onFinished("tables")}
        onNew={() => onFinished("till")}
      />
    );

  const action =
    method === "ROOM" ? `Charge ${money(share?.amount ?? 0)} to ${guest?.room || "room"}` : method === "CASH" ? `Take ${money(share?.amount ?? 0)} cash` : viaPaystack ? `Pay ${money(share?.amount ?? 0)} with Paystack` : method === "MOBILE_MONEY" ? `Send ${money(share?.amount ?? 0)} request` : `Take ${money(share?.amount ?? 0)} by card`;
  const ready = !busy && !!share && share.status === null && (method !== "CASH" || tendered >= share.amount) && (method !== "MOBILE_MONEY" || viaPaystack || /^[0-9+() -]{9,20}$/.test(number.trim())) && (method !== "ROOM" || (!!booking && (confirmBy === "SIGNATURE" || roomCode.trim() !== ""))) && online;

  return (
    <Modal
      title={`Bill and pay · ${tab.tableLabel ? `Table ${tab.tableLabel}` : tab.number}`}
      description={`${tab.guests} guest${tab.guests === 1 ? "" : "s"} · tab ${money(bill?.total ?? 0)}${tax > 0 ? ` including ${money(tax)} tax` : ""}`}
      onClose={onClose}
      wide
      status={bill && bill.outstanding > 0 ? `${money(bill.outstanding)} is still to pay.` : undefined}
      actions={
        <>
          <button type="button" onClick={onClose} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Back to tab
          </button>
          {!waiting && (
            <button type="button" disabled={!ready} onClick={() => (viaPaystack ? setCheckout({ tab: openCheckoutTab() }) : void pay())} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
              {action}
            </button>
          )}
        </>
      }
    >
      {bill && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div role="group" aria-label="How to split" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
              {([["ONE", "One bill"], ["EVEN", "Split evenly"], ["ITEM", "By item"]] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={bill.mode === key}
                  disabled={started || busy}
                  onClick={() => void setMode(key)}
                  className={`h-9 rounded-lg text-sm disabled:opacity-60 ${bill.mode === key ? "bg-white font-semibold shadow-sm" : "text-muted-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {bill.mode !== "ONE" && (
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{bill.mode === "EVEN" ? `Split ${bill.count} ways · ${money(bill.shares[0]?.amount ?? 0)} each` : `${bill.count} payers`}</span>
                <span className="flex items-center gap-1" role="group" aria-label="Payers">
                  <button type="button" aria-label="Fewer payers" disabled={started || busy || bill.count <= 2} onClick={() => void setCount(bill.count - 1)} className="h-9 w-9 rounded-lg border border-border disabled:opacity-40">
                    −
                  </button>
                  <span aria-label="Payer count" className="w-8 text-center font-semibold">
                    {bill.count}
                  </span>
                  <button type="button" aria-label="More payers" disabled={started || busy || bill.count >= 30} onClick={() => void setCount(bill.count + 1)} className="h-9 w-9 rounded-lg border border-border disabled:opacity-40">
                    +
                  </button>
                </span>
              </div>
            )}
            {bill.mode === "ITEM" && (
              <ul aria-label="Who pays what" className="divide-y divide-border rounded-xl border border-border text-sm">
                {bill.lines.map((l) => (
                  <li key={l.id} className="flex items-center gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate">
                      {l.qty} × {l.name}
                    </span>
                    <span className="tabular-nums text-muted-foreground">{money(l.total)}</span>
                    <select aria-label={`Who pays ${l.name}`} disabled={started || busy} value={l.payer} onChange={(e) => void assign(l.id, Number(e.target.value))} className="h-9 rounded-lg border border-border bg-white px-2 text-sm">
                      {Array.from({ length: bill.count }, (_, i) => (
                        <option key={i} value={i + 1}>
                          Guest {i + 1}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            )}
            {bill.discount > 0 && (
              <p className="text-sm text-muted-foreground">
                Discount{bill.discountReason ? ` · ${bill.discountReason}` : ""}: −{money(bill.discount)}
              </p>
            )}
            <ul aria-label="Payers" className="space-y-2">
              {bill.shares.map((s) => (
                <li key={s.payer}>
                  <button
                    type="button"
                    aria-label={`${s.label} ${money(s.amount)}`}
                    disabled={s.status !== null}
                    onClick={() => setPayer(s.payer)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left ${payer === s.payer && s.status === null ? "border-primary ring-1 ring-primary" : "border-border"}`}
                  >
                    <span>
                      <span className="block text-sm font-semibold">
                        {s.label} · {money(s.amount)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {s.method
                          ? `${NAME[s.method]}${s.method === "CASH" && s.tendered ? ` · ${money(s.tendered)} given${s.tendered > s.amount ? `, ${money(s.tendered - s.amount)} change` : ""}` : s.reference ? ` · ${phoneOf(s.reference)}` : ""}`
                          : "Choose how they pay"}
                      </span>
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${s.status === "PAID" ? "bg-[#ECFDF3] text-[#067647]" : s.status === "WAITING" ? "bg-[#EFF8FF] text-[#175CD3]" : payer === s.payer ? "bg-primary-soft text-primary-ink" : "bg-muted text-secondary-foreground"}`}
                    >
                      {s.status === "PAID" ? "Paid" : s.status === "WAITING" ? "Waiting for approval" : payer === s.payer ? "Now" : "To pay"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex justify-between border-t border-border pt-3 text-sm">
              <span className="text-muted-foreground">Paid so far</span>
              <span className="font-semibold">
                {money(bill.paid)} of {money(bill.total)}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {waiting && waiting.provider ? (
              <div className="space-y-3 rounded-xl bg-[#EFF8FF] p-4 text-sm text-[#175CD3]">
                <p className="font-semibold">
                  A prompt for {money(waiting.amount)} has gone to {numberOf(waiting.reference)}.
                </p>
                <p>{prompt || `Ask ${waiting.label} to approve it on their phone. This updates by itself when they do.`}</p>
                {needsCode && (
                  <div className="flex gap-2">
                    <input
                      aria-label="Voucher code"
                      className="h-11 flex-1 rounded-lg border border-[#B2DDFF] bg-white px-3 text-sm"
                      inputMode="numeric"
                      value={code}
                      maxLength={12}
                      onChange={(e) => setCode(e.target.value.replace(/[^0-9A-Za-z]/g, ""))}
                    />
                    <button type="button" disabled={busy || !code} onClick={() => void act(() => pos.billAction<BillResult>("otp", { id: tab.id, paymentId: waiting.paymentId, otp: code })).then(settle)} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
                      Send code
                    </button>
                  </div>
                )}
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void act(() => pos.billAction<BillResult>("check", { id: tab.id, paymentId: waiting.paymentId })).then(settle)} className="h-11 flex-1 rounded-lg bg-primary text-sm font-medium text-primary-foreground">
                    Check now
                  </button>
                  <button type="button" disabled={busy} onClick={() => void act(() => pos.billAction<BillResult>("fail", { id: tab.id, paymentId: waiting.paymentId })).then((r) => (settle(r), r && setPayer(waiting.payer)))} className="h-11 flex-1 rounded-lg border border-[#175CD3] bg-white text-sm">
                    Cancel request
                  </button>
                </div>
              </div>
            ) : waiting ? (
              <div className="space-y-3 rounded-xl bg-[#EFF8FF] p-4 text-sm text-[#175CD3]">
                <p className="font-semibold">
                  Waiting for {waiting.label} to approve {money(waiting.amount)} on {waiting.reference}.
                </p>
                <p>When the customer has approved it on their phone, confirm it here. If it was refused or timed out, cancel it and they can pay another way.</p>
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void act(() => pos.billAction<BillResult>("confirm", { id: tab.id, paymentId: waiting.paymentId })).then(settle)} className="h-11 flex-1 rounded-lg bg-primary text-sm font-medium text-primary-foreground">
                    Customer approved
                  </button>
                  <button type="button" disabled={busy} onClick={() => void act(() => pos.billAction<BillResult>("fail", { id: tab.id, paymentId: waiting.paymentId })).then((r) => (settle(r), r && setPayer(waiting.payer)))} className="h-11 flex-1 rounded-lg border border-[#175CD3] bg-white text-sm">
                    It didn't go through
                  </button>
                </div>
              </div>
            ) : share && share.status === null ? (
              <>
                <h3 className="text-sm font-semibold">{first(share.label) === "Whole" ? "The whole bill pays with" : `${share.label} pays with`}</h3>
                <div role="group" aria-label="Method" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[...METHODS, ...(canRoom ? ([["ROOM", "Charge to room"]] as [Method, string][]) : [])].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={method === key}
                      onClick={() => setMethod(key)}
                      className={`h-11 rounded-xl border text-sm ${method === key ? "border-primary bg-primary-soft font-semibold text-primary-ink" : "border-border"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {method === "CASH" && (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">
                      Cash received
                      <input
                        className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-right text-sm"
                        inputMode="decimal"
                        value={given}
                        placeholder={share.amount.toFixed(2)}
                        onChange={(e) => setGiven(e.target.value.replace(/[^0-9.]/g, ""))}
                      />
                    </label>
                    <div role="group" aria-label="Quick amounts" className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setGiven(share.amount.toFixed(2))} className="h-9 rounded-lg border border-border px-3 text-xs">
                        Exact
                      </button>
                      {quickAmounts(share.amount).map((a) => (
                        <button key={a} type="button" onClick={() => setGiven(String(a))} className="h-9 rounded-lg border border-border px-3 text-xs">
                          {money(a).replace(/\.00$/, "")}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Change</span>
                      <span className="font-semibold">{money(change)}</span>
                    </div>
                  </div>
                )}
                {method === "ROOM" && (
                  <div className="space-y-3">
                    <label className="block text-sm font-medium">
                      Room
                      <select value={booking} onChange={(e) => setBooking(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm">
                        <option value="">{rooms === null ? "Loading…" : rooms.length ? "Choose a room" : "No guest is checked in"}</option>
                        {(rooms ?? []).map((r) => (
                          <option key={r.bookingId} value={r.bookingId}>
                            {r.room || r.bookingNumber} · checked in
                          </option>
                        ))}
                      </select>
                    </label>
                    {guest && (
                      <div className="flex items-center gap-3 rounded-xl bg-[#F9FAFB] p-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FEF3F2] text-xs font-semibold text-[#B42318]">
                          {guest.guest.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}
                        </span>
                        <span className="text-sm">
                          <span className="block font-semibold">{guest.guest}</span>
                          <span className="block text-xs text-muted-foreground">
                            Checked in {guest.checkIn} · leaves {guest.checkOut} · room charges allowed
                          </span>
                        </span>
                      </div>
                    )}
                    <label className="block text-sm font-medium">
                      Guest confirms by
                      <select value={confirmBy} onChange={(e) => setConfirmBy(e.target.value as "SIGNATURE" | "CODE")} className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm">
                        <option value="SIGNATURE">Signature on the printed bill</option>
                        <option value="CODE">The code on their booking</option>
                      </select>
                    </label>
                    {confirmBy === "CODE" && (
                      <label className="block text-sm font-medium">
                        Booking code
                        <input className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm" value={roomCode} onChange={(e) => setRoomCode(e.target.value)} autoComplete="off" />
                      </label>
                    )}
                    <label className="block text-sm font-medium">
                      Tip, if the guest adds one
                      <input
                        inputMode="decimal"
                        aria-label="Tip"
                        placeholder="0.00"
                        className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm"
                        value={roomTip}
                        onChange={(e) => setRoomTip(e.target.value.replace(/[^0-9.]/g, "").slice(0, 9))}
                      />
                      <span className="mt-1 block text-xs font-normal text-muted-foreground">Goes on the guest's booking as its own line, not into the sale.</span>
                    </label>
                    <p className="rounded-xl bg-[#EFF8FF] p-3 text-xs text-[#175CD3]">Room charges are settled at checkout. They count as sales now and leave the drawer total unchanged.</p>
                  </div>
                )}
                {method === "MOBILE_MONEY" && !viaPaystack && (
                  <div role="group" aria-label="Network" className="grid grid-cols-3 gap-2">
                    {NETWORKS.map(([key, label]) => (
                      <button key={key} type="button" aria-pressed={network === key} onClick={() => setNetwork(key)} className={`h-10 rounded-xl border text-sm ${network === key ? "border-primary bg-primary-soft font-semibold text-primary-ink" : "border-border"}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {method === "MOBILE_MONEY" && !viaPaystack && (
                  <label className="block text-sm font-medium">
                    Payer's mobile number
                    <input className="mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm" inputMode="tel" value={number} placeholder="024 555 0182" onChange={(e) => setNumber(e.target.value.replace(/[^0-9+() -]/g, ""))} />
                  </label>
                )}
                {viaPaystack && share && received.paid.filter((r) => r.amount === share.amount).map((r) => (
                  <button key={r.reference} type="button" disabled={busy} onClick={() => void pay(r.reference, r.method).then(() => received.reload())} className="block w-full rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-left text-xs font-semibold text-[#93370D] disabled:opacity-50">
                    Use the {money(share.amount)} payment already received through Paystack ({r.method === "CARD" ? "card" : "mobile money"})
                  </button>
                ))}
                {viaPaystack && <p className="text-xs text-muted-foreground">{method === "CARD" ? "Card" : "Mobile money"} is paid on Paystack's checkout, which opens in a new tab.</p>}
                {!online && <p className="text-xs text-muted-foreground">Taking payments needs a connection.</p>}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Everyone has paid.</p>
            )}
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
          </div>
        </div>
      )}
      {!bill && error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {checkout && share && (
        <PaystackCheckout
          amount={share.amount}
          method={method as "CARD" | "MOBILE_MONEY"}
          tabId={tab.id}
          tab={checkout.tab}
          onCancel={() => setCheckout(null)}
          onPaid={(reference) => (setCheckout(null), void pay(reference))}
        />
      )}
    </Modal>
  );
}
