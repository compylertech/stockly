// global imports
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

// local imports
import { fetchShippingZones, saveShippingZones, UnauthorizedError } from "../api";
import { useAdminData } from "../data";
import { Card, Empty, Notice, PageHead, Td, Th, btn, btnDanger, btnSolid, inputCls } from "../ui";
import { UNSAVED_PROMPT, useUnsavedChanges } from "../unsavedChanges";
import { matchZone } from "@shoply/lib/shipping";
import type { ShippingZone } from "@shoply/lib/storefront-types";

/** A zone as typed: lists are comma separated text, the rate is text until it is saved. */
interface Row { key: number; name: string; countries: string; areas: string; rate: string; currency: string; pickup: boolean; active: boolean; note: string }

const list = (text: string) => text.split(",").map((x) => x.trim()).filter(Boolean);
const toRow = (z: ShippingZone, key: number): Row => ({
    key, name: z.name, countries: z.countries.join(", "), areas: z.areas.join(", "), rate: String(z.rate), currency: z.currency,
    pickup: z.pickup, active: z.active, note: z.note ?? "",
});
const toZone = (r: Row): ShippingZone => ({
    name: r.name.trim(), countries: r.pickup ? [] : list(r.countries).map((c) => c.toUpperCase()), areas: r.pickup ? [] : list(r.areas),
    rate: Number(r.rate), currency: r.currency.trim().toUpperCase(), pickup: r.pickup, active: r.active, note: r.note.trim() || null,
});
const snapshot = (rows: Row[]) => JSON.stringify(rows.map((r) => ({ ...r, key: 0 })));

/** What is wrong with a row, or null. */
function problem(r: Row, all: Row[]): string | null {
    if (!r.name.trim()) return "Give this zone a name.";
    if (all.filter((o) => o.name.trim().toLowerCase() === r.name.trim().toLowerCase()).length > 1) return "Two zones have this name.";
    if (!/^\d+(\.\d{1,2})?$/.test(r.rate.trim()) || Number(r.rate) > 1_000_000) return "The rate must be a number, like 50 (0 for free).";
    if (!/^[A-Za-z]{3}$/.test(r.currency.trim())) return "The currency is a 3-letter code, like GHS.";
    if (!r.pickup) {
        const codes = list(r.countries);
        if (!codes.length) return "List the countries it covers, such as GH, or * for the rest of the world.";
        if (codes.some((c) => !/^([A-Za-z]{2}|\*)$/.test(c))) return "Countries are 2-letter codes (GH, NG) or * for the rest of the world.";
    }
    if (r.pickup && r.active && all.some((o) => o.key !== r.key && o.pickup && o.active)) return "Only one pick-up zone can be switched on.";
    return null;
}

const VIEW_KEY = "shoply-admin-shipping-view";

/** The rate as a buyer would read it. */
const rateText = (r: Row) => (Number(r.rate) === 0 ? "Free" : `${r.rate.trim()} ${r.currency.trim().toUpperCase()}`);
/** Who a zone is for, in a few words. */
function covers(r: Row): string {
    if (r.pickup) return "Collected from the shop";
    const codes = list(r.countries).map((c) => c.toUpperCase());
    const where = codes.length === 1 && codes[0] === "*" ? "Everywhere else" : codes.map((c) => (c === "*" ? "Everywhere else" : c)).join(", ");
    const areas = list(r.areas).join(", ");
    return areas ? `${where} · ${areas}` : where || "No country yet";
}
const Status = ({ on }: { on: boolean }) => <span className={`px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${on ? "bg-green-100 text-green-800" : "bg-black/10 text-black/55"}`}>{on ? "On" : "Off"}</span>;

const Labelled = ({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) => (
    <label className={`block ${className}`}>
        <span className="mb-1 block text-[11px] text-black/50">{label}</span>{children}
        {hint && <span className="mt-1 block text-[11px] text-black/40">{hint}</span>}
    </label>
);

/**
 * The shop's shipping rates. Zones are tried from the top and the first that fits the buyer's address is the one
 * charged, so narrow zones ("Within Accra") go above wide ones ("Outside Accra"). Checkout and the Shipping & Delivery
 * page both read what is saved here.
 */
export function Shipping() {
    const { token, unauthorized } = useAdminData();
    const [rows, setRows] = useState<Row[] | null>(null);
    const [baseline, setBaseline] = useState("");
    const [loadError, setLoadError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);
    const next = useRef(1);
    const setUnsaved = useUnsavedChanges((s) => s.set);
    // Which zone is open comes from the address (?open=1), so the browser's Back button returns to the list.
    const [params, setParams] = useSearchParams();
    const [view, setViewState] = useState<"table" | "cards">(() => { try { return localStorage.getItem(VIEW_KEY) === "table" ? "table" : "cards"; } catch { return "cards"; } });
    const setView = (v: "table" | "cards") => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* a private window: the choice just isn't remembered */ } };

    const load = useCallback(async () => {
        setLoadError(null);
        try {
            const zones = await fetchShippingZones(token);
            const r = zones.map((z) => toRow(z, next.current++));
            setRows(r);
            setBaseline(snapshot(r));
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setLoadError(err instanceof Error ? err.message : "Couldn’t load the shipping rates.");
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
    const move = (index: number, by: -1 | 1) => { setSaved(false); setRows((rs) => { if (!rs) return rs; const t = index + by; if (t < 0 || t >= rs.length) return rs; const c = [...rs]; [c[index], c[t]] = [c[t], c[index]]; return c; }); };
    const openAt = (n: number) => setParams({ open: String(n) });
    const closeEditor = () => setParams({});
    const remove = (key: number) => { setSaved(false); closeEditor(); setRows((rs) => rs?.filter((r) => r.key !== key) ?? rs); };
    const add = (pickup: boolean) => { setSaved(false); openAt(rows?.length ?? 0); setRows((rs) => [...(rs ?? []), { key: next.current++, name: "", countries: pickup ? "" : "GH", areas: "", rate: "0", currency: rs?.[0]?.currency || "GHS", pickup, active: true, note: "" }]); };

    async function save() {
        if (!rows || !valid || busy) return;
        setBusy(true);
        setError(null);
        try {
            const zones = await saveShippingZones(token, rows.map(toZone));
            const r = zones.map((z) => toRow(z, next.current++));
            setRows(r);
            setBaseline(snapshot(r));
            setSaved(true);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError(err instanceof Error ? err.message : "The rates weren’t saved.");
        } finally {
            setBusy(false);
        }
    }

    const raw = params.get("open");
    const openAtIndex = rows && raw !== null && /^\d+$/.test(raw) && Number(raw) < rows.length ? Number(raw) : null;

    return (
        <div>
            <PageHead title="Shipping" subtitle="What buyers are charged for delivery, by where they live.">
                <button className={btn} onClick={() => void load()} disabled={busy || !dirty}>Discard changes</button>
                <button className={btnSolid} onClick={() => void save()} disabled={!dirty || !valid || busy}>{busy ? "Saving..." : "Save shipping"}</button>
            </PageHead>

            <div className="space-y-6 text-[13px]">
                {openAtIndex === null && (
                    <Notice>Zones are tried from the top, and the first one that fits the address is charged, so put narrow zones (like Within Accra) above wide ones (like Outside Accra).{" "}
                        <details className="mt-1 inline"><summary className="inline cursor-pointer underline">More</summary>
                            <span className="block pt-2">Use <b>*</b> as the country on the last zone to cover everywhere else. Once any delivery zone is on, an address no zone fits can’t check out. Rates are written in the zone’s currency and converted for buyers paying in another. New orders only; orders already placed keep what they were charged.</span>
                        </details></Notice>
                )}
                {saved && <Notice>Saved. Checkout and the Shipping &amp; Delivery page now use these rates.</Notice>}
                {error && <Notice tone="error">{error}</Notice>}

                {loadError ? <Notice tone="error">{loadError}</Notice> : !rows ? <Empty>Loading…</Empty> : (
                    <>
                        {rows.length === 0 && <Notice tone="warn">No shipping zones are set up, so buyers are charged the older per-product rates (or nothing). Add your zones below.</Notice>}

                        {openAtIndex === null && (
                            <div>
                                <div className="mb-3 mt-2 flex flex-wrap items-center justify-between gap-3">
                                    <h2 className="m-0 text-[13px] font-semibold">All zones <span className="font-normal text-black/45">· {rows.length}{rows.length > 0 && " · click one to edit it"}</span></h2>
                                    <div className="flex flex-wrap items-center gap-3">
                                        {rows.length > 0 && (
                                            <div role="group" aria-label="Show as" className="flex border border-[var(--a-border)] bg-white">
                                                <button className={`a-seg ${view === "table" ? "is-active" : ""}`} aria-pressed={view === "table"} onClick={() => setView("table")}>Table</button>
                                                <button className={`a-seg ${view === "cards" ? "is-active" : ""}`} aria-pressed={view === "cards"} onClick={() => setView("cards")}>Cards</button>
                                            </div>
                                        )}
                                        {!rows.some((r) => r.pickup) && <button className={btn} onClick={() => add(true)}>Add store pick-up</button>}
                                        <button className={btn} onClick={() => add(false)}>Add a delivery zone</button>
                                    </div>
                                </div>
                                {rows.length > 0 && (view === "table" ? (
                                    <Card flush>
                                        <div className="overflow-x-auto">
                                            <table className="w-full min-w-[720px] border-collapse">
                                                <thead><tr><Th>Tried</Th><Th>Zone</Th><Th>Who it covers</Th><Th>Rate</Th><Th>Status</Th><Th right>Order</Th></tr></thead>
                                                <tbody>{rows.map((r, n) => (
                                                    <tr key={r.key} className="cursor-pointer border-t border-[var(--a-border-soft)]" onClick={() => openAt(n)}>
                                                        <Td className="w-[60px] tabular-nums text-black/45">{n + 1}</Td>
                                                        <Td>
                                                            <button className="font-medium underline-offset-2 hover:underline" onClick={(e) => { e.stopPropagation(); openAt(n); }}>{r.name.trim() || (r.pickup ? "Pick-up" : "New zone")}</button>
                                                            {r.pickup && <span className="ml-2 bg-black/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-black/55">Pick-up</span>}
                                                            {r.note.trim() && <span className="block text-[11px] text-black/45">{r.note.trim()}</span>}
                                                            {problems.get(r.key) && <span className="block text-[11px] text-red-700">⚠ {problems.get(r.key)}</span>}
                                                        </Td>
                                                        <Td>{covers(r)}</Td>
                                                        <Td className="tabular-nums">{rateText(r)}</Td>
                                                        <Td><Status on={r.active} /></Td>
                                                        <Td right>
                                                            <span className="inline-flex gap-1" onClick={(e) => e.stopPropagation()}>
                                                                <button className={btn} aria-label={`Move ${r.name || "zone"} up`} disabled={n === 0} onClick={() => move(n, -1)}>↑</button>
                                                                <button className={btn} aria-label={`Move ${r.name || "zone"} down`} disabled={n === rows.length - 1} onClick={() => move(n, 1)}>↓</button>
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
                                            <li key={r.key} className="relative">
                                                <button type="button" onClick={() => openAt(n)} className="a-pick flex-col">
                                                    <span className="flex w-full items-center gap-2">
                                                        <span className="shrink-0 text-[11px] tabular-nums text-black/40">{n + 1}</span>
                                                        <span className="truncate text-[14px] font-medium">{r.name.trim() || (r.pickup ? "Pick-up" : "New zone")}</span>
                                                        <span className="ml-auto shrink-0"><Status on={r.active} /></span>
                                                    </span>
                                                    <span className="mt-2 block text-[22px] font-light tabular-nums">{rateText(r)}</span>
                                                    <span className="block text-[12px] text-black/60">{covers(r)}</span>
                                                    {r.note.trim() && <span className="block truncate text-[11px] text-black/45">{r.note.trim()}</span>}
                                                    {problems.get(r.key) && <span className="block text-[11px] text-red-700">⚠ {problems.get(r.key)}</span>}
                                                </button>
                                                <span className="absolute bottom-2 right-2 inline-flex gap-1">
                                                    <button className={btn} aria-label={`Move ${r.name || "zone"} up`} disabled={n === 0} onClick={() => move(n, -1)}>↑</button>
                                                    <button className={btn} aria-label={`Move ${r.name || "zone"} down`} disabled={n === rows.length - 1} onClick={() => move(n, 1)}>↓</button>
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                ))}
                                {rows.length > 0 && <div className="mt-6"><Checker rows={rows} /></div>}
                            </div>
                        )}

                        {openAtIndex !== null && <button className="a-link" onClick={closeEditor}>← All zones</button>}
                        {openAtIndex !== null && rows.filter((_, n) => n === openAtIndex).map((r) => (
                            <Card key={r.key} title={`${openAtIndex + 1}. ${r.name.trim() || (r.pickup ? "Pick-up" : "New zone")}${r.pickup ? " · collected from the shop" : ""}${r.active ? "" : " · switched off"}`}
                                action={<button className={btnDanger} onClick={() => remove(r.key)}>Remove</button>}>
                                <div className="grid gap-4 p-5 sm:grid-cols-[2fr_1fr_1fr]">
                                    <Labelled label="Name (shown to buyers)"><input className={inputCls} value={r.name} maxLength={100} onChange={(e) => patch(r.key, { name: e.target.value })} /></Labelled>
                                    <Labelled label="Rate (0 for free)"><input className={inputCls} value={r.rate} inputMode="decimal" onChange={(e) => patch(r.key, { rate: e.target.value })} /></Labelled>
                                    <Labelled label="Currency"><input className={`${inputCls} uppercase`} value={r.currency} maxLength={3} onChange={(e) => patch(r.key, { currency: e.target.value })} /></Labelled>
                                    {!r.pickup && <>
                                        <Labelled label="Countries" hint="2-letter codes, separated by commas: GH, NG. Use * for the rest of the world." className="sm:col-span-1"><input className={`${inputCls} uppercase`} value={r.countries} onChange={(e) => patch(r.key, { countries: e.target.value })} /></Labelled>
                                        <Labelled label="Only these areas (optional)" hint="Words in the buyer’s city or region, e.g. Accra, Tema. Leave empty for the whole country." className="sm:col-span-2"><input className={inputCls} value={r.areas} onChange={(e) => patch(r.key, { areas: e.target.value })} /></Labelled>
                                    </>}
                                    <Labelled label="Note (optional, shown on the shipping page)" className="sm:col-span-3"><input className={inputCls} value={r.note} maxLength={300} onChange={(e) => patch(r.key, { note: e.target.value })} /></Labelled>
                                    <label className="flex items-center gap-2 sm:col-span-3"><input type="checkbox" checked={r.active} onChange={(e) => patch(r.key, { active: e.target.checked })} />Switched on</label>
                                </div>
                                {problems.get(r.key) && <p role="alert" className="m-0 border-t border-[var(--a-border-soft)] px-5 py-3 text-[12px] text-red-700">{problems.get(r.key)}</p>}
                            </Card>
                        ))}
                        {openAtIndex !== null && <p className="m-0 text-[12px] text-black/50">Changes stay on this page until you press <b>Save shipping</b>. To change the order zones are tried in, go back to the list.</p>}
                    </>
                )}
            </div>
        </div>
    );
}

/** Try an address against the zones as they are on screen (saved or not) to see what it would be charged. */
function Checker({ rows }: { rows: Row[] }) {
    const [country, setCountry] = useState("GH");
    const [city, setCity] = useState("");
    const [region, setRegion] = useState("");
    const zones = rows.filter((r) => !problem(r, rows)).map(toZone);
    const hit = matchZone(zones, country, city, region);
    const any = zones.some((z) => z.active && !z.pickup);
    return (
        <Card title="Check an address">
            <div className="grid gap-4 p-5 sm:grid-cols-3">
                <Labelled label="Country code"><input className={`${inputCls} uppercase`} value={country} maxLength={2} onChange={(e) => setCountry(e.target.value)} /></Labelled>
                <Labelled label="City"><input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} /></Labelled>
                <Labelled label="Region"><input className={inputCls} value={region} onChange={(e) => setRegion(e.target.value)} /></Labelled>
            </div>
            <p className="m-0 border-t border-[var(--a-border-soft)] px-5 py-3 text-[13px]">
                {!any ? "No delivery zone is on, so the older per-product rates would apply."
                    : hit ? <>Charged <b>{hit.name}</b>: {hit.rate === 0 ? "free" : `${hit.rate} ${hit.currency}`}.</>
                        : <span className="text-red-700">No zone fits this address, so it couldn’t check out.</span>}
            </p>
        </Card>
    );
}
