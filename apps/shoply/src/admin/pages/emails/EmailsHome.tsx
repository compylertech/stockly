// global imports
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

// local imports
import { UnauthorizedError, deleteEmailTemplate, duplicateEmailTemplate, fetchEmailLog, fetchEmailTemplate, fetchEmailTemplates, resendEmail, updateEmailTemplate } from "../../api";
import { useGiftCardOptions } from "@shoply/lib/use-gift-cards";
import { useAdminData } from "../../data";
import { usePaged } from "../../hooks";
import { ADMIN } from "../../model";
import { Card, Empty, Notice, PageHead, Pagination, StatePill, Tabs, Td, Th, btn, btnSolid, fmtDateTime, linkBtn } from "../../ui";
import type { EmailLogRow, EmailTemplate } from "../../types";
import { Subscribers } from "./Subscribers";

type Tab = "automatic" | "custom" | "sent" | "subscribers";

const STATUS: Record<EmailLogRow["status"], { label: string; color: string }> = {
    SENT: { label: "Sent", color: "var(--a-st-done)" },
    QUEUED: { label: "Waiting", color: "var(--a-st-pay)" },
    FAILED: { label: "Failed", color: "var(--a-st-can)" },
    SKIPPED: { label: "Skipped", color: "var(--a-st-ref)" },
    TEST: { label: "Test", color: "var(--a-st-ful)" },
};

const onOff = (enabled: boolean) => <StatePill label={enabled ? "On" : "Off"} color={enabled ? "var(--a-st-done)" : "var(--a-st-ref)"} />;

/** The list of emails: automatic ones, custom ones, and what has been sent. */
export function EmailsHome() {
    const { token, unauthorized } = useAdminData();
    const navigate = useNavigate();
    const giftCards = useGiftCardOptions();
    const [params, setParams] = useSearchParams();
    const requested = params.get("tab") as Tab | null;
    const tab: Tab = requested && ["automatic", "custom", "sent", "subscribers"].includes(requested) ? requested : "automatic";

    const [templates, setTemplates] = useState<EmailTemplate[] | null>(null);
    const [log, setLog] = useState<EmailLogRow[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

    const load = useCallback(async () => {
        setError(null);
        try {
            const [t, l] = await Promise.all([fetchEmailTemplates(token), fetchEmailLog(token, undefined, 200)]);
            setTemplates(t);
            setLog(l);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
        }
    }, [token, unauthorized]);
    useEffect(() => { void load(); }, [load]);

    const system = (templates ?? []).filter((t) => t.system);
    const custom = (templates ?? []).filter((t) => !t.system);
    const nameOf = (key: string) => templates?.find((t) => t.key === key)?.name ?? key;
    const customPages = usePaged(custom, "custom");
    const sentPages = usePaged(log ?? [], "sent");

    async function duplicate(key: string) {
        setBusy(key);
        try {
            const copy = await duplicateEmailTemplate(token, key);
            navigate(`${ADMIN}/emails/edit/${encodeURIComponent(copy.key)}`);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
        } finally {
            setBusy(null);
        }
    }

    /** Switches an email on or off from the list. The saved subject and content are sent back unchanged. */
    async function setEnabled(key: string, enabled: boolean) {
        setBusy(key);
        setError(null);
        try {
            const full = await fetchEmailTemplate(token, key);
            await updateEmailTemplate(token, key, { subject: full.subject, blocks: full.blocks, enabled });
            await load();
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
        } finally {
            setBusy(null);
        }
    }

    /** Sends a failed order email again, then replaces that row with what happened this time. */
    async function resend(id: string) {
        setBusy(id);
        setError(null);
        try {
            const row = await resendEmail(token, id);
            setLog((rows) => rows && (row.id === id ? rows.map((r) => (r.id === id ? row : r)) : [row, ...rows.filter((r) => r.id !== id)]));
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
        } finally {
            setBusy(null);
        }
    }

    async function remove(key: string) {
        setBusy(key);
        try {
            await deleteEmailTemplate(token, key);
            setConfirmDelete(null);
            await load();
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
        } finally {
            setBusy(null);
        }
    }

    return (
        <>
            <PageHead title="Emails" subtitle="The emails your customers receive">
                {/* While gift cards are off, cards asked for by message are still sent from here. */}
                {giftCards && !giftCards.enabled && <Link to={`${ADMIN}/emails/gift-card`} className={`${btn} no-underline`}>Gift card email</Link>}
                <Link to={`${ADMIN}/emails/new`} className={`${btnSolid} no-underline`}>New email</Link>
            </PageHead>
            {error && <div className="mb-5"><Notice tone="error">{error} <button className={linkBtn} onClick={() => void load()}>Reload</button></Notice></div>}

            <div className="mb-5">
                <Tabs<Tab>
                    value={tab}
                    onChange={(t) => setParams(t === "automatic" ? {} : { tab: t })}
                    items={[
                        { id: "automatic", label: "Automatic emails", count: templates ? system.length : undefined },
                        { id: "custom", label: "Custom emails", count: templates ? custom.length : undefined },
                        { id: "sent", label: "Sent emails" },
                        { id: "subscribers", label: "Subscribers" },
                    ]}
                />
            </div>

            {tab === "automatic" && (
                <>
                    <div className="mb-5"><Notice>These are sent by the system when something happens to an order. Use <strong>Switch on</strong> or <strong>Switch off</strong> to control each one. An email is only sent for orders paid or shipped while it is on.</Notice></div>
                    <Card flush>
                        {templates === null ? <Empty>Loading…</Empty> : system.length === 0 ? <Empty>No automatic emails yet.</Empty> : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[640px] border-collapse">
                                    <thead><tr><Th>Email</Th><Th>Subject</Th><Th>Status</Th><Th>Last edited</Th><Th /></tr></thead>
                                    <tbody>{system.map((t) => (
                                        <tr key={t.key} className="border-t border-[var(--a-border-soft)]">
                                            <Td className="font-medium">{t.name}</Td>
                                            <Td className="text-black/60">{t.subject}</Td>
                                            <Td>
                                                <span className="inline-flex items-center gap-3">
                                                    {onOff(t.enabled)}
                                                    {t.key !== "GIFT_CARD_DELIVERY" && <button className={linkBtn} disabled={busy === t.key} onClick={() => void setEnabled(t.key, !t.enabled)}>{busy === t.key ? "…" : t.enabled ? "Switch off" : "Switch on"}</button>}
                                                </span>
                                            </Td>
                                            <Td className="text-black/55">{t.updatedAt ? fmtDateTime(t.updatedAt) : "—"}</Td>
                                            <Td right><Link to={`${ADMIN}/emails/edit/${encodeURIComponent(t.key)}`} className={btn + " no-underline"}>Edit</Link></Td>
                                        </tr>))}</tbody>
                                </table>
                            </div>
                        )}
                    </Card>
                </>
            )}

            {tab === "custom" && (
                <>
                    <div className="mb-5"><Notice>Custom emails are ones you write and send when you choose: a new collection, a thank-you, a message to one customer. Every one carries an unsubscribe link, and anyone who has unsubscribed is left out automatically.</Notice></div>
                    <Card flush>
                        {templates === null ? <Empty>Loading…</Empty> : custom.length === 0 ? (
                            <Empty>No custom emails yet. <Link to={`${ADMIN}/emails/new`} className={linkBtn}>Write your first one</Link>.</Empty>
                        ) : (
                            <>
<div className="overflow-x-auto">
                                <table className="w-full min-w-[720px] border-collapse">
                                    <thead><tr><Th>Name</Th><Th>Subject</Th><Th>Status</Th><Th>Last edited</Th><Th /></tr></thead>
                                    <tbody>{customPages.rows.map((t) => (
                                        <tr key={t.key} className="border-t border-[var(--a-border-soft)]">
                                            <Td className="font-medium">{t.name}</Td>
                                            <Td className="text-black/60">{t.subject}</Td>
                                            <Td>{t.enabled ? <StatePill label="Ready" color="var(--a-st-done)" /> : <StatePill label="Draft" color="var(--a-st-ref)" />}</Td>
                                            <Td className="text-black/55">{t.updatedAt ? fmtDateTime(t.updatedAt) : "—"}</Td>
                                            <Td right>
                                                {confirmDelete === t.key ? (
                                                    <span className="inline-flex items-center gap-3">
                                                        <span className="text-[12.5px]">Delete “{t.name}”?</span>
                                                        <button className={btnSolid} disabled={busy === t.key} onClick={() => void remove(t.key)}>{busy === t.key ? "Deleting…" : "Yes, delete"}</button>
                                                        <button className={linkBtn} onClick={() => setConfirmDelete(null)}>Cancel</button>
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-4">
                                                        <Link to={`${ADMIN}/emails/edit/${encodeURIComponent(t.key)}`} className={btn + " no-underline"}>Edit</Link>
                                                        <button className={linkBtn} disabled={busy === t.key} onClick={() => void duplicate(t.key)}>Duplicate</button>
                                                        <button className={linkBtn} onClick={() => setConfirmDelete(t.key)}>Delete</button>
                                                    </span>
                                                )}
                                            </Td>
                                        </tr>))}</tbody>
                                </table>
                            </div>
<Pagination p={customPages} always />
</>
                        )}
                    </Card>
                </>
            )}

            {tab === "subscribers" && <Subscribers />}

            {tab === "sent" && (
                <Card flush>
                    {log === null ? <Empty>Loading…</Empty> : log.length === 0 ? <Empty>Nothing has been sent yet.</Empty> : (
                        <>
<div className="overflow-x-auto">
                            <table className="w-full min-w-[760px] border-collapse">
                                <thead><tr><Th>When</Th><Th>Email</Th><Th>To</Th><Th>Status</Th><Th>Note</Th><Th /></tr></thead>
                                <tbody>{sentPages.rows.map((r) => (
                                    <tr key={r.id} className="border-t border-[var(--a-border-soft)]">
                                        <Td className="whitespace-nowrap text-black/55">{fmtDateTime(r.sentAt ?? r.createdAt)}</Td>
                                        <Td>{nameOf(r.templateKey)}</Td>
                                        <Td>{r.recipientEmail}</Td>
                                        <Td><StatePill label={STATUS[r.status]?.label ?? r.status} color={STATUS[r.status]?.color ?? "var(--a-st-ref)"} /></Td>
                                        <Td className="text-[12.5px] text-black/55">{r.error ?? ""}</Td>
                                        <Td right>{r.status === "FAILED" && (r.batchId || templates?.find((t) => t.key === r.templateKey)?.system)
                                            ? <button className={linkBtn} disabled={busy === r.id} onClick={() => void resend(r.id)}>{busy === r.id ? "Sending…" : "Send again"}</button> : null}</Td>
                                    </tr>))}</tbody>
                            </table>
                        </div>
<Pagination p={sentPages} always />
</>
                    )}
                </Card>
            )}

            
        </>
    );
}
