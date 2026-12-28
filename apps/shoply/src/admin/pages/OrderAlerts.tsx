// global imports
import { useEffect, useState } from "react";

// local imports
import { fetchOrderAlerts, saveOrderAlerts, sendOrderAlert, UnauthorizedError } from "../api";
import { useAdminData } from "../data";
import { Card, Notice, btn, btnSolid, inputCls } from "../ui";
import type { OrderAlertSettings } from "../types";

/** Settings: the email the shop gets when an order is paid, and where it goes. */
export function OrderAlertsCard() {
    const { token, unauthorized } = useAdminData();
    const [saved, setSaved] = useState<OrderAlertSettings | null>(null);
    const [enabled, setEnabled] = useState(true);
    const [email, setEmail] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);

    useEffect(() => {
        let live = true;
        fetchOrderAlerts(token).then((s) => {
            if (!live) return;
            setSaved(s);
            setEnabled(s.enabled);
            setEmail(s.email ?? "");
        }).catch((err) => {
            if (err instanceof UnauthorizedError) return unauthorized();
            if (live) setError(err instanceof Error ? err.message : "Couldn’t load the alert settings.");
        });
        return () => { live = false; };
    }, [token, unauthorized]);

    const changed = !!saved && (enabled !== saved.enabled || email.trim().toLowerCase() !== (saved.email ?? ""));

    async function save() {
        setBusy(true);
        setError(null);
        setDone(false);
        try {
            const next = await saveOrderAlerts(token, { enabled, email: email.trim() });
            setSaved(next);
            setEmail(next.email ?? "");
            setDone(true);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError(err instanceof Error ? err.message : "It wasn’t saved.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <Card title="New order alerts">
            <p className="m-0 text-black/70">When a customer’s payment goes through, you get an email with the order: who bought, what, where to send it and how it was paid.</p>
            <label className="mt-4 flex items-center gap-2"><input type="checkbox" checked={enabled} disabled={!saved} onChange={(e) => { setDone(false); setEnabled(e.target.checked); }} /> Email me when an order is paid</label>
            <label className="mt-4 block">
                <span className="mb-1 block text-[11px] text-black/50">Send alerts to</span>
                <input type="email" className={inputCls} value={email} disabled={!saved || !enabled} placeholder={saved?.contactEmail ?? "you@yourshop.com"} onChange={(e) => { setDone(false); setEmail(e.target.value); }} />
                <span className="mt-1 block text-[11.5px] leading-4 text-black/45">Leave it empty to use your shop’s contact email{saved?.contactEmail ? ` (${saved.contactEmail})` : ""}.</span>
            </label>
            {saved && <p className="m-0 mt-3 text-black/60">{saved.enabled ? (saved.sendsTo ? <>Alerts go to <b>{saved.sendsTo}</b>.</> : "Alerts are on, but there is no email address to send them to yet. Enter one above.") : "Alerts are off."}</p>}
            {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}
            {done && <div className="mt-3"><Notice>Saved.</Notice></div>}
            <div className="mt-4"><button className={btnSolid} disabled={busy || !changed} onClick={() => void save()}>{busy ? "Saving..." : "Save"}</button></div>
        </Card>
    );
}

/** On an order: send the shop the alert for it now, whatever its payment status. */
export function AlertToShop({ orderNumber }: { orderNumber: string }) {
    const { token, unauthorized } = useAdminData();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

    async function send() {
        setBusy(true);
        setMessage(null);
        try {
            const sent = await sendOrderAlert(token, orderNumber);
            setMessage({ text: `Sent to ${sent.sentTo}. It says: ${sent.paymentStatus}.`, error: false });
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setMessage({ text: err instanceof Error ? err.message : "It wasn’t sent.", error: true });
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="flex flex-wrap items-center gap-3">
            <button className={btn} disabled={busy} onClick={() => void send()}>{busy ? "Sending…" : "Email an alert to the shop"}</button>
            {message && <span className={message.error ? "text-[#991b1b]" : "text-black/60"} role={message.error ? "alert" : "status"}>{message.text}</span>}
        </div>
    );
}
