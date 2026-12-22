// global imports
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

// local imports
import { GiftCardPreview } from "@shoply/components/GiftCardPreview";
import { cardAmount, giftCardFile, validCardAmount } from "@shoply/lib/giftcard";
import { brandName } from "../../brand";
import type { CardCurrency } from "@shoply/lib/giftcard";
import { UnauthorizedError, createEmailTemplate, uploadImage } from "../../api";
import { useAdminData } from "../../data";
import { ADMIN } from "../../model";
import { Card, FilterField, Notice, PageHead, btnSolid, inputCls, linkBtn } from "../../ui";
import type { EmailBlock } from "../../types";

// The server reads {{...}} as a merge variable, so what is typed here must not contain it.
const plain = (s: string) => s.replace(/\{\{|\}\}/g, "").trim();

/**
 * Makes a gift card email: draws the card for the amount, saves its picture, and creates a custom email with it,
 * ready to check and send to the person receiving it.
 */
export function GiftCardEmail() {
    const { token, unauthorized } = useAdminData();
    const navigate = useNavigate();
    const [amount, setAmount] = useState("1000");
    const [currency, setCurrency] = useState<CardCurrency>("GHS");
    const [to, setTo] = useState("");
    const [from, setFrom] = useState("");
    const [message, setMessage] = useState("");
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const value = Number(amount);

    async function create(e: FormEvent) {
        e.preventDefault();
        if (!validCardAmount(value)) return setError("Enter the amount on the card.");
        if (!plain(to) || !plain(from)) return setError("Enter who the card is for and who it is from.");
        setBusy(true);
        setError(null);
        try {
            const uploaded = await uploadImage(token, await giftCardFile(value, currency));
            const worth = cardAmount(value, currency);
            const blocks: EmailBlock[] = [
                { type: "HEADING", text: `A gift for you, ${plain(to)}` },
                { type: "TEXT", text: `${plain(from)} has sent you a ${brandName()} gift card worth ${worth}.${plain(message) ? `\n\n“${plain(message)}”` : ""}` },
                { type: "IMAGE", url: uploaded.secureUrl, alt: `${brandName()} gift card worth ${worth}` },
                { type: "TEXT", text: plain(code) ? `Your gift card code: ${plain(code)}\n\nQuote this code when you shop with us.` : "Reply to this email when you are ready to shop and we will help you use your gift card." },
                { type: "BUTTON", label: "Start shopping", url: "/collections/all" },
            ];
            const created = await createEmailTemplate(token, {
                name: `Gift card for ${plain(to)} (${worth}) ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
                subject: `${plain(from)} sent you a ${brandName()} gift card`,
                blocks,
            });
            navigate(`${ADMIN}/emails/edit/${encodeURIComponent(created.key)}`);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
            setBusy(false);
        }
    }

    return (
        <>
            <PageHead title="Gift card email" subtitle="The card is drawn for the amount you type. Check the email, then send it.">
                <Link to={`${ADMIN}/emails`} className={`${linkBtn} no-underline`}>Back to emails</Link>
            </PageHead>
            <div className="grid max-w-[1000px] items-start gap-6 lg:grid-cols-[1fr_360px]">
                <Card title="Details">
                    <form onSubmit={create} className="space-y-4">
                        <div className="grid grid-cols-[1fr_110px] gap-3">
                            <FilterField label="Amount"><input type="number" min={1} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} required /></FilterField>
                            <FilterField label="Currency">
                                <select value={currency} onChange={(e) => setCurrency(e.target.value as CardCurrency)} className={inputCls}><option>GHS</option><option>USD</option></select>
                            </FilterField>
                        </div>
                        <FilterField label="Recipient’s name"><input value={to} onChange={(e) => setTo(e.target.value)} maxLength={60} className={inputCls} required /></FilterField>
                        <FilterField label="From"><input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={60} className={inputCls} required /></FilterField>
                        <FilterField label="Message (optional)"><textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} className={inputCls} /></FilterField>
                        <FilterField label="Gift card code (optional)"><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} className={inputCls} /></FilterField>
                        <p className="m-0 text-[12.5px] text-black/55">The shop does not check codes at checkout yet, so keep your own record of each card and what has been used.</p>
                        {error && <Notice tone="error">{error}</Notice>}
                        <button type="submit" className={btnSolid} disabled={busy}>{busy ? "Making the email…" : "Make the email"}</button>
                    </form>
                </Card>
                <Card title="The card"><GiftCardPreview amount={value} currency={currency} /></Card>
            </div>
        </>
    );
}
