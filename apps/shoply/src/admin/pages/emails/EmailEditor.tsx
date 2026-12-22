// global imports
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

// local imports
import { HttpError, UnauthorizedError, createEmailTemplate, fetchEmailTemplate, fetchEmailVariables, loadSession, previewEmailTemplate, updateEmailTemplate } from "../../api";
import { useAdminData } from "../../data";
import { ADMIN } from "../../model";
import { UNSAVED_PROMPT, confirmLeave, useUnsavedChanges } from "../../unsavedChanges";
import { Card, FilterField, Notice, PageHead, btn, btnSolid, inputCls } from "../../ui";
import type { EmailBlock, EmailKind, EmailTemplate, EmailTemplatePreview, EmailVariableInfo } from "../../types";
import { BlockList, VariableMenu, newBlock } from "./BlockEditor";
import { BroadcastPanel, TestSend } from "./SendPanel";

const BACK = `${ADMIN}/emails`;

/** The server offers the gift card variables to every automatic email, but they only fill in on these. */
const GIFT_KEYS = new Set(["GIFT_CARD_DELIVERY", "GIFT_CARD_RECEIPT", "GIFT_CARD_SENT"]);
const GIFT_VARIABLE = /\{\{(recipientName|recipientEmail|senderName|giftMessage|giftAmount|giftDeliveryDate)\}\}/;

interface Draft {
    name: string;
    subject: string;
    blocks: EmailBlock[];
    enabled: boolean;
}

const BLANK: Draft = {
    name: "",
    subject: "",
    blocks: [{ ...newBlock("HEADING"), text: "News from {{shopName}}" }, { ...newBlock("TEXT"), text: "Hi {{firstName}},\n\nWrite your message here." }],
    enabled: true,
};

const snapshot = (d: Draft) => JSON.stringify([d.name.trim(), d.subject, d.blocks, d.enabled]);

/** The editor for one email, new or existing: content on the left, the email as it will arrive on the right. */
export function EmailEditor() {
    const { key } = useParams();
    const isNew = !key;
    const navigate = useNavigate();
    const { token, unauthorized } = useAdminData();
    const adminEmail = loadSession()?.email ?? "";

    const [saved, setSaved] = useState<EmailTemplate | null>(null);
    const [draft, setDraft] = useState<Draft>(BLANK);
    const [baseline, setBaseline] = useState(() => snapshot(BLANK));
    const [variables, setVariables] = useState<EmailVariableInfo[]>([]);
    const [loading, setLoading] = useState(!isNew);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [problems, setProblems] = useState<string[]>([]);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [justSaved, setJustSaved] = useState(false);

    const kind: EmailKind = saved?.kind ?? "PROMOTIONAL";
    const dirty = useMemo(() => snapshot(draft) !== baseline, [draft, baseline]);
    const setUnsaved = useUnsavedChanges((s) => s.set);

    // ---- load
    useEffect(() => {
        let live = true;
        fetchEmailVariables(token).then((v) => live && setVariables(v.filter((x) => GIFT_KEYS.has(key ?? "") || !GIFT_VARIABLE.test(x.insert)))).catch(() => undefined);
        if (isNew) {
            setSaved(null); setDraft(BLANK); setBaseline(snapshot(BLANK)); setLoading(false);
            return () => { live = false; };
        }
        setLoading(true);
        setLoadError(null);
        fetchEmailTemplate(token, key)
            .then((t) => {
                if (!live) return;
                const d: Draft = { name: t.name, subject: t.subject, blocks: t.blocks, enabled: t.enabled };
                setSaved(t); setDraft(d); setBaseline(snapshot(d));
            })
            .catch((err) => {
                if (err instanceof UnauthorizedError) return unauthorized();
                if (live) setLoadError((err as Error).message);
            })
            .finally(() => live && setLoading(false));
        return () => { live = false; };
    }, [key, isNew, token, unauthorized]);

    // ---- unsaved changes: ask before the tab closes or the sidebar is used
    useEffect(() => {
        setUnsaved(dirty);
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = UNSAVED_PROMPT; };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty, setUnsaved]);
    useEffect(() => () => setUnsaved(false), [setUnsaved]);

    // ---- preview: refreshed shortly after she stops typing
    const [preview, setPreview] = useState<EmailTemplatePreview | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [mobile, setMobile] = useState(false);
    const generation = useRef(0);
    useEffect(() => {
        const mine = ++generation.current;
        const timer = window.setTimeout(() => {
            previewEmailTemplate(token, { kind, subject: draft.subject, blocks: draft.blocks })
                .then((p) => { if (mine === generation.current) { setPreview(p); setPreviewError(null); } })
                .catch((err) => {
                    if (err instanceof UnauthorizedError) return unauthorized();
                    if (mine === generation.current) setPreviewError((err as Error).message);
                });
        }, 600);
        return () => window.clearTimeout(timer);
    }, [draft.subject, draft.blocks, kind, token, unauthorized]);

    // ---- save
    const save = useCallback(async () => {
        if (saving) return;
        setSaving(true);
        setSaveError(null);
        setProblems([]);
        setJustSaved(false);
        try {
            const payload = { name: draft.name.trim() || undefined, subject: draft.subject, blocks: draft.blocks, enabled: draft.enabled };
            const result = isNew ? await createEmailTemplate(token, payload) : await updateEmailTemplate(token, key!, payload);
            const d: Draft = { name: result.name, subject: result.subject, blocks: result.blocks, enabled: result.enabled };
            setSaved(result); setDraft(d); setBaseline(snapshot(d)); setJustSaved(true);
            if (isNew) {
                setUnsaved(false);
                navigate(`${BACK}/edit/${encodeURIComponent(result.key)}`, { replace: true });
            }
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            if (err instanceof HttpError && Array.isArray(err.details)) setProblems(err.details.map(String));
            else setSaveError((err as Error).message);
        } finally {
            setSaving(false);
        }
    }, [saving, draft, isNew, token, key, navigate, unauthorized, setUnsaved]);

    const patch = (next: Partial<Draft>) => { setDraft((d) => ({ ...d, ...next })); setJustSaved(false); };
    const subjectRef = useRef<HTMLInputElement>(null);
    const insertInSubject = (insert: string) => {
        const el = subjectRef.current;
        const at = el?.selectionStart ?? draft.subject.length;
        const end = el?.selectionEnd ?? at;
        patch({ subject: draft.subject.slice(0, at) + insert + draft.subject.slice(end) });
        window.requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + insert.length, at + insert.length); });
    };

    if (loading) return <Card><p className="m-0 py-10 text-center text-black/50">Loading…</p></Card>;
    if (loadError) {
        return (
            <>
                <Link to={BACK} className="a-link mb-4 inline-block">‹ All emails</Link>
                <Notice tone="error">Couldn’t load this email: {loadError}</Notice>
            </>
        );
    }

    const title = isNew ? "New email" : saved?.name ?? "Email";
    const readyToSend = !isNew && !dirty && !!saved;

    return (
        <>
            <Link to={BACK} onClick={(e) => { if (!confirmLeave()) e.preventDefault(); }} className="a-link mb-4 inline-block">‹ All emails</Link>
            <PageHead title={title} subtitle={saved?.system ? "Sent automatically when something happens to an order" : "A custom email you send when you choose"}>
                <span className="inline-flex items-center gap-3">
                    {dirty && <span className="text-[12.5px] text-amber-700" role="status">Unsaved changes</span>}
                    {justSaved && !dirty && <span className="text-[12.5px] text-[var(--a-st-done)]" role="status">Saved</span>}
                    <button className={btnSolid} disabled={saving || (!dirty && !isNew)} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</button>
                </span>
            </PageHead>

            {saved?.system && (
                <div className="mb-5"><Notice tone={draft.enabled ? "info" : "warn"}>
                    {draft.enabled ? "This email is ON: customers receive it automatically." : "This email is OFF: customers are not sent it yet. Read it through, send yourself a test, then switch it on."}
                </Notice></div>
            )}
            {key === "GIFT_CARD_DELIVERY" && (
                <div className="mb-5"><Notice>This email carries the card, so it is always on. The picture, amount, code and expiry are added before the first button when it is sent.</Notice></div>
            )}
            {saveError && <div className="mb-5"><Notice tone="error">{saveError}</Notice></div>}
            {problems.length > 0 && (
                <div className="mb-5"><Notice tone="error">
                    <strong>This email can’t be saved yet:</strong>
                    {problems.map((p) => <span key={p} className="mt-1 block">• {p}</span>)}
                </Notice></div>
            )}

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="space-y-6">
                    <Card title="Email">
                        <div className="space-y-4">
                            {!saved?.system && (
                                <FilterField label="Name (only you see this)">
                                    <input value={draft.name} maxLength={150} onChange={(e) => patch({ name: e.target.value })} placeholder="e.g. Art In Threads launch" className={inputCls} />
                                </FilterField>
                            )}
                            <div>
                                <div className="mb-1 flex items-center justify-between gap-3">
                                    <span className="text-[11px] text-black/50">Subject line</span>
                                    <VariableMenu variables={variables} kind={kind} onPick={insertInSubject} />
                                </div>
                                <input ref={subjectRef} value={draft.subject} maxLength={150} aria-label="Subject line" onChange={(e) => patch({ subject: e.target.value })} className={inputCls} />
                            </div>
                            <label className="flex items-center gap-2 text-[13px]">
                                <input type="checkbox" checked={draft.enabled} disabled={key === "GIFT_CARD_DELIVERY"} onChange={(e) => patch({ enabled: e.target.checked })} />
                                {saved?.system ? "Send this email automatically" : "Ready to send (switch off to keep it as a draft)"}
                            </label>
                        </div>
                    </Card>

                    <div>
                        <h2 className="mb-3 mt-0 text-[14px] font-semibold">Content</h2>
                        <BlockList blocks={draft.blocks} onChange={(blocks) => patch({ blocks })} variables={variables} kind={kind} />
                    </div>

                    {saved && <TestSend template={saved} adminEmail={adminEmail} canSend={readyToSend} why="Save your changes first: the test is the saved email." />}
                    {saved && !saved.system && (
                        <BroadcastPanel template={saved} ready={readyToSend && saved.enabled} why={dirty ? "Save your changes first: the saved email is what gets sent." : !saved.enabled ? "Switch this email on and save it to send it." : ""} />
                    )}
                </div>

                <div className="xl:sticky xl:top-4 xl:self-start">
                    <Card title="How it will look" action={
                        <span role="group" aria-label="Preview size" className="inline-flex gap-1">
                            <button className={mobile ? btn : btnSolid} onClick={() => setMobile(false)} aria-pressed={!mobile}>Desktop</button>
                            <button className={mobile ? btnSolid : btn} onClick={() => setMobile(true)} aria-pressed={mobile}>Mobile</button>
                        </span>
                    }>
                        {previewError && <Notice tone="error">Couldn’t build the preview: {previewError}</Notice>}
                        {preview && preview.problems.length > 0 && (
                            <Notice tone="warn">
                                <strong>Fix these to see the preview:</strong>
                                {preview.problems.map((p) => <span key={p} className="mt-1 block">• {p}</span>)}
                            </Notice>
                        )}
                        {preview?.html && (
                            <>
                                <p className="m-0 mb-2 text-[12.5px] text-black/60">Subject: <strong>{preview.subject}</strong></p>
                                <div className="overflow-x-auto bg-[var(--a-subtle)] p-3">
                                    <iframe title="Email preview" sandbox="" srcDoc={preview.html} style={{ width: mobile ? 375 : 600, maxWidth: "100%", height: 680, border: 0, background: "#fff", display: "block", margin: "0 auto" }} />
                                </div>
                                {preview.warnings.length > 0 && (
                                    <div className="mt-3"><Notice tone="warn">{preview.warnings.map((w) => <span key={w} className="block">• {w}</span>)}</Notice></div>
                                )}
                                <p className="m-0 mt-2 text-[11.5px] text-black/45">Shown with sample details. Real names, order numbers and products are filled in when it is sent.</p>
                            </>
                        )}
                        {!preview && !previewError && <p className="m-0 py-8 text-center text-black/45">Building the preview…</p>}
                    </Card>
                    {saved && <div className="mt-4 text-[12px] text-black/45">Last edited {saved.lastEditedBy ? `by ${saved.lastEditedBy}` : ""}</div>}
                </div>
            </div>
        </>
    );
}
