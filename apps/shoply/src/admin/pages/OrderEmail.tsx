// global imports
import { useEffect, useState } from "react";

// local imports
import { emailOrderCustomer, previewOrderEmail, UnauthorizedError } from "../api";
import { useAdminData } from "../data";
import { brandName } from "../brand";
import { formatMoney } from "../shared";
import { stageOf } from "../model";
import { Modal, Notice, btn, btnSolid, inputCls } from "../ui";
import type { AdminOrder, OrderEmailPreview } from "../types";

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
                message: `Hi ${first},\n\nThank you for choosing ${shop}. Your order ${o.orderNumber} (${total}) has not been paid for yet, so we have not started on it.\n\nYou can finish your payment securely with the button below. If you ran into a problem at checkout, reply to this email and we will help you finish. If you have changed your mind, there is nothing you need to do.\n\nWith thanks,\n${shop}`,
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
    const [payButton, setPayButton] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [mobile, setMobile] = useState(false);
    const [done, setDone] = useState<string | null>(null);

    if (!order.customerEmail) return <p className="m-0 text-black/50">This order has no customer email, so there is nobody to email.</p>;

    function start(next: Preset) {
        const d = draft(next, order);
        setPreset(next);
        setSubject(d.subject);
        setMessage(d.message);
        setSummary(next === "PAYMENT");
        setPayButton(next === "PAYMENT" && stage === "AWAITING_PAYMENT");
        setError(null);
        setDone(null);
    }

    async function send() {
        setBusy(true);
        setError(null);
        try {
            const sent = await emailOrderCustomer(token, order.orderNumber, { subject: subject.trim(), message: message.trim(), includeSummary: summary, payButton });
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
    const preview = useLivePreview(token, order.orderNumber, preset !== null, subject, message, summary, payButton);

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
                {stage === "AWAITING_FULFILMENT" && <button className={btn} onClick={() => start("PIECE_READY")}>{LABEL.PIECE_READY}</button>}
                {(stage === "AWAITING_FULFILMENT" || stage === "SHIPPED" || stage === "COMPLETED") && <button className={btn} onClick={() => start("ON_THE_WAY")}>{LABEL.ON_THE_WAY}</button>}
                {stage === "AWAITING_PAYMENT" && <button className={btn} onClick={() => start("PAYMENT")}>{LABEL.PAYMENT}</button>}
                <button className={btn} onClick={() => start("CUSTOM")}>Email customer</button>
            </div>
            {done && <Notice>{done}</Notice>}
            <p className="m-0 text-[11px] text-black/40">Actions above change the order straight away. Emails here go to the customer as soon as you press Send.</p>

            <Modal
                open={preset !== null}
                onClose={() => { if (!busy) setPreset(null); }}
                title={`Email ${order.customerName || "the customer"}`}
                footer={
                    <>
                        <button className={btnSolid} disabled={!ready || busy} onClick={() => void send()}>{busy ? "Sending…" : `Send to ${order.customerEmail}`}</button>
                        <button className={btn} disabled={busy} onClick={() => setPreset(null)}>Cancel</button>
                        {error && <span className="basis-full"><Notice tone="error">{error}</Notice></span>}
                    </>
                }
            >
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,640px)]">
                    <div className="space-y-4">
                        <p className="m-0 text-black/55">To {order.customerEmail}</p>
                        <label className="block">
                            <span className="mb-1 block text-[11px] text-black/50">Start from (this replaces what is below)</span>
                            <select className={inputCls} value={preset ?? "CUSTOM"} onChange={(e) => start(e.target.value as Preset)}>
                                {(Object.keys(LABEL) as Preset[]).map((p) => <option key={p} value={p}>{LABEL[p]}</option>)}
                            </select>
                        </label>
                        <label className="block">
                            <span className="mb-1 block text-[11px] text-black/50">Subject</span>
                            <input className={inputCls} value={subject} maxLength={150} onChange={(e) => setSubject(e.target.value)} />
                        </label>
                        <label className="block">
                            <span className="mb-1 block text-[11px] text-black/50">Message</span>
                            <textarea className={inputCls} rows={12} value={message} maxLength={5000} onChange={(e) => setMessage(e.target.value)} />
                        </label>
                        <label className="flex items-center gap-2"><input type="checkbox" checked={summary} onChange={(e) => setSummary(e.target.checked)} /> Add the order’s items and total under the message</label>
                        {stage === "AWAITING_PAYMENT" && (
                            <label className="flex items-center gap-2"><input type="checkbox" checked={payButton} onChange={(e) => setPayButton(e.target.checked)} /> Add a “Pay now” button that opens their checkout</label>
                        )}
                    </div>
                    <div className="flex min-w-0 flex-col">
                        <div className="mb-2 flex items-center justify-between gap-2">
                            <p className="m-0 text-[11px] uppercase tracking-[0.08em] text-black/50">How it will look</p>
                            <span className="flex items-center gap-2">
                                {preview.loading && <span className="text-[11px] text-black/45">Updating…</span>}
                                <span role="group" aria-label="Preview size" className="inline-flex gap-1">
                                    <button className={mobile ? btn : btnSolid} onClick={() => setMobile(false)} aria-pressed={!mobile}>Desktop</button>
                                    <button className={mobile ? btnSolid : btn} onClick={() => setMobile(true)} aria-pressed={mobile}>Mobile</button>
                                </span>
                            </span>
                        </div>
                        <p className="m-0 mb-1 text-[12.5px] text-black/60">To: {preview.data?.to ?? order.customerEmail}</p>
                        <p className="m-0 mb-2 text-[12.5px] text-black/60">Subject: <strong>{preview.data?.subject ?? (subject || "(no subject)")}</strong></p>
                        {preview.error && <Notice tone="error">Couldn’t build the preview: {preview.error}</Notice>}
                        <div className="overflow-x-auto bg-[var(--a-subtle)] p-3">
                            {preview.data?.html
                                ? <iframe title="Email preview" sandbox="" srcDoc={preview.data.html} style={{ width: mobile ? 375 : 600, maxWidth: "100%", height: 620, border: 0, background: "#fff", display: "block", margin: "0 auto" }} />
                                : <p className="m-0 py-16 text-center text-black/45">{preview.error ? "" : "Write a subject and message to see the preview."}</p>}
                        </div>
                        {preview.data && preview.data.warnings.length > 0 && (
                            <div className="mt-3"><Notice tone="warn">{preview.data.warnings.map((w) => <span key={w} className="block">• {w}</span>)}</Notice></div>
                        )}
                    </div>
                </div>
            </Modal>
        </div>
    );
}

/** The server's own drawing of the email, refreshed shortly after the writer stops typing, so the preview is exactly what is sent. */
function useLivePreview(token: string, orderNumber: string, active: boolean, subject: string, message: string, includeSummary: boolean, payButton: boolean) {
    const [data, setData] = useState<OrderEmailPreview | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!active) { setData(null); setError(null); return; }
        if (!subject.trim() || !message.trim()) { setLoading(false); setError(null); return; }
        const ctl = new AbortController();
        setLoading(true);
        const timer = window.setTimeout(() => {
            previewOrderEmail(token, orderNumber, { subject: subject.trim(), message: message.trim(), includeSummary, payButton }, ctl.signal)
                .then((p) => { setData(p); setError(null); })
                .catch((e) => { if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : "The preview could not be drawn."); })
                .finally(() => { if (!ctl.signal.aborted) setLoading(false); });
        }, 450);
        return () => { window.clearTimeout(timer); ctl.abort(); };
    }, [active, token, orderNumber, subject, message, includeSummary, payButton]);

    return { data, loading, error };
}
