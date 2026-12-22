// global imports
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

// local imports
import { fetchGiftCardDetail, fetchGiftCardTotals, fetchGiftCards, giftCardAction, issueGiftCard, UnauthorizedError } from "../api";
import { useAdminData } from "../data";
import { formatMoney } from "../shared";
import { Card, Drawer, Empty, FilterField, Notice, PageHead, Pagination, Stat, StatePill, Td, Th, btn, btnDanger, btnSolid, fmtDate, fmtDateTime, inputBare, inputCls, linkBtn } from "../ui";
import type { AdminGiftCard, GiftCardAction, GiftCardDetail, GiftCardEvent, GiftCardPage, GiftCardStatus, GiftCardTotals } from "../types";

const STATUS: Record<GiftCardStatus, { label: string; color: string }> = {
    AWAITING_PAYMENT: { label: "Awaiting payment", color: "var(--a-st-pay)" },
    SCHEDULED: { label: "Scheduled", color: "var(--a-st-ful)" },
    ACTIVE: { label: "Active", color: "var(--a-st-done)" },
    USED_UP: { label: "Used up", color: "var(--a-st-ref)" },
    EXPIRED: { label: "Expired", color: "var(--a-st-ref)" },
    DISABLED: { label: "Disabled", color: "var(--a-st-can)" },
};

const EVENT: Record<GiftCardEvent["type"], string> = {
    ISSUE: "Card funded", HOLD: "Set aside for an order", RELEASE: "Given back", CAPTURE: "Spent", REFUND: "Returned to the card",
    ADJUST: "Correction", EXPIRE: "Expired balance removed", DISABLE: "Disabled", ENABLE: "Enabled", EXTEND: "Extended", RESEND: "Sent again",
};

const today = () => new Date().toISOString().slice(0, 10);
/** `expiresAt` is the start of the day after the last valid one. */
const lastDay = (iso: string | null) => (iso ? fmtDate(new Date(new Date(iso).getTime() - 1).toISOString()) : "—");
const due = (c: AdminGiftCard) => !c.deliverOn || c.deliverOn <= today();
/** A due card that has been tried and not gone: the email is failing. */
const failing = (c: AdminGiftCard) => c.status === "SCHEDULED" && due(c) && c.sendAttempts > 0;
/** The search goes in the address, so something shaped like a card code is never sent. */
const looksLikeCode = (text: string) => /^[a-z0-9]{4}([-\s]?[a-z0-9]{4}){3}$/i.test(text.trim()) || /^[a-z0-9]{4}-[a-z0-9]{4}-/i.test(text.trim());

const CardStatus = ({ card }: { card: AdminGiftCard }) => (
    <>
        <StatePill {...STATUS[card.status]} />
        {failing(card) && <span className="mt-1 block text-[11px] font-semibold text-[var(--a-st-can)]">Email is failing</span>}
    </>
);

const Labelled = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <label className="block"><span className="mb-1 block text-[11px] text-black/50">{label}</span>{children}</label>
);

function IssueForm({ onIssued }: { onIssued: (d: GiftCardDetail) => void }) {
    const { token, unauthorized } = useAdminData();
    // One id for the life of the form, so a retry or a double click cannot issue two cards.
    const [requestId] = useState(() => crypto.randomUUID());
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const get = (k: string) => String(f.get(k) ?? "").trim();
        const amount = Number(get("amount"));
        if (!(amount > 0)) { setError("Enter the amount."); return; }
        if (!get("reason")) { setError("Say why this card is being issued."); return; }
        setBusy(true); setError(null);
        try {
            onIssued(await issueGiftCard(token, {
                requestId, amount, currency: get("currency"), recipientEmail: get("recipientEmail"), reason: get("reason"),
                recipientName: get("recipientName") || undefined, senderName: get("senderName") || undefined,
                message: get("message") || undefined, deliverOn: get("deliverOn") || undefined,
            }));
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
            setBusy(false);
        }
    }

    return (
        <form onSubmit={submit} className="space-y-4 text-[13px]">
            <div><Notice>This creates a card with money on it, without a payment, and emails it to the recipient.</Notice></div>
            <div className="grid grid-cols-[1fr_110px] gap-3">
                <Labelled label="Amount"><input name="amount" inputMode="decimal" required className={inputCls} /></Labelled>
                <Labelled label="Currency"><select name="currency" className={inputCls}><option>GHS</option><option>USD</option></select></Labelled>
            </div>
            <Labelled label="Recipient email"><input name="recipientEmail" type="email" required className={inputCls} /></Labelled>
            <Labelled label="Recipient name (optional)"><input name="recipientName" maxLength={60} className={inputCls} /></Labelled>
            <Labelled label="From (optional, the shop’s name if left empty)"><input name="senderName" maxLength={60} className={inputCls} /></Labelled>
            <Labelled label="Message (optional)"><textarea name="message" maxLength={500} rows={3} className={inputCls} /></Labelled>
            <Labelled label="Send on (optional, now if left empty)"><input name="deliverOn" type="date" min={today()} className={inputCls} /></Labelled>
            <Labelled label="Reason (kept on the card’s history)"><input name="reason" required maxLength={400} placeholder="e.g. competition prize" className={inputCls} /></Labelled>
            {error && <Notice tone="error">{error}</Notice>}
            <button className={btnSolid} disabled={busy}>{busy ? "Issuing…" : "Issue gift card"}</button>
        </form>
    );
}

const ACTIONS: Record<GiftCardAction, { label: string; done: string; needsReason: boolean }> = {
    resend: { label: "Send the email again", done: "Email sent.", needsReason: false },
    adjust: { label: "Correct the balance", done: "Balance changed.", needsReason: true },
    extend: { label: "Extend", done: "Expiry moved.", needsReason: true },
    disable: { label: "Disable", done: "Card disabled.", needsReason: true },
    enable: { label: "Enable", done: "Card enabled.", needsReason: false },
};

/** Which actions fit the card's state; the server has the final say. */
function allowed(c: AdminGiftCard): GiftCardAction[] {
    const out: GiftCardAction[] = [];
    if (c.status === "ACTIVE" || (c.status === "SCHEDULED" && due(c))) out.push("resend");
    if (c.status === "SCHEDULED" || c.status === "ACTIVE" || c.status === "USED_UP") out.push("adjust");
    if (c.deliveredAt && (c.status === "ACTIVE" || c.status === "USED_UP" || c.status === "EXPIRED")) out.push("extend");
    if (c.status === "DISABLED") out.push("enable");
    else if (c.status !== "AWAITING_PAYMENT") out.push("disable");
    return out;
}

function ActionForm({ card, action, onDone, onCancel }: { card: AdminGiftCard; action: GiftCardAction; onDone: (d: GiftCardDetail) => void; onCancel: () => void }) {
    const { token, unauthorized } = useAdminData();
    const [requestId] = useState(() => crypto.randomUUID());
    const [reason, setReason] = useState("");
    const [amount, setAmount] = useState("");
    const [until, setUntil] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const info = ACTIONS[action];
    const ready = (!info.needsReason || reason.trim()) && (action !== "adjust" || Number(amount) !== 0 && Number.isFinite(Number(amount))) && (action !== "extend" || until);

    async function submit(e: FormEvent) {
        e.preventDefault();
        if (!ready) return;
        setBusy(true); setError(null);
        try {
            onDone(await giftCardAction(token, card.id, action, {
                ...(reason.trim() ? { reason: reason.trim() } : {}),
                ...(action === "adjust" ? { requestId, amount: Number(amount) } : {}),
                ...(action === "extend" ? { validUntil: until } : {}),
            }));
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
            setBusy(false);
        }
    }

    return (
        <form onSubmit={submit} className="space-y-3 border border-[var(--a-border)] p-4">
            <p className="m-0 font-medium">{info.label}</p>
            {action === "disable" && <p className="m-0 text-[12px] text-black/55">The code stops working until the card is enabled again. Use this if it was lost or sent to the wrong address.</p>}
            {action === "adjust" && <Labelled label={`Amount in ${card.currency} (a minus takes money off)`}><input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className={inputCls} /></Labelled>}
            {action === "extend" && <Labelled label="Valid until"><input type="date" value={until} min={card.expiresAt?.slice(0, 10)} onChange={(e) => setUntil(e.target.value)} className={inputCls} /></Labelled>}
            <Labelled label={info.needsReason ? "Reason" : "Reason (optional)"}><input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={400} className={inputCls} /></Labelled>
            {error && <Notice tone="error">{error}</Notice>}
            <div className="flex gap-3">
                <button className={action === "disable" ? btnDanger : btnSolid} disabled={!ready || busy}>{busy ? "Working…" : info.label}</button>
                <button type="button" className={btn} disabled={busy} onClick={onCancel}>Back</button>
            </div>
        </form>
    );
}

function Detail({ id, initial, onChanged }: { id: string; initial: GiftCardDetail | null; onChanged: () => void }) {
    const { token, unauthorized } = useAdminData();
    const [detail, setDetail] = useState(initial);
    const [action, setAction] = useState<GiftCardAction | null>(null);
    const [done, setDone] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (initial) return;
        let live = true;
        fetchGiftCardDetail(token, id).then((d) => live && setDetail(d)).catch((err) => {
            if (err instanceof UnauthorizedError) return unauthorized();
            if (live) setError((err as Error).message);
        });
        return () => { live = false; };
    }, [id, initial, token, unauthorized]);

    if (error) return <Notice tone="error">{error}</Notice>;
    if (!detail) return <p className="m-0 py-10 text-center text-[13px] text-black/50">Loading…</p>;
    const { card } = detail;
    const money = (n: number, currency = card.currency) => formatMoney(n, currency);
    const row = (label: string, value: React.ReactNode) => <div className="flex justify-between gap-4"><dt className="text-black/55">{label}</dt><dd className="m-0 text-right">{value}</dd></div>;

    return (
        <div className="space-y-6 text-[13px]">
            <div className="flex items-center justify-between gap-3">
                <span><CardStatus card={card} /></span>
                <span className="text-[20px] font-semibold">{money(card.balance)}<span className="text-[12px] font-normal text-black/50"> of {money(card.initialAmount)}</span></span>
            </div>
            {done && <div><Notice>{done}</Notice></div>}
            <dl className="mx-0 mt-0 space-y-1.5">
                {detail.available !== card.balance && row("Can be spent now", money(detail.available))}
                {row("For", [card.recipientName, card.recipientEmail].filter(Boolean).join(" · "))}
                {row("From", card.issuedBy ? `Issued by ${card.issuedBy}` : [card.purchaserName, card.purchaserEmail].filter(Boolean).join(" · ") || "—")}
                {row("Created", fmtDateTime(card.createdAt))}
                {row(card.deliveredAt ? "Sent" : "To be sent", card.deliveredAt ? fmtDateTime(card.deliveredAt) : card.deliverOn ? fmtDate(card.deliverOn) : "As soon as possible")}
                {row("Valid until", lastDay(card.expiresAt))}
                {row("Send attempts", card.sendAttempts)}
            </dl>
            {detail.message && <p className="mx-0 mt-0 border-l-2 border-[var(--a-border)] pl-3 text-black/65">{detail.message}</p>}
            {detail.imageUrl && <img src={detail.imageUrl} alt={`Gift card ending ${card.codeLast4}`} className="block w-full max-w-[260px]" />}

            {action ? (
                <ActionForm key={action} card={card} action={action} onCancel={() => setAction(null)}
                    onDone={(d) => { setDetail(d); setDone(ACTIONS[action].done); setAction(null); onChanged(); }} />
            ) : (
                <div className="flex flex-wrap gap-2">
                    {allowed(card).map((a) => <button key={a} className={a === "disable" ? btnDanger : btn} onClick={() => { setAction(a); setDone(null); }}>{ACTIONS[a].label}</button>)}
                </div>
            )}

            <section>
                <p className="m-0 mb-2 text-[11px] uppercase tracking-[0.08em] text-black/50">History</p>
                {detail.history.map((h, i) => (
                    <div key={`${h.at}-${i}`} className="flex justify-between gap-4 border-b border-[var(--a-border-soft)] py-2">
                        <span>
                            {EVENT[h.type] ?? h.type}{h.validUntil ? ` to ${fmtDate(h.validUntil)}` : ""}
                            <span className="block text-[12px] text-black/50">
                                {[fmtDateTime(h.at), h.orderNumber, h.orderAmount != null && h.orderCurrency && h.orderCurrency !== card.currency ? money(h.orderAmount, h.orderCurrency) : null, h.actor, h.note].filter(Boolean).join(" · ")}
                            </span>
                        </span>
                        {/* Only rows that move the balance show an amount, so the column adds up. */}
                        <span className="whitespace-nowrap">{h.movesBalance ? `${h.amount < 0 ? "−" : "+"}${money(Math.abs(h.amount))}` : ""}</span>
                    </div>
                ))}
            </section>
        </div>
    );
}

export function GiftCards() {
    const { token, unauthorized } = useAdminData();
    const [status, setStatus] = useState("");
    const [typed, setTyped] = useState("");
    const [q, setQ] = useState("");
    const [page, setPage] = useState(1);
    const [size, setSize] = useState(25);
    const [data, setData] = useState<GiftCardPage | null>(null);
    const [totals, setTotals] = useState<GiftCardTotals[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [open, setOpen] = useState<{ id: string; initial: GiftCardDetail | null } | null>(null);
    const [issuing, setIssuing] = useState(false);
    const [version, setVersion] = useState(0);
    const reload = useCallback(() => setVersion((v) => v + 1), []);

    useEffect(() => {
        let live = true;
        const fail = (err: unknown) => {
            if (err instanceof UnauthorizedError) return unauthorized();
            if (live) setError((err as Error).message);
        };
        setError(null);
        fetchGiftCards(token, { status, q, page: page - 1, size }).then((d) => live && setData(d)).catch(fail);
        fetchGiftCardTotals(token).then((t) => live && setTotals(t)).catch(fail);
        return () => { live = false; };
    }, [token, unauthorized, status, q, page, size, version]);

    function search(e: FormEvent) {
        e.preventDefault();
        if (looksLikeCode(typed)) { setSearchError("Don’t search with a whole card code. Use its last four characters."); return; }
        setSearchError(null); setPage(1); setQ(typed.trim());
    }

    return (
        <>
            <PageHead title="Gift cards" subtitle="Cards sold and issued, and what is left on them">
                <button className={btnSolid} onClick={() => setIssuing(true)}>Issue a card</button>
            </PageHead>
            {error && <div className="mb-5"><Notice tone="error">{error} <button className={linkBtn} onClick={reload}>Try again</button></Notice></div>}

            {totals.map((t) => (
                <div key={t.currency} className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Stat label={`Still on cards (${t.currency})`} value={formatMoney(t.outstanding, t.currency)} />
                    <Stat label={`Sold (${t.currency})`} value={formatMoney(t.sold, t.currency)} hint={t.issuedByHand ? `${formatMoney(t.issuedByHand, t.currency)} issued by hand` : undefined} />
                    <Stat label={`Spent (${t.currency})`} value={formatMoney(t.spent, t.currency)} />
                    <Stat label={`Expired (${t.currency})`} value={formatMoney(t.expired, t.currency)} hint={t.adjusted ? `Corrections ${t.adjusted < 0 ? "−" : "+"}${formatMoney(Math.abs(t.adjusted), t.currency)}` : undefined} />
                </div>
            ))}

            <div className="mb-5 mt-6 flex flex-wrap items-end gap-3">
                <form onSubmit={search} className="flex items-end gap-2">
                    <FilterField label="Search"><input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Name, email or last 4" className={`${inputBare} w-[220px]`} /></FilterField>
                    <button className={btn}>Search</button>
                </form>
                <FilterField label="Status">
                    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={`${inputBare} w-[180px]`}>
                        <option value="">All</option>
                        {Object.entries(STATUS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
                    </select>
                </FilterField>
                {(q || status) && <button className={`${linkBtn} pb-2`} onClick={() => { setTyped(""); setQ(""); setStatus(""); setPage(1); setSearchError(null); }}>Clear filters</button>}
            </div>
            {searchError && <div className="mb-5"><Notice tone="error">{searchError}</Notice></div>}

            <Card flush>
                {data?.content.length ? (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[760px] border-collapse">
                                <thead><tr><Th>Card</Th><Th>Recipient</Th><Th>From</Th><Th>Status</Th><Th>Valid until</Th><Th right>Balance</Th></tr></thead>
                                <tbody>{data.content.map((c) => (
                                    <tr key={c.id} onClick={() => setOpen({ id: c.id, initial: null })} className="cursor-pointer border-t border-[var(--a-border-soft)]">
                                        <Td className="font-medium"><button className={linkBtn}>···· {c.codeLast4}</button><span className="block text-[12px] font-normal text-black/50">{fmtDate(c.createdAt)}</span></Td>
                                        <Td>{c.recipientName || c.recipientEmail}{c.recipientName && <span className="block text-[12px] text-black/50">{c.recipientEmail}</span>}</Td>
                                        <Td>{c.issuedBy ? "Issued by hand" : c.purchaserName || c.purchaserEmail || "—"}</Td>
                                        <Td><CardStatus card={c} /></Td>
                                        <Td>{lastDay(c.expiresAt)}</Td>
                                        <Td right>{formatMoney(c.balance, c.currency)}<span className="block text-[12px] text-black/50">of {formatMoney(c.initialAmount, c.currency)}</span></Td>
                                    </tr>))}</tbody>
                            </table>
                        </div>
                        <Pagination always p={{ page, pages: Math.max(1, data.totalPages), size, total: data.totalElements, setPage, setSize: (n) => { setSize(n); setPage(1); } }} />
                    </>
                ) : <Empty>{!data ? (error ? "Nothing to show." : "Loading…") : q || status ? "No cards match." : "No gift cards yet."}</Empty>}
            </Card>

            <Drawer open={issuing} onClose={() => setIssuing(false)} title="Issue a gift card">
                <IssueForm onIssued={(d) => { setIssuing(false); setOpen({ id: d.card.id, initial: d }); reload(); }} />
            </Drawer>
            <Drawer open={open !== null} onClose={() => setOpen(null)} title="Gift card">
                {open && <Detail key={open.id} id={open.id} initial={open.initial} onChanged={reload} />}
            </Drawer>
        </>
    );
}
