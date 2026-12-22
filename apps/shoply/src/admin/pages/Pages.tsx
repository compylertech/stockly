// global imports
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

// local imports
import { STRUCTURED } from "@shoply/lib/page-defaults";
import type { FieldDef, StructuredDef } from "@shoply/lib/page-defaults";
import { PREVIEW_READY, PREVIEW_TYPE } from "@shoply/lib/preview";
import { RATES_MARKER, blocksToText, linkProblem } from "@shoply/lib/page-text";
import type { PolicyBlock } from "@shoply/lib/page-text";
import type { SavedPage } from "@shoply/lib/storefront-types";
import { fetchSavedPages, revertSavedPage, saveSavedPage, UnauthorizedError } from "../api";
import type { SavePageBody } from "../api";
import { useAdminData } from "../data";
import { storefrontUrl } from "../brand";
import { Card, Empty, Notice, PageHead, Td, Th, btn, btnDanger, btnSolid, fmtDateTime, inputCls } from "../ui";
import { UNSAVED_PROMPT, useUnsavedChanges } from "../unsavedChanges";
import { ImageField } from "./ImageField";

/** No text of any other shop is built in: a page opens empty, ready to write. */
type Section = { title: string; blocks: PolicyBlock[] };
const NO_SECTIONS: Section[] = [];
const NO_LINES: string[] = [];
const [TERMS, PRIVACY, SHIPPING, RETURNS] = [NO_SECTIONS, NO_SECTIONS, NO_SECTIONS, NO_SECTIONS];
const [TERMS_FOOTER, PRIVACY_FOOTER, SHIP_FOOTER, RETURNS_FOOTER, TERMS_DATES, PRIVACY_DATES, SHIP_DATES, RETURNS_DATES] = [NO_LINES, NO_LINES, NO_LINES, NO_LINES, NO_LINES, NO_LINES, NO_LINES, NO_LINES];
const FAQ: { title: string; items: { q: string; a: string }[] }[] = [];
/** Previewing a page needs the shop's own website to listen for the draft, which it cannot do for a page in another site. */
const CAN_PREVIEW = false;

interface PageInfo { slug: string; title: string; kind: Kind; blurb: string }
type Kind = "SECTIONS" | "FAQ" | "STRUCTURED";
const PAGES: PageInfo[] = [
    { slug: "faq", title: "FAQs", kind: "FAQ", blurb: "Questions and answers, in groups" },
    { slug: "terms-of-service", title: "Terms of Service", kind: "SECTIONS", blurb: "Numbered sections of text" },
    { slug: "privacy-policy", title: "Privacy Policy", kind: "SECTIONS", blurb: "Numbered sections of text" },
    { slug: "returns-and-exchanges", title: "Returns & Exchanges", kind: "SECTIONS", blurb: "Numbered sections of text" },
    { slug: "shipping-and-delivery", title: "Shipping & Delivery", kind: "SECTIONS", blurb: "Numbered sections of text, with your live shipping fees" },
    ...STRUCTURED.map((d): PageInfo => ({ slug: d.slug, title: d.title, kind: "STRUCTURED", blurb: d.blurb })),
];
const defOf = (slug: string): StructuredDef => STRUCTURED.find((d) => d.slug === slug)!;

// ---------------------------------------------------------------- the draft being edited

interface SectionRow { key: number; title: string; body: string }
interface ItemRow { key: number; question: string; answer: string }
interface GroupRow { key: number; title: string; items: ItemRow[] }
interface Draft { sections: SectionRow[]; groups: GroupRow[]; footer: string; dates: string; fields: Record<string, string>; lists: Record<string, SectionRow[]> }

let keys = 1;
const k = () => keys++;

/** The text built into the site, as a draft, so an unedited page opens ready to change instead of empty. */
function structuredDraft(def: StructuredDef, fields: Record<string, string> | undefined, lists: Record<string, { title: string; body: string }[]> | undefined): Draft {
    // Anything the saved page does not have yet starts from the built-in text, so the editor never opens with a gap.
    return {
        sections: [], groups: [], footer: "", dates: "",
        fields: { ...def.fields, ...(fields ?? {}) },
        lists: Object.fromEntries(Object.entries(def.lists).map(([key, items]) => [key, (lists && key in lists ? lists[key] : items).map((i) => ({ key: k(), title: i.title, body: i.body }))])),
    };
}

function builtIn(slug: string): Draft {
    if (STRUCTURED.some((d) => d.slug === slug)) return structuredDraft(defOf(slug), undefined, undefined);
    if (slug === "faq") return { sections: [], footer: "", dates: "", fields: {}, lists: {}, groups: FAQ.map((g) => ({ key: k(), title: g.title, items: g.items.map((i) => ({ key: k(), question: i.q, answer: i.a })) })) };
    const [sections, footer, dates] = slug === "terms-of-service" ? [TERMS, TERMS_FOOTER, TERMS_DATES] : slug === "privacy-policy" ? [PRIVACY, PRIVACY_FOOTER, PRIVACY_DATES] : slug === "shipping-and-delivery" ? [SHIPPING, SHIP_FOOTER, SHIP_DATES] : [RETURNS, RETURNS_FOOTER, RETURNS_DATES];
    return { groups: [], fields: {}, lists: {}, footer: footer.join("\n"), dates: dates.join("\n"), sections: sections.map((s) => ({ key: k(), title: s.title, body: blocksToText(s.blocks) })) };
}
function fromSaved(p: SavedPage): Draft {
    if (p.kind === "STRUCTURED") return structuredDraft(defOf(p.slug), p.fields, p.lists);
    return {
        fields: {}, lists: {},
        sections: p.sections.map((s) => ({ key: k(), title: s.title, body: s.body })),
        groups: p.groups.map((g) => ({ key: k(), title: g.title, items: g.items.map((i) => ({ key: k(), question: i.question, answer: i.answer })) })),
        footer: p.footer.join("\n"), dates: p.dates.join("\n"),
    };
}
const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
function toBody(kind: Kind, d: Draft): SavePageBody {
    if (kind === "STRUCTURED") return { fields: Object.fromEntries(Object.entries(d.fields).map(([key, v]) => [key, v.trim()])), lists: Object.fromEntries(Object.entries(d.lists).map(([key, items]) => [key, items.map((i) => ({ title: i.title.trim(), body: i.body.trim() }))])) };
    return kind === "FAQ"
        ? { groups: d.groups.map((g) => ({ title: g.title.trim(), items: g.items.map((i) => ({ question: i.question.trim(), answer: i.answer.trim() })) })) }
        : { sections: d.sections.map((s) => ({ title: s.title.trim(), body: s.body.trim() })), footer: lines(d.footer), dates: lines(d.dates) };
}
const snapshot = (d: Draft) => JSON.stringify({ ...d, lists: Object.fromEntries(Object.entries(d.lists).map(([key, items]) => [key, items.map((i) => ({ ...i, key: 0 }))])), sections: d.sections.map((s) => ({ ...s, key: 0 })), groups: d.groups.map((g) => ({ ...g, key: 0, items: g.items.map((i) => ({ ...i, key: 0 })) })) });

/** The first thing wrong with the draft, or null. */
function problem(kind: Kind, d: Draft, slug: string): string | null {
    if (kind === "STRUCTURED") {
        const def = defOf(slug);
        for (const f of def.groups.flatMap((g) => g.fields)) {
            const v = (d.fields[f.key] ?? "").trim();
            if (f.type === "image" && v && !((v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//i.test(v))) return `${f.label}: a picture address starts with / (a picture on your site) or https://.`;
            if (f.key === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "The email address doesn't look right.";
            const bad = f.type === "image" ? null : linkProblem(v);
            if (bad) return `${f.label}: ${bad}`;
        }
        for (const l of def.groups.flatMap((g) => (g.list ? [g.list] : []))) {
            for (const [n, i] of (d.lists[l.key] ?? []).entries()) {
                if (!i.title.trim() && !i.body.trim()) return `${l.itemName} ${n + 1} is empty. Fill it in or remove it.`;
                const bad = linkProblem(i.body);
                if (bad) return `${l.itemName} ${n + 1}: ${bad}`;
            }
        }
        return null;
    }
    if (kind === "SECTIONS") {
        if (!d.sections.length) return "Add at least one section.";
        for (const [n, s] of d.sections.entries()) {
            if (!s.title.trim()) return `Section ${n + 1} needs a title.`;
            if (!s.body.trim()) return `Section ${n + 1} (“${s.title.trim()}”) needs some text.`;
            const bad = linkProblem(s.body);
            if (bad) return `Section ${n + 1} (“${s.title.trim()}”): ${bad}`;
        }
        return null;
    }
    if (!d.groups.length) return "Add at least one group of questions.";
    for (const g of d.groups) {
        if (!g.title.trim()) return "Every group needs a title.";
        if (!g.items.length) return `The group “${g.title.trim()}” needs at least one question.`;
        for (const i of g.items) {
            if (!i.question.trim()) return `A question in “${g.title.trim()}” has no question written.`;
            if (!i.answer.trim()) return `“${i.question.trim()}” needs an answer.`;
            const bad = linkProblem(i.answer);
            if (bad) return `“${i.question.trim()}”: ${bad}`;
        }
    }
    return null;
}

const Labelled = ({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) => (
    <label className={`block ${className}`}>
        <span className="mb-1 block text-[11px] text-black/50">{label}</span>{children}
        {hint && <span className="mt-1 block text-[11px] text-black/40">{hint}</span>}
    </label>
);
function swap<T>(list: T[], i: number, by: -1 | 1): T[] { const t = i + by; if (t < 0 || t >= list.length) return list; const c = [...list]; [c[i], c[t]] = [c[t], c[i]]; return c; }
const Arrows = ({ i, count, onMove }: { i: number; count: number; onMove: (by: -1 | 1) => void }) => (
    <>
        <button className={btn} aria-label="Move up" disabled={i === 0} onClick={() => onMove(-1)}>↑</button>
        <button className={btn} aria-label="Move down" disabled={i === count - 1} onClick={() => onMove(1)}>↓</button>
    </>
);

// ---------------------------------------------------------------- previewing a draft

/** The draft in the shape the storefront reads a saved page, so the preview is built by the same code as the real page. */
function toSavedPage(info: PageInfo, d: Draft): SavedPage {
    const body = toBody(info.kind, d);
    return { slug: info.slug, kind: info.kind, sections: body.sections ?? [], groups: body.groups ?? [], footer: body.footer ?? [], dates: body.dates ?? [], fields: body.fields, lists: body.lists };
}

/**
 * The real storefront page in a frame, showing the draft as typed (nothing is saved). The page asks for the draft when it
 * has loaded, and is sent it again whenever it changes. Only this site's own pages are talked to.
 */
function PagePreview({ info, page, phone }: { info: PageInfo; page: SavedPage; phone: boolean }) {
    const frame = useRef<HTMLIFrameElement>(null);
    const send = useCallback(() => { frame.current?.contentWindow?.postMessage({ type: PREVIEW_TYPE, slug: info.slug, page }, window.location.origin); }, [info.slug, page]);
    useEffect(() => { const t = window.setTimeout(send, 120); return () => window.clearTimeout(t); }, [send]);
    useEffect(() => {
        const onMessage = (e: MessageEvent) => { if (e.origin === window.location.origin && e.data?.type === PREVIEW_READY && e.data.slug === info.slug) send(); };
        window.addEventListener("message", onMessage);
        return () => window.removeEventListener("message", onMessage);
    }, [send, info.slug]);
    return (
        <div className="flex justify-center bg-black/10 p-4">
            <iframe ref={frame} onLoad={send} src={`/pages/${info.slug}?preview=1`} title={`Preview of ${info.title}`} className="border border-[var(--a-border)] bg-white" style={{ width: phone ? 390 : "100%", maxWidth: "100%", height: "78vh" }} />
        </div>
    );
}

/** Desktop and phone icons that set the width the preview is shown at. */
function SizeSwitch({ phone, onChange }: { phone: boolean; onChange: (phone: boolean) => void }) {
    const icon = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
    return (
        <div role="group" aria-label="Preview size" className="flex border border-[var(--a-border)] bg-white">
            <button className={`a-seg grid place-items-center !px-3 ${!phone ? "is-active" : ""}`} aria-pressed={!phone} aria-label="Desktop" title="Desktop" onClick={() => onChange(false)}>
                <svg {...icon}><rect x="3" y="4" width="18" height="12" /><path d="M8 20h8M12 16v4" /></svg>
            </button>
            <button className={`a-seg grid place-items-center !px-3 ${phone ? "is-active" : ""}`} aria-pressed={phone} aria-label="Phone" title="Phone" onClick={() => onChange(true)}>
                <svg {...icon}><rect x="7" y="2.5" width="10" height="19" /><path d="M11 18.5h2" /></svg>
            </button>
        </div>
    );
}

// ---------------------------------------------------------------- one page's editor

/** One field of a fixed-layout page: a picture, a line, a paragraph box, or several short lines. */
function FieldEditor({ def, value, onChange }: { def: FieldDef; value: string; onChange: (v: string) => void }) {
    if (def.type === "image") return <ImageField label={def.label} value={value} onChange={onChange} />;
    if (def.type === "line") return <Labelled label={def.label} hint={def.hint}><input className={inputCls} value={value} maxLength={500} onChange={(e) => onChange(e.target.value)} /></Labelled>;
    return <Labelled label={def.label} hint={def.hint}><textarea className={`${inputCls} ${def.type === "text" ? "leading-6" : ""}`} rows={def.type === "lines" ? 3 : Math.min(18, Math.max(6, value.split("\n").length + 3))} value={value} maxLength={5000} onChange={(e) => onChange(e.target.value)} /></Labelled>;
}


function Editor({ info, saved, onSaved, onReverted, onBack }: { info: PageInfo; saved: SavedPage | undefined; onSaved: (p: SavedPage) => void; onReverted: () => void; onBack: () => void }) {
    const { token, unauthorized } = useAdminData();
    const [draft, setDraft] = useState<Draft>(() => (saved ? fromSaved(saved) : builtIn(info.slug)));
    const [baseline, setBaseline] = useState(() => snapshot(draft));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState<string | null>(null);
    const setUnsaved = useUnsavedChanges((s) => s.set);
    // An unedited page opens on the site's own text; it only becomes the shop's version once saved.
    const usingBuiltIn = !saved;
    const [mode, setMode] = useState<"edit" | "preview">("edit");
    const [phone, setPhone] = useState(false);
    const previewPage = useMemo(() => toSavedPage(info, draft), [info, draft]);
    const dirty = snapshot(draft) !== baseline;
    const issue = useMemo(() => problem(info.kind, draft, info.slug), [info.kind, draft, info.slug]);

    useEffect(() => {
        setUnsaved(dirty);
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = UNSAVED_PROMPT; };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty, setUnsaved]);
    useEffect(() => () => setUnsaved(false), [setUnsaved]);

    const change = (fn: (d: Draft) => Draft) => { setDone(null); setDraft(fn); };

    async function save() {
        if (issue || busy) return;
        setBusy(true);
        setError(null);
        try {
            const p = await saveSavedPage(token, info.slug, toBody(info.kind, draft));
            onSaved(p);
            setBaseline(snapshot(draft));
            setDone("Saved. This is now what shoppers read on the page (within a minute).");
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError(err instanceof Error ? err.message : "The page wasn’t saved.");
        } finally { setBusy(false); }
    }
    async function revert() {
        if (!window.confirm(`Go back to the built-in text for “${info.title}”? Your saved version will be deleted.`)) return;
        setBusy(true);
        setError(null);
        try {
            await revertSavedPage(token, info.slug);
            const d = builtIn(info.slug);
            setDraft(d);
            setBaseline(snapshot(d));
            onReverted();
            setDone("Done. The page shows the built-in text again.");
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError(err instanceof Error ? err.message : "Couldn’t go back to the built-in text.");
        } finally { setBusy(false); }
    }
    function discard() { const d = saved ? fromSaved(saved) : builtIn(info.slug); setDraft(d); setBaseline(snapshot(d)); setDone(null); }

    return (
        <div>
            <PageHead title={info.title} subtitle={info.kind === "FAQ" ? "Questions and answers shoppers read on the FAQ page." : info.kind === "STRUCTURED" ? "The words and pictures of this page. The layout stays as designed." : "Sections shoppers read on this page. They are numbered automatically."}>
                {storefrontUrl(`/pages/${info.slug}`) && <a className={btn} href={storefrontUrl(`/pages/${info.slug}`)!} target="_blank" rel="noreferrer">View live page</a>}
                <button className={btn} onClick={discard} disabled={busy || !dirty}>Discard changes</button>
                <button className={btnSolid} onClick={() => void save()} disabled={!dirty || !!issue || busy}>{busy ? "Saving..." : "Save page"}</button>
            </PageHead>
            <div className="space-y-6 text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <button className="a-link" onClick={onBack}>← All pages</button>
                    <div className="flex items-center gap-3">
                        {mode === "preview" && <SizeSwitch phone={phone} onChange={setPhone} />}
                        {CAN_PREVIEW && <div role="group" aria-label="Edit or preview" className="flex border border-[var(--a-border)] bg-white">
                            <button className={`a-seg ${mode === "edit" ? "is-active" : ""}`} aria-pressed={mode === "edit"} onClick={() => setMode("edit")}>Edit</button>
                            <button className={`a-seg ${mode === "preview" ? "is-active" : ""}`} aria-pressed={mode === "preview"} onClick={() => setMode("preview")}>Preview</button>
                        </div>}
                    </div>
                </div>
                {done && <Notice>{done}</Notice>}
                {error && <Notice tone="error">{error}</Notice>}
                {issue && <Notice tone="warn">{issue}</Notice>}
                {mode === "preview" && <>
                    <Notice>This is the page as shoppers will see it, with what you have typed so far{dirty ? " (not saved yet)" : ""}. Go back to <b>Edit</b> to change it.</Notice>
                    <PagePreview info={info} page={previewPage} phone={phone} />
                </>}
                {mode === "edit" && <>
                {usingBuiltIn && !done && <Notice>You are looking at the text built into the website. Change what you like and press <b>Save page</b>: from then on the page shows your version. Nothing changes for shoppers until you save.</Notice>}
                <Notice>Write plainly. A blank line starts a new paragraph. Start lines with <b>-</b> for a bulleted list. Start a line with <b>##</b> for a small heading. Write <b>[words](/pages/faq)</b> to make a link to a page on the site (or an https:// address). Email addresses link automatically.</Notice>
                {info.slug === "shipping-and-delivery" && (
                    <Notice tone={draft.sections.some((x) => x.body.includes(RATES_MARKER)) ? "info" : "warn"}>
                        {draft.sections.some((x) => x.body.includes(RATES_MARKER))
                            ? <>The line <b>{RATES_MARKER}</b> shows your live shipping fees (Ghana, then International) from <b>Shipping</b> in the sidebar. Keep it on a line of its own where you want the tables, and change the prices there, not here.</>
                            : <>Your fee tables are missing: no section contains the line <b>{RATES_MARKER}</b>, so shoppers won’t see your shipping fees on this page. Put that line on its own where the tables should go.</>}
                    </Notice>
                )}

                {info.kind === "STRUCTURED" ? (
                    <>
                        {defOf(info.slug).groups.map((g) => (
                            <Card key={g.title} title={g.title}>
                                <div className="grid gap-4 p-5">
                                    {g.fields.map((f) => <FieldEditor key={f.key} def={f} value={draft.fields[f.key] ?? ""} onChange={(v) => change((d) => ({ ...d, fields: { ...d.fields, [f.key]: v } }))} />)}
                                    {g.list && (() => {
                                        const l = g.list;
                                        const items = draft.lists[l.key] ?? [];
                                        const setItems = (fn: (xs: SectionRow[]) => SectionRow[]) => change((d) => ({ ...d, lists: { ...d.lists, [l.key]: fn(d.lists[l.key] ?? []) } }));
                                        return (
                                            <div className="space-y-4 border-t border-[var(--a-border-soft)] pt-4">
                                                <span className="block text-[11px] uppercase tracking-wide text-black/45">{l.label}</span>
                                                {items.map((it, n) => (
                                                    <div key={it.key} className="border border-[var(--a-border)] p-4">
                                                        <div className="mb-3 flex items-center justify-between gap-3">
                                                            <span className="text-[11px] uppercase tracking-wide text-black/45">{l.itemName} {n + 1}</span>
                                                            <span className="flex gap-2">
                                                                <Arrows i={n} count={items.length} onMove={(by) => setItems((xs) => swap(xs, n, by))} />
                                                                <button className={btnDanger} onClick={() => setItems((xs) => xs.filter((x) => x.key !== it.key))}>Remove</button>
                                                            </span>
                                                        </div>
                                                        <div className="grid gap-3">
                                                            {l.titled && <Labelled label={l.titleLabel ?? "Title"}><input className={inputCls} value={it.title} maxLength={200} onChange={(e) => setItems((xs) => xs.map((x) => (x.key === it.key ? { ...x, title: e.target.value } : x)))} /></Labelled>}
                                                            <Labelled label={l.bodyLabel}><textarea className={inputCls} rows={3} value={it.body} maxLength={2000} onChange={(e) => setItems((xs) => xs.map((x) => (x.key === it.key ? { ...x, body: e.target.value } : x)))} /></Labelled>
                                                        </div>
                                                    </div>
                                                ))}
                                                <button className={btn} onClick={() => setItems((xs) => [...xs, { key: k(), title: "", body: "" }])}>{l.addLabel}</button>
                                            </div>
                                        );
                                    })()}
                                </div>
                            </Card>
                        ))}
                        <Notice>Emptying a heading, a paragraph or a picture leaves it out of the page.</Notice>
                    </>
                ) : info.kind === "SECTIONS" ? (
                    <>
                        {draft.sections.map((s, i) => (
                            <Card key={s.key} title={`${i + 1}. ${s.title.trim() || "New section"}`}
                                action={<span className="flex gap-2">
                                    <Arrows i={i} count={draft.sections.length} onMove={(by) => change((d) => ({ ...d, sections: swap(d.sections, i, by) }))} />
                                    <button className={btnDanger} onClick={() => change((d) => ({ ...d, sections: d.sections.filter((x) => x.key !== s.key) }))}>Remove</button>
                                </span>}>
                                <div className="grid gap-4 p-5">
                                    <Labelled label="Section title"><input className={inputCls} value={s.title} maxLength={150} onChange={(e) => change((d) => ({ ...d, sections: d.sections.map((x) => (x.key === s.key ? { ...x, title: e.target.value } : x)) }))} /></Labelled>
                                    <Labelled label="Text"><textarea className={`${inputCls} font-mono text-[12.5px] leading-6`} rows={Math.min(24, Math.max(6, s.body.split("\n").length + 1))} value={s.body} maxLength={20000} onChange={(e) => change((d) => ({ ...d, sections: d.sections.map((x) => (x.key === s.key ? { ...x, body: e.target.value } : x)) }))} /></Labelled>
                                </div>
                            </Card>
                        ))}
                        <div><button className={btn} onClick={() => change((d) => ({ ...d, sections: [...d.sections, { key: k(), title: "", body: "" }] }))}>Add a section</button></div>
                        <Card title="Closing lines and dates">
                            <div className="grid gap-4 p-5 sm:grid-cols-2">
                                <Labelled label="Closing lines (one per line)" hint="Shown after the last section, such as “Thank you for shopping with us.”"><textarea className={inputCls} rows={4} value={draft.footer} onChange={(e) => change((d) => ({ ...d, footer: e.target.value }))} /></Labelled>
                                <Labelled label="Dates (one per line)" hint="Shown at the very end, such as “Last Updated: 6 December 2026”."><textarea className={inputCls} rows={4} value={draft.dates} onChange={(e) => change((d) => ({ ...d, dates: e.target.value }))} /></Labelled>
                            </div>
                        </Card>
                    </>
                ) : (
                    <>
                        {draft.groups.map((g, gi) => (
                            <Card key={g.key} title={`${g.title.trim() || "New group"} · ${g.items.length} question${g.items.length === 1 ? "" : "s"}`}
                                action={<span className="flex gap-2">
                                    <Arrows i={gi} count={draft.groups.length} onMove={(by) => change((d) => ({ ...d, groups: swap(d.groups, gi, by) }))} />
                                    <button className={btnDanger} onClick={() => change((d) => ({ ...d, groups: d.groups.filter((x) => x.key !== g.key) }))}>Remove group</button>
                                </span>}>
                                <div className="space-y-5 p-5">
                                    <Labelled label="Group title"><input className={inputCls} value={g.title} maxLength={150} onChange={(e) => change((d) => ({ ...d, groups: d.groups.map((x) => (x.key === g.key ? { ...x, title: e.target.value } : x)) }))} /></Labelled>
                                    {g.items.map((it, ii) => (
                                        <div key={it.key} className="border border-[var(--a-border)] p-4">
                                            <div className="mb-3 flex items-center justify-between gap-3">
                                                <span className="text-[11px] uppercase tracking-wide text-black/45">Question {ii + 1}</span>
                                                <span className="flex gap-2">
                                                    <Arrows i={ii} count={g.items.length} onMove={(by) => change((d) => ({ ...d, groups: d.groups.map((x) => (x.key === g.key ? { ...x, items: swap(x.items, ii, by) } : x)) }))} />
                                                    <button className={btnDanger} onClick={() => change((d) => ({ ...d, groups: d.groups.map((x) => (x.key === g.key ? { ...x, items: x.items.filter((y) => y.key !== it.key) } : x)) }))}>Remove</button>
                                                </span>
                                            </div>
                                            <div className="grid gap-3">
                                                <Labelled label="Question"><input className={inputCls} value={it.question} maxLength={300} onChange={(e) => change((d) => ({ ...d, groups: d.groups.map((x) => (x.key === g.key ? { ...x, items: x.items.map((y) => (y.key === it.key ? { ...y, question: e.target.value } : y)) } : x)) }))} /></Labelled>
                                                <Labelled label="Answer"><textarea className={inputCls} rows={Math.min(14, Math.max(3, it.answer.split("\n").length + 1))} value={it.answer} maxLength={5000} onChange={(e) => change((d) => ({ ...d, groups: d.groups.map((x) => (x.key === g.key ? { ...x, items: x.items.map((y) => (y.key === it.key ? { ...y, answer: e.target.value } : y)) } : x)) }))} /></Labelled>
                                            </div>
                                        </div>
                                    ))}
                                    <button className={btn} onClick={() => change((d) => ({ ...d, groups: d.groups.map((x) => (x.key === g.key ? { ...x, items: [...x.items, { key: k(), question: "", answer: "" }] } : x)) }))}>Add a question</button>
                                </div>
                            </Card>
                        ))}
                        <div><button className={btn} onClick={() => change((d) => ({ ...d, groups: [...d.groups, { key: k(), title: "", items: [{ key: k(), question: "", answer: "" }] }] }))}>Add a group</button></div>
                    </>
                )}

                {saved && <div className="border-t border-[var(--a-border)] pt-5"><button className={btnDanger} onClick={() => void revert()} disabled={busy}>Go back to the built-in text</button><span className="ml-3 text-[12px] text-black/50">Deletes your saved version of this page.</span></div>}
                </>}
            </div>
        </div>
    );
}

// ---------------------------------------------------------------- the list

/**
 * The written pages shoppers read (FAQ, Terms, Privacy, Returns). A page shows the text built into the website until the
 * shop saves its own version here. Each opens on its own, the way Pop-ups do.
 */
export function Pages() {
    const { token, unauthorized } = useAdminData();
    const [saved, setSaved] = useState<SavedPage[] | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [params, setParams] = useSearchParams();

    const load = useCallback(async () => {
        setLoadError(null);
        try { setSaved(await fetchSavedPages(token)); } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setLoadError(err instanceof Error ? err.message : "Couldn’t load the pages.");
        }
    }, [token, unauthorized]);
    useEffect(() => { void load(); }, [load]);

    const open = PAGES.find((p) => p.slug === params.get("open"));
    const savedOf = (slug: string) => saved?.find((p) => p.slug === slug);

    if (open && saved) {
        const here = savedOf(open.slug);
        return <Editor key={open.slug} info={open} saved={here}
            onSaved={(p) => setSaved((list) => [p, ...(list ?? []).filter((x) => x.slug !== p.slug)])}
            onReverted={() => setSaved((list) => (list ?? []).filter((x) => x.slug !== open.slug))}
            onBack={() => setParams({})} />;
    }
    return (
        <div>
            <PageHead title="Pages" subtitle="The written pages on your website. Edit the words without a developer." />
            <div className="space-y-6 text-[13px]">
                <Notice>Each page shows the text built into the website until you save your own version here. Open a page to read and change it; <b>View live page</b> shows what shoppers see.</Notice>
                {loadError ? <Notice tone="error">{loadError} <button className="a-link" onClick={() => void load()}>Try again</button></Notice> : !saved ? <Empty>Loading…</Empty> : (
                    <Card flush>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[640px] border-collapse">
                                <thead><tr><Th>Page</Th><Th>Text</Th><Th>Last saved</Th><Th right /></tr></thead>
                                <tbody>{PAGES.map((p) => {
                                    const s = savedOf(p.slug);
                                    return (
                                        <tr key={p.slug} className="cursor-pointer border-t border-[var(--a-border-soft)]" onClick={() => setParams({ open: p.slug })}>
                                            <Td><button className="font-medium underline-offset-2 hover:underline" onClick={(e) => { e.stopPropagation(); setParams({ open: p.slug }); }}>{p.title}</button><span className="block text-[11px] text-black/45">{p.blurb} · /pages/{p.slug}</span></Td>
                                            <Td><span className={`px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${s ? "bg-green-100 text-green-800" : "bg-black/10 text-black/55"}`}>{s ? "Edited by you" : "Built-in text"}</span></Td>
                                            <Td>{s?.updatedAt ? fmtDateTime(s.updatedAt) : "—"}</Td>
                                            <Td right><span className="text-[12px] text-black/50">Open →</span></Td>
                                        </tr>
                                    );
                                })}</tbody>
                            </table>
                        </div>
                    </Card>
                )}
            </div>
        </div>
    );
}
