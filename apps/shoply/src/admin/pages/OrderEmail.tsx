// global imports
import { useState } from "react";

// local imports
import { emailOrderCustomer, UnauthorizedError } from "../api";
import { useAdminData } from "../data";
import { brandName } from "../brand";
import { formatMoney } from "../shared";
import { stageOf } from "../model";
import { Notice, btn, btnSolid, inputCls } from "../ui";
import type { AdminOrder } from "../types";

type Preset = "PIECE_READY" | "ON_THE_WAY" | "PAYMENT" | "CUSTOM";

const LABEL: Record<Preset, string> = {
    PIECE_READY: "Piece is ready",
    ON_THE_WAY: "Order on the way",
    PAYMENT: "Payment reminder",
    CUSTOM: "Write your own",
};

const firstName = (o: AdminOrder) => (o.customerName ?? "").trim().split(/\s+/)[0] || "there";

/** The wording each ready-made message starts from, with the order's own details already in. The shop edits it before sending. */
function draft(preset: Preset, o: AdminOrder): { subject: string; message: string } {
    const shop = brandName();
    const first = firstName(o);
    const items = o.items.map((i) => i.name ?? i.sku).join(", ");
    const total = formatMoney(o.grandTotal, o.currency);
    switch (preset) {
        case "PIECE_READY":
            return {
                subject: `Your ${shop} order ${o.orderNumber} is ready`,
                message: `Hi ${first},\n\nGood news: your order ${o.orderNumber}${items ? ` (${items})` : ""} is ready.\n\n${o.deliveryMethod === "PICKUP"
                    ? "You can come and collect it from us whenever suits you. Reply to this email to arrange a time."
                    : "We will send it out soon, and email you the tracking details as soon as it is on its way."}\n\nWith thanks,\n${shop}`,
            };
        case "ON_THE_WAY":
            return {
                subject: `Your ${shop} order ${o.orderNumber} is on its way`,
                message: `Hi ${first},\n\nYour order ${o.orderNumber} is on its way to you.${o.trackingNumber ? `\n\nTracking number: ${o.trackingNumber}` : ""}${o.trackingUrl ? `\nTrack it here: ${o.trackingUrl}` : ""}\n\nIf anything is not right when it arrives, reply to this email and we will help.\n\nWith thanks,\n${shop}`,
            };
        case "PAYMENT":
            return {
                subject: `Your ${shop} order ${o.orderNumber} is waiting for payment`,
                message: `Hi ${first},\n\nThank you for choosing ${shop}. Your order ${o.orderNumber} (${total}) has not been paid for yet, so we have not started on it.\n\nIf you ran into a problem at checkout, reply to this email and we will help you finish. If you have changed your mind, there is nothing you need to do.\n\nWith thanks,\n${shop}`,
            };
        default:
            return { subject: `Your ${shop} order ${o.orderNumber}`, message: `Hi ${first},\n\n\n\nWith thanks,\n${shop}` };
    }
}

/**
 * Emailing the customer of an order from the order itself. The buttons start a message from ready-made wording that has the
 * order's details in; the shop reads and edits it, sees how it will look, and sends it to the customer straight away. It goes out
 * as an order email (not marketing) and is kept under Sent emails.
 */
export function EmailCustomer({ order }: { order: AdminOrder }) {
    const { token, unauthorized } = useAdminData();
    const stage = stageOf(order);
    const [preset, setPreset] = useState<Preset | null>(null);
    const [subject, setSubject] = useState("");
    const [message, setMessage] = useState("");
    const [summary, setSummary] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState<string | null>(null);

    if (!order.customerEmail) return <p className="m-0 text-black/50">This order has no customer email, so there is nobody to email.</p>;

    function start(next: Preset) {
        const d = draft(next, order);
        setPreset(next);
        setSubject(d.subject);
        setMessage(d.message);
        setSummary(next === "PAYMENT");
        setError(null);
        setDone(null);
    }

    async function send() {
        setBusy(true);
        setError(null);
        try {
            const sent = await emailOrderCustomer(token, order.orderNumber, { subject: subject.trim(), message: message.trim(), includeSummary: summary });
            setDone(`Sent to ${sent.sentTo}. It is kept under Sent emails.`);
            setPreset(null);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError(err instanceof Error ? err.message : "It wasn’t sent.");
        } finally {
            setBusy(false);
        }
    }

    const ready = subject.trim() && message.trim();
    const paragraphs = message.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

    return (
        <div className="space-y-3">
            {preset === null ? (
                <>
                    <div className="flex flex-wrap gap-2">
                        {stage === "AWAITING_FULFILMENT" && <button className={btn} onClick={() => start("PIECE_READY")}>{LABEL.PIECE_READY}</button>}
                        {(stage === "AWAITING_FULFILMENT" || stage === "SHIPPED" || stage === "COMPLETED") && <button className={btn} onClick={() => start("ON_THE_WAY")}>{LABEL.ON_THE_WAY}</button>}
                        {stage === "AWAITING_PAYMENT" && <button className={btn} onClick={() => start("PAYMENT")}>{LABEL.PAYMENT}</button>}
                        <button className={btn} onClick={() => start("CUSTOM")}>Email customer</button>
                    </div>
                    {done && <Notice>{done}</Notice>}
                    <p className="m-0 text-[11px] text-black/40">Actions above change the order straight away. Emails here go to the customer as soon as you press Send.</p>
                </>
            ) : (
                <div className="space-y-4 border border-[var(--a-border)] p-4">
                    <div>
                        <p className="m-0 font-medium">Email {order.customerName || "the customer"}</p>
                        <p className="m-0 text-black/55">To {order.customerEmail}</p>
                    </div>
                    <label className="block">
                        <span className="mb-1 block text-[11px] text-black/50">Start from (this replaces what is below)</span>
                        <select className={inputCls} value={preset} onChange={(e) => start(e.target.value as Preset)}>
                            {(Object.keys(LABEL) as Preset[]).map((p) => <option key={p} value={p}>{LABEL[p]}</option>)}
                        </select>
                    </label>
                    <label className="block">
                        <span className="mb-1 block text-[11px] text-black/50">Subject</span>
                        <input className={inputCls} value={subject} maxLength={150} onChange={(e) => setSubject(e.target.value)} />
                    </label>
                    <label className="block">
                        <span className="mb-1 block text-[11px] text-black/50">Message</span>
                        <textarea className={inputCls} rows={10} value={message} maxLength={5000} onChange={(e) => setMessage(e.target.value)} />
                    </label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={summary} onChange={(e) => setSummary(e.target.checked)} /> Add the order’s items and total under the message</label>
                    <div>
                        <p className="m-0 mb-1 text-[11px] uppercase tracking-[0.08em] text-black/50">How it will read</p>
                        <div className="border border-[var(--a-border-soft)] bg-[var(--a-subtle)] p-4">
                            <p className="m-0 mb-3 font-medium">{subject || "(no subject)"}</p>
                            {paragraphs.length ? paragraphs.map((p, i) => <p key={i} className="m-0 mb-3 whitespace-pre-line text-black/75">{p}</p>) : <p className="m-0 text-black/40">Your message will appear here.</p>}
                            {summary && (
                                <div className="mt-2 border-t border-[var(--a-border-soft)] pt-2 text-black/60">
                                    {order.items.map((i, n) => <p key={`${i.sku}-${n}`} className="m-0 flex justify-between gap-4"><span>{i.name ?? i.sku}{i.quantity > 1 ? ` × ${i.quantity}` : ""}</span><span>{formatMoney(i.totalPrice, order.currency)}</span></p>)}
                                </div>
                            )}
                        </div>
                    </div>
                    {error && <Notice tone="error">{error}</Notice>}
                    <div className="flex flex-wrap gap-3">
                        <button className={btnSolid} disabled={!ready || busy} onClick={() => void send()}>{busy ? "Sending…" : `Send to ${order.customerEmail}`}</button>
                        <button className={btn} disabled={busy} onClick={() => setPreset(null)}>Cancel</button>
                    </div>
                </div>
            )}
        </div>
    );
}
