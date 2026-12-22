// global imports
import { useCallback, useEffect, useRef, useState } from "react";

// local imports
import { UnauthorizedError, fetchEmailAudiences, fetchEmailBroadcast, sendEmailTemplateTest, startEmailBroadcast } from "../../api";
import { useAdminData } from "../../data";
import { Card, FilterField, Notice, btn, btnSolid, inputCls } from "../../ui";
import type { AudienceType, Broadcast, EmailAudience, EmailTemplate } from "../../types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const parseEmails = (raw: string) => [...new Set(raw.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];

/** "Send a test to me": a copy filled in with sample details, to one address. Works on what is saved. */
export function TestSend({ template, adminEmail, canSend, why }: { template: EmailTemplate; adminEmail: string; canSend: boolean; why: string }) {
    const { token, unauthorized } = useAdminData();
    const [to, setTo] = useState(adminEmail);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
    const valid = EMAIL_PATTERN.test(to.trim());

    async function send() {
        setBusy(true);
        setNotice(null);
        try {
            await sendEmailTemplateTest(token, template.key, to.trim());
            setNotice({ ok: true, text: `A test was sent to ${to.trim()}. It can take a minute to arrive, and it may land in spam the first time.` });
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setNotice({ ok: false, text: (err as Error).message });
        } finally {
            setBusy(false);
        }
    }

    return (
        <Card title="Send a test">
            <div className="space-y-3">
                <FilterField label="Send the test to">
                    <input type="email" value={to} onChange={(e) => setTo(e.target.value)} className={inputCls} aria-invalid={!valid && to !== ""} />
                </FilterField>
                <button className={btn} disabled={!canSend || !valid || busy} onClick={() => void send()}>{busy ? "Sending…" : "Send test to me"}</button>
                {!canSend && <p className="m-0 text-[12.5px] text-black/55">{why}</p>}
                {notice && <Notice tone={notice.ok ? "info" : "error"}>{notice.text}</Notice>}
            </div>
        </Card>
    );
}

/**
 * Send a custom email to a group. The number she confirms must match the number who would receive it, so a send can
 * never go to more people than she was shown. Sending runs on the server; this follows its progress.
 */
export function BroadcastPanel({ template, ready, why }: { template: EmailTemplate; ready: boolean; why: string }) {
    const { token, unauthorized } = useAdminData();
    const [audiences, setAudiences] = useState<EmailAudience[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [audience, setAudience] = useState<AudienceType>("ALL_CUSTOMERS");
    const [picked, setPicked] = useState("");
    const [confirmed, setConfirmed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [progress, setProgress] = useState<Broadcast | null>(null);
    const timer = useRef<number | undefined>(undefined);

    const load = useCallback(async () => {
        setLoadError(null);
        try {
            setAudiences(await fetchEmailAudiences(token));
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setLoadError((err as Error).message);
        }
    }, [token, unauthorized]);
    useEffect(() => { void load(); return () => window.clearTimeout(timer.current); }, [load]);

    const emails = parseEmails(picked);
    const bad = emails.filter((e) => !EMAIL_PATTERN.test(e));
    const group = audiences?.find((a) => a.type === audience);
    const count = audience === "SELECTED" ? emails.length : group?.sendable ?? 0;
    const sending = progress?.state === "SENDING";
    const canSend = ready && confirmed && count > 0 && bad.length === 0 && !busy && !sending;

    function follow(batchId: string) {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(async () => {
            try {
                const next = await fetchEmailBroadcast(token, batchId);
                setProgress(next);
                if (next.state === "SENDING") follow(batchId);
                else void load();
            } catch (err) {
                if (err instanceof UnauthorizedError) return unauthorized();
                follow(batchId); // a missed poll just waits for the next one
            }
        }, 2000);
    }

    async function send() {
        setBusy(true);
        setError(null);
        try {
            const started = await startEmailBroadcast(token, template.key, { audience, emails: audience === "SELECTED" ? emails : undefined, confirmCount: count });
            setProgress(started);
            setConfirmed(false);
            follow(started.batchId);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
            void load(); // the numbers may have moved since she looked
        } finally {
            setBusy(false);
        }
    }

    return (
        <Card title="Send to customers">
            <div className="space-y-4">
                {loadError && <Notice tone="error">Couldn’t load who this can go to: {loadError} <button className="a-link" onClick={() => void load()}>Try again</button></Notice>}
                <div role="radiogroup" aria-label="Who to send to" className="space-y-2">
                    {audiences?.map((a) => (
                        <label key={a.type} className="flex items-start gap-2 text-[13px]">
                            <input type="radio" name="audience" checked={audience === a.type} onChange={() => { setAudience(a.type); setConfirmed(false); }} className="mt-1" />
                            <span><strong>{a.label}</strong><br /><span className="text-black/55">{a.sendable} will receive it{a.suppressed > 0 && `, ${a.suppressed} unsubscribed and left out`}</span></span>
                        </label>
                    ))}
                    <label className="flex items-start gap-2 text-[13px]">
                        <input type="radio" name="audience" checked={audience === "SELECTED"} onChange={() => { setAudience("SELECTED"); setConfirmed(false); }} className="mt-1" />
                        <span><strong>Specific people</strong><br /><span className="text-black/55">Paste email addresses, separated by commas, spaces or new lines.</span></span>
                    </label>
                </div>
                {audience === "SELECTED" && (
                    <div>
                        <textarea rows={4} value={picked} onChange={(e) => { setPicked(e.target.value); setConfirmed(false); }} aria-label="Email addresses" className={inputCls} placeholder="ama@example.com, kofi@example.com" />
                        {bad.length > 0 && <p className="m-0 mt-1 text-[12px] text-red-700">Not a valid address: {bad.slice(0, 3).join(", ")}{bad.length > 3 && ` and ${bad.length - 3} more`}</p>}
                    </div>
                )}

                <label className="flex items-start gap-2 text-[13px]">
                    <input type="checkbox" checked={confirmed} disabled={count === 0} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" />
                    <span>I want to send “{template.name}” to <strong>{count} {count === 1 ? "person" : "people"}</strong>. Anyone who has unsubscribed is left out automatically.</span>
                </label>
                <button className={btnSolid} disabled={!canSend} onClick={() => void send()}>{busy ? "Starting…" : "Send"}</button>
                {!ready && <p className="m-0 text-[12.5px] text-black/55">{why}</p>}
                {error && <Notice tone="error">{error}</Notice>}

                {progress && (
                    <div role="status" aria-live="polite" className="border border-[var(--a-border)] bg-[var(--a-subtle)] p-3 text-[13px]">
                        <strong>{progress.state === "SENDING" ? "Sending…" : "Finished"}</strong>
                        <div className="mt-1 text-black/70">
                            {progress.sent} sent · {progress.queued} waiting · {progress.failed} failed · {progress.skipped} skipped (unsubscribed)
                        </div>
                        {progress.state === "DONE" && progress.failed > 0 && <p className="m-0 mt-2 text-red-700">Some did not go out. See the Sent emails tab for the reason on each.</p>}
                    </div>
                )}
            </div>
        </Card>
    );
}
