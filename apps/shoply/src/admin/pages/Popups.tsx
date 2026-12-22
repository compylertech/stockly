// global imports
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

// local imports
import { PopupCard } from "@shoply/components/PopupCard";
import type { Popup, PopupAudience, PopupFrequency, PopupShowOn } from "@shoply/lib/storefront-types";
import { fetchPopupList, savePopupList, UnauthorizedError } from "../api";
import { useAdminData } from "../data";
import { Card, Empty, Notice, PageHead, Td, Th, btn, btnDanger, btnSolid, inputCls } from "../ui";
import { UNSAVED_PROMPT, useUnsavedChanges } from "../unsavedChanges";
import { ImageField } from "./ImageField";

/** A pop-up as typed: the dates are the text a date-time field works with. */
interface Row { key: number; id?: string; name: string; headline: string; eyebrow: string; title: string; body: string; imageUrl: string; stickerUrl: string; buttonLabel: string; buttonLink: string; dismissLabel: string; audience: PopupAudience; showOn: PopupShowOn; frequency: PopupFrequency; delaySeconds: string; startsAt: string; endsAt: string; active: boolean }

const pad = (n: number) => String(n).padStart(2, "0");
/** An ISO instant as the shop's local "2026-12-25T09:00" for a date-time field. */
const toLocal = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const toIso = (local: string) => (local ? new Date(local).toISOString() : null);

const toRow = (p: Popup, key: number): Row => ({
    key, id: p.id, name: p.name, headline: p.headline ?? "", eyebrow: p.eyebrow ?? "", title: p.title ?? "", body: p.body ?? "", imageUrl: p.imageUrl ?? "", stickerUrl: p.stickerUrl ?? "",
    buttonLabel: p.buttonLabel ?? "", buttonLink: p.buttonLink ?? "", dismissLabel: p.dismissLabel ?? "", audience: p.audience, showOn: p.showOn, frequency: p.frequency,
    delaySeconds: String(p.delaySeconds), startsAt: toLocal(p.startsAt), endsAt: toLocal(p.endsAt), active: p.active,
});
const orNull = (s: string) => s.trim() || null;
const toPopup = (r: Row): Popup => ({
    id: r.id, name: r.name.trim(), headline: orNull(r.headline), eyebrow: orNull(r.eyebrow), title: orNull(r.title), body: orNull(r.body), imageUrl: orNull(r.imageUrl), stickerUrl: orNull(r.stickerUrl),
    buttonLabel: orNull(r.buttonLabel), buttonLink: orNull(r.buttonLink), dismissLabel: orNull(r.dismissLabel), audience: r.audience, showOn: r.showOn, frequency: r.frequency,
    delaySeconds: Number(r.delaySeconds), startsAt: toIso(r.startsAt), endsAt: toIso(r.endsAt), active: r.active,
});
const snapshot = (rows: Row[]) => JSON.stringify(rows.map((r) => ({ ...r, key: 0 })));

/** What is wrong with a row, or null. */
function problem(r: Row, all: Row[]): string | null {
    if (!r.name.trim()) return "Give this pop-up a name (only you see it).";
    if (all.filter((o) => o.name.trim().toLowerCase() === r.name.trim().toLowerCase()).length > 1) return "Two pop-ups have this name.";
    if (!r.title.trim() && !r.body.trim() && !r.imageUrl.trim()) return "Add a title, a message or a picture.";
    if (!!r.buttonLabel.trim() !== !!r.buttonLink.trim()) return "Give the button both its text and a link, or leave both empty.";
    const link = r.buttonLink.trim();
    if (link && !((link.startsWith("/") && !link.startsWith("//")) || /^https:\/\//i.test(link))) return "The button link starts with / (a page on your site, like /pages/gift-card) or https://.";
    if (!/^\d{1,3}$/.test(r.delaySeconds.trim()) || Number(r.delaySeconds) > 120) return "The delay is a whole number of seconds, 0 to 120.";
    if (r.startsAt && r.endsAt && new Date(r.endsAt) <= new Date(r.startsAt)) return "It must end after it starts.";
    return null;
}

const VIEW_KEY = "shoply-admin-popups-view";
const AUDIENCE = { ALL: "Everyone", GUESTS: "Visitors", SIGNED_IN: "Signed-in customers" } as const;
const FREQUENCY = { ONCE: "once per person", DAILY: "daily", WEEKLY: "weekly", SESSION: "every visit" } as const;
/** One line saying who sees a pop-up, where and how often, for the list. */
const summary = (r: Row) => [AUDIENCE[r.audience], FREQUENCY[r.frequency], r.showOn === "HOME" ? "home page" : "any page", `after ${r.delaySeconds || 0}s`, r.startsAt || r.endsAt ? "scheduled" : ""].filter(Boolean).join(" · ");

const day = (local: string) => new Date(local).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
/** When a pop-up runs, for the table. */
const schedule = (r: Row) => (r.startsAt && r.endsAt ? `${day(r.startsAt)} – ${day(r.endsAt)}` : r.startsAt ? `From ${day(r.startsAt)}` : r.endsAt ? `Until ${day(r.endsAt)}` : "Always");

const Labelled = ({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) => (
    <label className={`block ${className}`}>
        <span className="mb-1 block text-[11px] text-black/50">{label}</span>{children}
        {hint && <span className="mt-1 block text-[11px] text-black/40">{hint}</span>}
    </label>
);

const blank = (key: number, n: number): Row => ({
    key, name: `Pop-up ${n}`, headline: "A gift for someone special!", eyebrow: "", title: "", body: "", imageUrl: "", stickerUrl: "", buttonLabel: "Shop now", buttonLink: "/collections/all", dismissLabel: "Continue exploring",
    audience: "ALL", showOn: "ANY", frequency: "ONCE", delaySeconds: "3", startsAt: "", endsAt: "", active: true,
});

/**
 * The marketing pop-ups shoppers see. Each is a card (a top line, a picture, a title and message, a button) with who it
 * is for, which pages it shows on and how often. A shopper sees at most one per visit, the first in this order that fits.
 */
export function Popups() {
    const { token, unauthorized } = useAdminData();
    const [rows, setRows] = useState<Row[] | null>(null);
    const [baseline, setBaseline] = useState("");
    const [loadError, setLoadError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);
    const next = useRef(1);
    // Which pop-up is open comes from the address (?open=1), so the browser's Back button returns to the list.
    const [params, setParams] = useSearchParams();
    const [view, setViewState] = useState<"table" | "cards">(() => { try { return localStorage.getItem(VIEW_KEY) === "cards" ? "cards" : "table"; } catch { return "table"; } });
    const setView = (v: "table" | "cards") => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* a private window: the choice just isn't remembered */ } };
    const setUnsaved = useUnsavedChanges((s) => s.set);

    const load = useCallback(async () => {
        setLoadError(null);
        try {
            const r = (await fetchPopupList(token)).map((p) => toRow(p, next.current++));
            setRows(r);
            setBaseline(snapshot(r));
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setLoadError(err instanceof Error ? err.message : "Couldn’t load the pop-ups.");
        }
    }, [token, unauthorized]);
    useEffect(() => { void load(); }, [load]);

    const dirty = !!rows && snapshot(rows) !== baseline;
    useEffect(() => {
        setUnsaved(dirty);
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = UNSAVED_PROMPT; };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty, setUnsaved]);
    useEffect(() => () => setUnsaved(false), [setUnsaved]);

    const problems = useMemo(() => new Map((rows ?? []).map((r) => [r.key, problem(r, rows ?? [])])), [rows]);
    const valid = !!rows && rows.every((r) => !problems.get(r.key));

    const patch = (key: number, change: Partial<Row>) => { setSaved(false); setRows((rs) => rs?.map((r) => (r.key === key ? { ...r, ...change } : r)) ?? rs); };
    const openAt = (n: number) => setParams({ open: String(n) });
    const closeEditor = () => setParams({});
    const move = (index: number, by: -1 | 1) => { setSaved(false); setRows((rs) => { if (!rs) return rs; const t = index + by; if (t < 0 || t >= rs.length) return rs; const c = [...rs]; [c[index], c[t]] = [c[t], c[index]]; return c; }); };
    const remove = (key: number) => { setSaved(false); closeEditor(); setRows((rs) => rs?.filter((r) => r.key !== key) ?? rs); };
    const add = () => { setSaved(false); openAt(rows?.length ?? 0); setRows((rs) => [...(rs ?? []), blank(next.current++, (rs?.length ?? 0) + 1)]); };

    async function save() {
        if (!rows || !valid || busy) return;
        setBusy(true);
        setError(null);
        try {
            const r = (await savePopupList(token, rows.map(toPopup))).map((p) => toRow(p, next.current++));
            setRows(r);
            setBaseline(snapshot(r));
            setSaved(true);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError(err instanceof Error ? err.message : "The pop-ups weren’t saved.");
        } finally {
            setBusy(false);
        }
    }

    const raw = params.get("open");
    const openAtIndex = rows && raw !== null && /^\d+$/.test(raw) && Number(raw) < rows.length ? Number(raw) : null;

    return (
        <div>
            <PageHead title="Pop-ups" subtitle="Cards that greet shoppers with an offer, a gift card or a message.">
                <button className={btn} onClick={() => void load()} disabled={busy || !dirty}>Discard changes</button>
                <button className={btnSolid} onClick={() => void save()} disabled={!dirty || !valid || busy}>{busy ? "Saving..." : "Save pop-ups"}</button>
            </PageHead>

            <div className="space-y-6 text-[13px]">
                <Notice>A shopper sees at most one pop-up per visit: the first one in this list that fits who they are and the page they are on. It never appears over checkout, the cart or the account. Editing a pop-up shows it again to people who closed the old one. Changes reach the shop within a minute of saving.</Notice>
                {saved && <Notice>Saved. Shoppers will see these within a minute.</Notice>}
                {error && <Notice tone="error">{error}</Notice>}

                {loadError ? <Notice tone="error">{loadError}</Notice> : !rows ? <Empty>Loading…</Empty> : (
                    <>
                        {rows.length === 0 && <Notice tone="warn">No pop-ups yet, so shoppers see none. Add one to get started.</Notice>}
                        <div className="space-y-6">
                        {openAtIndex === null && rows.length > 0 && (
                            <div>
                                <div className="mb-3 mt-2 flex flex-wrap items-center justify-between gap-3">
                                    <h2 className="m-0 text-[13px] font-semibold">All pop-ups <span className="font-normal text-black/45">· {rows.length} · click one to edit it</span></h2>
                                    <div className="flex items-center gap-3">
                                        <div role="group" aria-label="Show as" className="flex border border-[var(--a-border)] bg-white">
                                            <button className={`a-seg ${view === "table" ? "is-active" : ""}`} aria-pressed={view === "table"} onClick={() => setView("table")}>Table</button>
                                            <button className={`a-seg ${view === "cards" ? "is-active" : ""}`} aria-pressed={view === "cards"} onClick={() => setView("cards")}>Cards</button>
                                        </div>
                                        <button className={btn} onClick={add}>Add a pop-up</button>
                                    </div>
                                </div>
                                {view === "table" ? (
                                    <Card flush>
                                        <div className="overflow-x-auto">
                                            <table className="w-full min-w-[860px] border-collapse">
                                                <thead><tr><Th /><Th>Pop-up</Th><Th>Status</Th><Th>Who sees it</Th><Th>Pages</Th><Th>How often</Th><Th>Appears</Th><Th>Schedule</Th><Th right>Order</Th></tr></thead>
                                                <tbody>{rows.map((r, n) => (
                                                    <tr key={r.key} className="cursor-pointer border-t border-[var(--a-border-soft)]" onClick={() => openAt(n)}>
                                                        <Td className="w-[88px]"><span className="grid h-[40px] w-[72px] place-items-center overflow-hidden bg-black/5">{r.imageUrl ? <img src={r.imageUrl} alt="" className="h-full w-full object-cover" /> : <span className="text-[10px] text-black/35">none</span>}</span></Td>
                                                        <Td>
                                                            <button className="font-medium underline-offset-2 hover:underline" onClick={(e) => { e.stopPropagation(); openAt(n); }}>{r.name.trim() || "New pop-up"}</button>
                                                            {r.title.trim() && <span className="block text-[11px] text-black/45">{r.title.trim()}</span>}
                                                            {problems.get(r.key) && <span className="block text-[11px] text-red-700">⚠ {problems.get(r.key)}</span>}
                                                        </Td>
                                                        <Td><span className={`px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${r.active ? "bg-green-100 text-green-800" : "bg-black/10 text-black/55"}`}>{r.active ? "On" : "Off"}</span></Td>
                                                        <Td>{AUDIENCE[r.audience]}</Td>
                                                        <Td>{r.showOn === "HOME" ? "Home page" : "Any page"}</Td>
                                                        <Td className="first-letter:uppercase">{FREQUENCY[r.frequency]}</Td>
                                                        <Td>{r.delaySeconds || 0}s</Td>
                                                        <Td>{schedule(r)}</Td>
                                                        <Td right>
                                                            <span className="inline-flex gap-1" onClick={(e) => e.stopPropagation()}>
                                                                <button className={btn} aria-label={`Move ${r.name} up`} disabled={n === 0} onClick={() => move(n, -1)}>↑</button>
                                                                <button className={btn} aria-label={`Move ${r.name} down`} disabled={n === rows.length - 1} onClick={() => move(n, 1)}>↓</button>
                                                            </span>
                                                        </Td>
                                                    </tr>
                                                ))}</tbody>
                                            </table>
                                        </div>
                                    </Card>
                                ) : (
                                    <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
                                        {rows.map((r, n) => (
                                            <li key={r.key}>
                                                <button type="button" onClick={() => openAt(n)} className="a-pick flex-col !p-0">
                                                    <span className="grid aspect-[11/5] w-full place-items-center overflow-hidden bg-black/5">
                                                        {r.imageUrl ? <img src={r.imageUrl} alt="" className="h-full w-full object-cover" /> : <span className="text-[11px] text-black/35">no picture</span>}
                                                    </span>
                                                    <span className="block w-full p-4">
                                                        <span className="flex items-center gap-2">
                                                            <span className="truncate text-[14px] font-medium">{r.name.trim() || "New pop-up"}</span>
                                                            <span className={`shrink-0 px-1.5 text-[10px] uppercase tracking-wide ${r.active ? "bg-green-100 text-green-800" : "bg-black/10 text-black/55"}`}>{r.active ? "On" : "Off"}</span>
                                                        </span>
                                                        {r.title.trim() && <span className="mt-0.5 block truncate text-[12px] text-black/60">{r.title.trim()}</span>}
                                                        <span className="mt-1.5 block text-[11px] leading-snug text-black/50">{summary(r)}</span>
                                                        {problems.get(r.key) && <span className="mt-1 block text-[11px] text-red-700">⚠ {problems.get(r.key)}</span>}
                                                    </span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}
                        {openAtIndex !== null && <button className="a-link mt-2" onClick={closeEditor}>← All pop-ups</button>}
                        {openAtIndex !== null && rows.filter((_, n) => n === openAtIndex).map((r) => (
                            <Card key={r.key} title={`${r.name.trim() || "New pop-up"}${r.active ? "" : " · switched off"}`}
                                action={<button className={btnDanger} onClick={() => remove(r.key)}>Remove</button>}>
                                <div className="grid gap-6 p-5 lg:grid-cols-[1fr_minmax(0,380px)]">
                                    <div className="grid content-start gap-4 sm:grid-cols-2">
                                        <Labelled label="Name (only you see it)" className="sm:col-span-2"><input className={inputCls} value={r.name} maxLength={100} onChange={(e) => patch(r.key, { name: e.target.value })} /></Labelled>
                                        <Labelled label="Top line" className="sm:col-span-2"><input className={inputCls} value={r.headline} maxLength={120} onChange={(e) => patch(r.key, { headline: e.target.value })} placeholder="A gift for someone special!" /></Labelled>
                                        <div className="sm:col-span-2"><ImageField label="Picture" value={r.imageUrl} onChange={(v) => patch(r.key, { imageUrl: v })} /></div>
                                        <Labelled label="Small line above the title"><input className={inputCls} value={r.eyebrow} maxLength={60} onChange={(e) => patch(r.key, { eyebrow: e.target.value })} placeholder="YOUR SHOP" /></Labelled>
                                        <Labelled label="Title"><input className={inputCls} value={r.title} maxLength={120} onChange={(e) => patch(r.key, { title: e.target.value })} placeholder="Gift cards" /></Labelled>
                                        <Labelled label="Message" className="sm:col-span-2"><textarea className={inputCls} rows={3} value={r.body} maxLength={400} onChange={(e) => patch(r.key, { body: e.target.value })} /></Labelled>
                                        <Labelled label="Button text"><input className={inputCls} value={r.buttonLabel} maxLength={40} onChange={(e) => patch(r.key, { buttonLabel: e.target.value })} /></Labelled>
                                        <Labelled label="Button goes to" hint="A page on your site, like /pages/gift-card, or a https:// address."><input className={inputCls} value={r.buttonLink} maxLength={300} onChange={(e) => patch(r.key, { buttonLink: e.target.value })} /></Labelled>
                                        <Labelled label="Text under the button"><input className={inputCls} value={r.dismissLabel} maxLength={40} onChange={(e) => patch(r.key, { dismissLabel: e.target.value })} placeholder="Continue exploring" /></Labelled>
                                        <div><ImageField label="Small picture on the corner (optional)" value={r.stickerUrl} onChange={(v) => patch(r.key, { stickerUrl: v })} /></div>

                                        <Labelled label="Who sees it"><select className={inputCls} value={r.audience} onChange={(e) => patch(r.key, { audience: e.target.value as PopupAudience })}>
                                            <option value="ALL">Everyone</option><option value="GUESTS">Visitors who aren’t signed in</option><option value="SIGNED_IN">Signed-in customers</option></select></Labelled>
                                        <Labelled label="Which pages"><select className={inputCls} value={r.showOn} onChange={(e) => patch(r.key, { showOn: e.target.value as PopupShowOn })}>
                                            <option value="ANY">Any page</option><option value="HOME">Home page only</option></select></Labelled>
                                        <Labelled label="How often"><select className={inputCls} value={r.frequency} onChange={(e) => patch(r.key, { frequency: e.target.value as PopupFrequency })}>
                                            <option value="ONCE">Once per person</option><option value="DAILY">At most once a day</option><option value="WEEKLY">At most once a week</option><option value="SESSION">Every visit</option></select></Labelled>
                                        <Labelled label="Appears after (seconds)"><input className={inputCls} value={r.delaySeconds} inputMode="numeric" onChange={(e) => patch(r.key, { delaySeconds: e.target.value })} /></Labelled>
                                        <Labelled label="Starts (optional)"><input type="datetime-local" className={inputCls} value={r.startsAt} onChange={(e) => patch(r.key, { startsAt: e.target.value })} /></Labelled>
                                        <Labelled label="Ends (optional)"><input type="datetime-local" className={inputCls} value={r.endsAt} onChange={(e) => patch(r.key, { endsAt: e.target.value })} /></Labelled>
                                        <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" checked={r.active} onChange={(e) => patch(r.key, { active: e.target.checked })} />Switched on</label>
                                    </div>
                                    <div>
                                        <span className="mb-2 block text-[11px] text-black/50">Preview</span>
                                        <div className="bg-black/10 p-4"><PopupCard popup={toPopup(r)} onAction={(e) => e.preventDefault()} /></div>
                                    </div>
                                </div>
                                {problems.get(r.key) && <p role="alert" className="m-0 border-t border-[var(--a-border-soft)] px-5 py-3 text-[12px] text-red-700">{problems.get(r.key)}</p>}
                            </Card>
                        ))}
                        </div>
                        {rows.length === 0 && <div><button className={btn} onClick={add}>Add a pop-up</button></div>}
                    </>
                )}
            </div>
        </div>
    );
}
