// global imports
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, Route, Routes, useParams, useSearchParams } from "react-router-dom";

// local imports
import {
    UnauthorizedError,
    adjustStock,
    downloadStockCsv,
    fetchAllStock,
    fetchStockMovements,
    setStockThreshold,
    withRetry,
} from "../api";
import { useAdminData } from "../data";
import { usePaged } from "../hooks";
import { ADMIN } from "../model";
import { Card, Drawer, Empty, FilterField, Notice, PageHead, Pagination, Stat, StatePill, Tabs, Td, Th, btn, btnSolid, fmtDateTime, inputBare, inputCls, linkBtn } from "../ui";
import type { AdminStockMovement, AdminStockRow, StockReason, StockStatus } from "../types";

const BASE = `${ADMIN}/inventory`;

const STATUS_LABEL: Record<StockStatus, string> = { UNTRACKED: "Not tracked", IN_STOCK: "In stock", LOW: "Low", OUT: "Sold out" };
const STATUS_COLOR: Record<StockStatus, string> = {
    UNTRACKED: "var(--a-st-ref)", IN_STOCK: "var(--a-st-done)", LOW: "var(--a-st-pay)", OUT: "var(--a-st-can)",
};
const REASON_LABEL: Record<string, string> = {
    SALE: "Sale", CANCELLATION: "Order cancelled", RESTOCK: "Restock", MANUAL_ADJUSTMENT: "Manual adjustment", RETURN: "Return",
};

const imageSrc = (image: string | null) => (image && (image.startsWith("/") || image.startsWith("http")) ? image : null);
const describe = (r: AdminStockRow) => [r.colour, r.size && `Size ${r.size}`].filter(Boolean).join(" · ") || r.variantName || r.sku;
const sizeOrder = (a: AdminStockRow, b: AdminStockRow) => {
    const x = parseFloat(a.size ?? ""), y = parseFloat(b.size ?? "");
    return Number.isFinite(x) && Number.isFinite(y) ? x - y : String(a.size).localeCompare(String(b.size));
};

// ------------------------------------------------------------------ data

interface Product {
    name: string;
    image: string | null;
    rows: AdminStockRow[];
    out: number;
    low: number;
    untracked: number;
    /** Units on hand across the tracked variants. */
    units: number;
    tracked: number;
}

function groupByProduct(rows: AdminStockRow[]): Product[] {
    const map = new Map<string, Product>();
    for (const r of rows) {
        const name = r.productName ?? "Unnamed product";
        const p = map.get(name) ?? { name, image: null, rows: [], out: 0, low: 0, untracked: 0, units: 0, tracked: 0 };
        p.rows.push(r);
        p.image = p.image ?? imageSrc(r.image);
        if (r.status === "OUT") p.out++;
        if (r.status === "LOW") p.low++;
        if (r.status === "UNTRACKED") p.untracked++;
        else {
            p.tracked++;
            p.units += Math.max(0, r.onHand ?? 0);
        }
        map.set(name, p);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

interface Stock {
    rows: AdminStockRow[];
    loading: boolean;
    retrying: number;
    error: string | null;
    reload: () => void;
    replaceRow: (row: AdminStockRow) => void;
}

/** Every variant, loaded once and shared by the product list and the product page, so moving between them is instant. */
function useStock(): Stock {
    const { token, unauthorized } = useAdminData();
    const [rows, setRows] = useState<AdminStockRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [retrying, setRetrying] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const generation = useRef(0);

    const reload = useCallback(() => {
        const mine = ++generation.current;
        const live = () => mine === generation.current;
        setLoading(true);
        setError(null);
        withRetry(() => fetchAllStock(token), (attempt) => live() && setRetrying(attempt), live)
            .then((all) => live() && setRows(all))
            .catch((err) => {
                if (err instanceof UnauthorizedError) return unauthorized();
                if (live()) setError((err as Error).message);
            })
            .finally(() => {
                if (live()) {
                    setLoading(false);
                    setRetrying(0);
                }
            });
    }, [token, unauthorized]);

    useEffect(() => {
        reload();
        return () => { generation.current++; };
    }, [reload]);

    const replaceRow = useCallback((next: AdminStockRow) => setRows((cur) => cur.map((r) => (r.sku === next.sku ? next : r))), []);
    return { rows, loading, retrying, error, reload, replaceRow };
}

// ------------------------------------------------------------------ pieces

function Thumb({ src, tall, mini }: { src: string | null; tall?: boolean; mini?: boolean }) {
    const size = tall ? "h-16 w-12" : mini ? "h-6 w-5" : "h-11 w-9";
    return src
        ? <img src={src} alt="" loading="lazy" className={`${size} shrink-0 bg-[var(--a-subtle)] object-cover`} />
        : <span aria-hidden className={`block ${size} shrink-0 bg-[var(--a-subtle)]`} />;
}

/** A small count with a colour: nothing is drawn for zero, so a healthy product stays quiet. */
function Chip({ n, label, color }: { n: number; label: string; color: string }) {
    if (!n) return null;
    return <StatePill label={`${n} ${label}`} color={color} />;
}

/** The low-stock level, edited in place: click the number, Enter saves, Escape cancels. */
function ThresholdCell({ row, onSave }: { row: AdminStockRow; onSave: (sku: string, value: number) => Promise<void> }) {
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (row.status === "UNTRACKED") return <span className="text-black/35">—</span>;

    async function save() {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 0) return setError("Whole number, 0 or more");
        if (n === row.lowStockThreshold) return setEditing(false);
        setBusy(true);
        setError(null);
        try {
            await onSave(row.sku, n);
            setEditing(false);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    if (!editing) {
        return (
            <button className={linkBtn} title="Change the low-stock level" onClick={() => { setValue(String(row.lowStockThreshold ?? 0)); setError(null); setEditing(true); }}>
                {row.lowStockThreshold ? row.lowStockThreshold : "Not set"}
            </button>
        );
    }
    return (
        <span className="inline-flex flex-col gap-1">
            <input
                autoFocus
                inputMode="numeric"
                value={value}
                disabled={busy}
                aria-label={`Low-stock level for ${row.sku}`}
                onChange={(e) => setValue(e.target.value)}
                onBlur={() => { if (!busy) void save(); }}
                onKeyDown={(e) => {
                    if (e.key === "Enter") void save();
                    if (e.key === "Escape") setEditing(false);
                }}
                className={`${inputBare} w-[84px]`}
            />
            {error && <span className="text-[11.5px] text-red-700">{error}</span>}
        </span>
    );
}

type Mode = StockReason | "STOCKTAKE";

/** Add or remove units, or set the counted total. The server refuses to go below zero. */
function AdjustModal({ row, onClose, onDone }: { row: AdminStockRow; onClose: () => void; onDone: (row: AdminStockRow) => void }) {
    const { token, unauthorized } = useAdminData();
    const tracked = row.status !== "UNTRACKED";
    const [reason, setReason] = useState<Mode>("RESTOCK");
    const [direction, setDirection] = useState<"add" | "remove">("add");
    const [units, setUnits] = useState("");
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const stocktake = reason === "STOCKTAKE";
    const removing = reason === "MANUAL_ADJUSTMENT" && direction === "remove";
    const n = Number(units);
    // An opening count of 0 is allowed: a size we carry but have none of starts tracked at zero, so it shows as sold out.
    const openingZero = !tracked && reason === "RESTOCK" && n === 0;
    const valid = Number.isInteger(n) && (stocktake ? n >= 0 : n > 0 || openingZero) && units.trim() !== "";
    const change = stocktake ? n - (row.onHand ?? 0) : removing ? -n : n;
    const after = stocktake ? n : row.onHand === null ? (removing ? null : n) : row.onHand + change;
    const problem = units.trim() !== "" && !valid
        ? stocktake ? "Enter the counted total, a whole number from 0." : tracked ? "Enter a whole number of units, above zero." : "Enter the opening count, a whole number from 0."
        : removing && !tracked ? "Enter an opening count first; there is nothing to remove."
        : removing && valid && row.onHand !== null && n > row.onHand ? `Only ${row.onHand} in stock, so ${n} can't be removed.`
        : stocktake && valid && change === 0 && tracked ? "That is the same as the current count."
        : null;
    const needsNote = reason === "MANUAL_ADJUSTMENT" && !note.trim();

    async function submit(e: FormEvent) {
        e.preventDefault();
        if (!valid || problem || needsNote || busy) return;
        setBusy(true);
        setError(null);
        try {
            const updated = await adjustStock(token, row.sku, {
                change,
                reason: stocktake ? "MANUAL_ADJUSTMENT" : reason,
                note: note.trim() || (stocktake ? `Stock take: counted ${n}` : undefined),
            });
            onDone(updated);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
            setBusy(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 px-4" onClick={onClose}>
            <form onSubmit={submit} noValidate onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Adjust stock" className="flex w-full max-w-md flex-col gap-4 bg-[var(--a-surface-alt)] p-6">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2 className="m-0 text-[17px] font-semibold">{tracked ? "Adjust stock" : "Set opening count"}</h2>
                        <p className="m-0 mt-1 text-[12.5px] text-black/55">{row.productName} · {describe(row)} · {row.sku}</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close" className="a-x">×</button>
                </div>

                {!tracked && <Notice tone="warn">This variant isn&apos;t tracked, so it sells without limit. Entering a number starts tracking it, and it will be sold out at zero. Enter 0 if we carry this size but have none right now.</Notice>}
                <p className="m-0 text-[13px]">On hand now: <strong>{row.onHand ?? "not tracked"}</strong></p>

                <FilterField label="What happened">
                    <select value={reason} onChange={(e) => { setReason(e.target.value as Mode); setDirection("add"); }} className={inputCls}>
                        <option value="RESTOCK">{tracked ? "Restock (units arrived)" : "Opening count / restock"}</option>
                        <option value="RETURN">Return (units came back)</option>
                        <option value="MANUAL_ADJUSTMENT">Manual adjustment (damage, loss, correction)</option>
                        {tracked && <option value="STOCKTAKE">Stock take (I counted the total)</option>}
                    </select>
                </FilterField>

                {reason === "MANUAL_ADJUSTMENT" && tracked && (
                    <div role="radiogroup" aria-label="Direction" className="flex gap-2">
                        {(["add", "remove"] as const).map((d) => (
                            <button key={d} type="button" role="radio" aria-checked={direction === d} onClick={() => setDirection(d)} className={direction === d ? btnSolid : btn}>
                                {d === "add" ? "Add units" : "Remove units"}
                            </button>
                        ))}
                    </div>
                )}

                <FilterField label={stocktake ? "Counted total" : "Units"}>
                    <input autoFocus inputMode="numeric" value={units} onChange={(e) => setUnits(e.target.value)} placeholder={stocktake ? "e.g. 24" : "e.g. 12"} aria-invalid={Boolean(problem)} className={inputCls} />
                </FilterField>
                <FilterField label={reason === "MANUAL_ADJUSTMENT" ? "Note (required)" : "Note (optional)"}>
                    <input value={note} maxLength={250} onChange={(e) => setNote(e.target.value)} placeholder={reason === "MANUAL_ADJUSTMENT" ? "Why is the count changing?" : "e.g. Supplier delivery"} className={inputCls} />
                </FilterField>

                {valid && !problem && after !== null && (
                    <p className="m-0 text-[12.5px] text-black/55">
                        After this: <strong className="text-black">{after}</strong> on hand
                        {stocktake && <> ({change > 0 ? `+${change}` : change})</>}
                    </p>
                )}
                {problem && <Notice tone="error">{problem}</Notice>}
                {error && <Notice tone="error">{error}</Notice>}

                <div className="flex justify-end gap-3 pt-1">
                    <button type="button" className={btn} onClick={onClose}>Cancel</button>
                    <button className={btnSolid} disabled={!valid || Boolean(problem) || needsNote || busy}>{busy ? "Saving…" : "Save"}</button>
                </div>
            </form>
        </div>
    );
}

/** Every change to one variant's stock, newest first. */
function HistoryDrawer({ row, onClose }: { row: AdminStockRow | null; onClose: () => void }) {
    const { token, unauthorized } = useAdminData();
    const [moves, setMoves] = useState<AdminStockMovement[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!row) return;
        let live = true;
        setMoves(null);
        setError(null);
        fetchStockMovements(token, row.sku)
            .then((m) => live && setMoves(m))
            .catch((err) => {
                if (err instanceof UnauthorizedError) return unauthorized();
                if (live) setError((err as Error).message);
            });
        return () => { live = false; };
    }, [row, token, unauthorized]);

    return (
        <Drawer open={Boolean(row)} onClose={onClose} title={row ? `Stock history · ${row.sku}` : "Stock history"}>
            {row && <p className="m-0 mb-5 text-[13px] text-black/60">{row.productName} · {describe(row)}</p>}
            {error && <Notice tone="error">Couldn’t load the history: {error}</Notice>}
            {!error && moves === null && <Empty>Loading…</Empty>}
            {moves && moves.length === 0 && <Empty>No stock changes recorded yet.</Empty>}
            {moves && moves.length > 0 && (
                <ul className="m-0 list-none divide-y divide-[var(--a-border-soft)] p-0">
                    {moves.map((m) => (
                        <li key={m.id} className="flex items-start justify-between gap-4 py-3">
                            <div className="min-w-0">
                                <p className="m-0 text-[13px] font-medium">{REASON_LABEL[m.reason] ?? m.reason}{m.orderNumber && ` · ${m.orderNumber}`}</p>
                                {m.note && <p className="m-0 mt-0.5 text-[12.5px] text-black/60">{m.note}</p>}
                                <p className="m-0 mt-0.5 text-[11.5px] text-black/45">{fmtDateTime(m.occurredAt)}{m.by && ` · ${m.by}`}</p>
                            </div>
                            <span className={`shrink-0 text-[14px] font-semibold tabular-nums ${m.change < 0 ? "text-red-700" : "text-[var(--a-st-done)]"}`}>
                                {m.change > 0 ? `+${m.change}` : m.change}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </Drawer>
    );
}

function LoadNotices({ stock }: { stock: Stock }) {
    return (
        <>
            {stock.retrying > 0 && <div className="mb-5"><Notice>The server is still warming up. Trying again (attempt {stock.retrying + 1})…</Notice></div>}
            {stock.error && <div className="mb-5"><Notice tone="error">Couldn’t load stock: {stock.error} <button className={linkBtn} onClick={stock.reload}>Try again</button></Notice></div>}
        </>
    );
}

// ------------------------------------------------------------------ the product list

type Filter = "all" | "low" | "out" | "untracked";

function ProductList({ stock }: { stock: Stock }) {
    const { token, unauthorized } = useAdminData();
    const [filter, setFilter] = useState<Filter>("all");
    const [search, setSearch] = useState("");
    const [exporting, setExporting] = useState(false);
    const [exportError, setExportError] = useState<string | null>(null);

    const products = useMemo(() => groupByProduct(stock.rows), [stock.rows]);
    const totals = useMemo(() => ({
        products: products.length,
        variants: stock.rows.length,
        out: stock.rows.filter((r) => r.status === "OUT").length,
        low: stock.rows.filter((r) => r.status === "LOW").length,
        untracked: stock.rows.filter((r) => r.status === "UNTRACKED").length,
        outOfSync: stock.rows.filter((r) => !r.ledgerInSync).length,
    }), [products, stock.rows]);

    const shown = useMemo(() => {
        const needle = search.trim().toLowerCase();
        return products.filter((p) =>
            (filter === "all" || (filter === "low" ? p.low > 0 : filter === "out" ? p.out > 0 : p.untracked > 0))
            && (!needle || p.name.toLowerCase().includes(needle)
                || p.rows.some((r) => `${r.sku} ${r.colour ?? ""}`.toLowerCase().includes(needle))));
    }, [products, filter, search]);

    const paged = usePaged(shown, JSON.stringify([filter, search]));

    async function exportCsv() {
        setExporting(true);
        setExportError(null);
        try {
            await downloadStockCsv(token);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setExportError((err as Error).message);
        } finally {
            setExporting(false);
        }
    }

    const count = (f: Filter) => products.filter((p) => (f === "all" ? true : f === "low" ? p.low > 0 : f === "out" ? p.out > 0 : p.untracked > 0)).length;

    return (
        <>
            <PageHead title="Inventory" subtitle="Stock by product — open one to manage its colours and sizes">
                <button className={btn} onClick={() => void exportCsv()} disabled={exporting}>{exporting ? "Exporting…" : "Export CSV"}</button>
            </PageHead>

            <div className="mb-5">
                <Notice>
                    Stock is counted per size and colour. A variant with no number entered is <strong>not tracked</strong> and sells without limit;
                    enter a count to start tracking it, and it shows as sold out at zero. Paid orders take stock down and cancelling puts it back.
                </Notice>
            </div>
            <LoadNotices stock={stock} />
            {exportError && <div className="mb-5"><Notice tone="error">{exportError}</Notice></div>}
            {totals.outOfSync > 0 && (
                <div className="mb-5"><Notice tone="warn">{totals.outOfSync} variant{totals.outOfSync === 1 ? "" : "s"} no longer match their history. This can happen when stock is changed outside this screen. Open the product, check the history and correct it with an adjustment.</Notice></div>
            )}

            <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Stat label="Products" value={String(totals.products)} hint={`${totals.variants} sizes and colours`} />
                <Stat label="Sold out" value={String(totals.out)} hint="variants" />
                <Stat label="Low" value={String(totals.low)} hint="variants at or under their level" />
                <Stat label="Not tracked" value={String(totals.untracked)} hint="variants selling without limit" />
            </div>

            <div className="mb-5">
                <Tabs<Filter>
                    value={filter}
                    onChange={setFilter}
                    items={[
                        { id: "all", label: "All products", count: count("all") },
                        { id: "low", label: "Low", count: count("low") },
                        { id: "out", label: "Sold out", count: count("out") },
                        { id: "untracked", label: "Not tracked", count: count("untracked") },
                    ]}
                />
            </div>
            <div className="mb-5 flex flex-wrap items-end gap-3">
                <FilterField label="Search"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Product, colour or SKU" className={`${inputBare} w-[240px]`} /></FilterField>
                {(search || filter !== "all") && <button onClick={() => { setSearch(""); setFilter("all"); }} className={`${linkBtn} pb-2`}>Clear filters</button>}
            </div>

            <Card flush>
                {shown.length ? (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] border-collapse">
                            <thead><tr><Th>Product</Th><Th right>Variants</Th><Th right>Units on hand</Th><Th>Needs attention</Th><Th /></tr></thead>
                            <tbody>{paged.rows.map((p) => (
                                <tr key={p.name} className="border-t border-[var(--a-border-soft)] hover:bg-[var(--a-subtle)]">
                                    <Td>
                                        <Link to={`${BASE}/${encodeURIComponent(p.name)}`} className="flex items-center gap-3 text-inherit no-underline">
                                            <Thumb src={p.image} />
                                            <span className="font-medium">{p.name}</span>
                                        </Link>
                                    </Td>
                                    <Td right className="tabular-nums">{p.rows.length}</Td>
                                    <Td right className="tabular-nums">
                                        {p.tracked ? p.units : <span className="text-black/40">Not tracked</span>}
                                        {p.tracked > 0 && p.untracked > 0 && <span className="block text-[11.5px] text-black/45">{p.tracked} of {p.rows.length} tracked</span>}
                                    </Td>
                                    <Td>
                                        <span className="inline-flex flex-wrap gap-1.5">
                                            <Chip n={p.out} label="sold out" color={STATUS_COLOR.OUT} />
                                            <Chip n={p.low} label="low" color={STATUS_COLOR.LOW} />
                                            <Chip n={p.untracked} label="not tracked" color={STATUS_COLOR.UNTRACKED} />
                                            {!p.out && !p.low && !p.untracked && <span className="text-[12.5px] text-black/40">All good</span>}
                                        </span>
                                    </Td>
                                    <Td right><Link to={`${BASE}/${encodeURIComponent(p.name)}`} className={linkBtn}>Manage ›</Link></Td>
                                </tr>))}</tbody>
                        </table>
                        <Pagination p={paged} />
                    </div>
                ) : (
                    <Empty>{stock.loading ? "Loading…" : stock.error ? "Stock couldn’t be loaded." : search || filter !== "all" ? "No products match." : "No products yet."}</Empty>
                )}
            </Card>
        </>
    );
}

// ------------------------------------------------------------------ one product

type BulkMode = "add" | "set" | "level";

interface BulkOutcome {
    done: number;
    skipped: number;
    failed: { sku: string; message: string }[];
}

/**
 * Apply one change to every ticked variant. There is no bulk endpoint, so it goes one variant at a time
 * and reports each failure by name; a stock change is never retried, so nothing is applied twice.
 */
function BulkModal({ rows, onClose, onRow }: { rows: AdminStockRow[]; onClose: () => void; onRow: (row: AdminStockRow) => void }) {
    const { token, unauthorized } = useAdminData();
    const [mode, setMode] = useState<BulkMode>("add");
    const [units, setUnits] = useState("");
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState(0);
    const [outcome, setOutcome] = useState<BulkOutcome | null>(null);

    const n = Number(units);
    const valid = units.trim() !== "" && Number.isInteger(n) && (mode === "add" ? n > 0 : n >= 0);

    // What would happen to each row, so the preview and the run use the same rules.
    const plan = rows.map((r) => {
        if (mode === "add") return { row: r, skip: null as string | null, change: n };
        if (mode === "set") {
            const change = n - (r.onHand ?? 0);
            return { row: r, skip: change === 0 && r.onHand !== null ? "Already that count" : null, change };
        }
        return { row: r, skip: r.status === "UNTRACKED" ? "Not tracked yet" : r.lowStockThreshold === n ? "Already that level" : null, change: 0 };
    });
    const todo = plan.filter((p) => !p.skip);
    const untrackedStarting = mode !== "level" ? todo.filter((p) => p.row.status === "UNTRACKED").length : 0;

    async function run(e: FormEvent) {
        e.preventDefault();
        if (!valid || !todo.length || busy) return;
        setBusy(true);
        setProgress(0);
        const result: BulkOutcome = { done: 0, skipped: plan.length - todo.length, failed: [] };
        for (const p of todo) {
            try {
                const updated = mode === "level"
                    ? await setStockThreshold(token, p.row.sku, n)
                    : await adjustStock(token, p.row.sku, {
                        change: p.change,
                        reason: mode === "add" ? "RESTOCK" : p.row.status === "UNTRACKED" ? "RESTOCK" : "MANUAL_ADJUSTMENT",
                        note: note.trim() || (mode === "set" ? `Stock take: counted ${n}` : undefined),
                    });
                onRow(updated);
                result.done++;
            } catch (err) {
                if (err instanceof UnauthorizedError) return unauthorized();
                result.failed.push({ sku: p.row.sku, message: (err as Error).message });
            }
            setProgress((v) => v + 1);
        }
        setBusy(false);
        setOutcome(result);
    }

    const finished = outcome !== null;
    return (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 px-4" onClick={() => { if (!busy) onClose(); }}>
            <form onSubmit={run} noValidate onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Apply to selected" className="flex max-h-[92vh] w-full max-w-md flex-col gap-4 overflow-y-auto bg-[var(--a-surface-alt)] p-6">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2 className="m-0 text-[17px] font-semibold">Apply to {rows.length} selected</h2>
                        <p className="m-0 mt-1 text-[12.5px] text-black/55">{rows.map((r) => [r.colour, r.size].filter(Boolean).join(" ")).slice(0, 6).join(", ")}{rows.length > 6 && ` and ${rows.length - 6} more`}</p>
                    </div>
                    <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="a-x">×</button>
                </div>

                {!finished && (
                    <>
                        <FilterField label="What to do">
                            <select value={mode} onChange={(e) => setMode(e.target.value as BulkMode)} disabled={busy} className={inputCls}>
                                <option value="add">Add units to each (restock)</option>
                                <option value="set">Set each to a counted total</option>
                                <option value="level">Set the low-stock level</option>
                            </select>
                        </FilterField>
                        <FilterField label={mode === "add" ? "Units to add to each" : mode === "set" ? "Total for each" : "Low-stock level for each"}>
                            <input autoFocus inputMode="numeric" value={units} disabled={busy} onChange={(e) => setUnits(e.target.value)} placeholder="e.g. 10" aria-invalid={units.trim() !== "" && !valid} className={inputCls} />
                        </FilterField>
                        {mode !== "level" && (
                            <FilterField label="Note (optional)">
                                <input value={note} maxLength={250} disabled={busy} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Supplier delivery" className={inputCls} />
                            </FilterField>
                        )}
                        {valid && (
                            <p className="m-0 text-[12.5px] text-black/60">
                                Will change <strong className="text-black">{todo.length}</strong> of {plan.length}.
                                {plan.length - todo.length > 0 && <> {plan.length - todo.length} left alone: {[...new Set(plan.filter((p) => p.skip).map((p) => p.skip))].join("; ")}.</>}
                            </p>
                        )}
                        {untrackedStarting > 0 && <Notice tone="warn">{untrackedStarting} not-tracked variant{untrackedStarting === 1 ? "" : "s"} will start being tracked, so {untrackedStarting === 1 ? "it" : "they"} will sell out when {untrackedStarting === 1 ? "it reaches" : "they reach"} zero.</Notice>}
                        {busy && <p className="m-0 text-[12.5px] text-black/60" role="status">Updating… {progress} of {todo.length}</p>}
                        <div className="flex justify-end gap-3 pt-1">
                            <button type="button" className={btn} onClick={onClose} disabled={busy}>Cancel</button>
                            <button className={btnSolid} disabled={!valid || !todo.length || busy}>{busy ? "Applying…" : `Apply to ${todo.length || rows.length}`}</button>
                        </div>
                    </>
                )}

                {finished && (
                    <>
                        <Notice tone={outcome.failed.length ? "warn" : "info"}>
                            Updated {outcome.done} variant{outcome.done === 1 ? "" : "s"}
                            {outcome.skipped > 0 && `, left ${outcome.skipped} alone`}
                            {outcome.failed.length > 0 && `, ${outcome.failed.length} failed`}.
                        </Notice>
                        {outcome.failed.length > 0 && (
                            <ul className="m-0 list-none space-y-1 p-0 text-[12.5px] text-red-700">
                                {outcome.failed.map((f) => <li key={f.sku}>{f.sku}: {f.message}</li>)}
                            </ul>
                        )}
                        <div className="flex justify-end pt-1"><button type="button" className={btnSolid} onClick={onClose}>Done</button></div>
                    </>
                )}
            </form>
        </div>
    );
}

function ProductStock({ stock }: { stock: Stock }) {
    const { name = "" } = useParams();
    const product = useMemo(() => groupByProduct(stock.rows).find((p) => p.name === name) ?? null, [stock.rows, name]);
    if (!product) {
        return (
            <>
                <Link to={BASE} className={`${linkBtn} mb-4 inline-block`}>‹ All products</Link>
                <LoadNotices stock={stock} />
                <Card><Empty>{stock.loading ? "Loading…" : `No product called “${name}”.`}</Empty></Card>
            </>
        );
    }
    return <ProductView stock={stock} product={product} />;
}

/** One product's colours and sizes. The hooks live here so the page can show "not found" without breaking their order. */
function ProductView({ stock, product }: { stock: Stock; product: Product }) {
    const { token, unauthorized } = useAdminData();
    const [adjusting, setAdjusting] = useState<AdminStockRow | null>(null);
    const [history, setHistory] = useState<AdminStockRow | null>(null);
    const [bulk, setBulk] = useState(false);
    const [picked, setPicked] = useState<Set<string>>(new Set());
    const [params, setParams] = useSearchParams();

    async function saveThreshold(sku: string, value: number) {
        try {
            stock.replaceRow(await setStockThreshold(token, sku, value));
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            throw err;
        }
    }

    const back = <Link to={BASE} className={`${linkBtn} mb-4 inline-block`}>‹ All products</Link>;

    // Colours in the order they first appear; rows sorted by colour, then size smallest to largest.
    const colours: { colour: string; image: string | null; rows: AdminStockRow[] }[] = [];
    for (const r of product.rows) {
        const key = r.colour ?? "One colour";
        let group = colours.find((c) => c.colour === key);
        if (!group) colours.push((group = { colour: key, image: null, rows: [] }));
        group.rows.push(r);
        group.image = group.image ?? imageSrc(r.image);
    }
    colours.forEach((c) => c.rows.sort(sizeOrder));

    // One colour at a time, or all of them in a single table. Kept in the address, so a refresh or a
    // shared link lands on the same view. An unknown or missing choice falls back to the first colour.
    const wanted = params.get("colour");
    const showAll = wanted === "all" || colours.length === 1;
    const current = colours.find((c) => c.colour === wanted) ?? colours[0];
    const visibleRows = showAll ? colours.flatMap((c) => c.rows) : current.rows;
    const paged = usePaged(visibleRows, showAll ? "all" : current.colour);
    const choose = (colour: string) => { setPicked(new Set()); setParams(colour === colours[0]?.colour ? {} : { colour }, { replace: true }); };
    const attention = (rows: AdminStockRow[]) => rows.some((r) => r.status === "OUT" || r.status === "LOW");
    const showColourColumn = showAll && colours.length > 1;

    // Only rows that are on screen count as selected, so switching colour can't apply to something hidden.
    const selected = visibleRows.filter((r) => picked.has(r.sku));
    const toggle = (sku: string) => setPicked((cur) => { const next = new Set(cur); if (next.has(sku)) next.delete(sku); else next.add(sku); return next; });
    // The header box ticks the rows on this page; "Select all" in the bar reaches the other pages.
    const pageRows = paged.rows;
    const pageTicked = pageRows.length > 0 && pageRows.every((r) => picked.has(r.sku));
    const togglePage = () => setPicked((cur) => {
        const next = new Set(cur);
        for (const r of pageRows) { if (pageTicked) next.delete(r.sku); else next.add(r.sku); }
        return next;
    });

    return (
        <>
            {back}
            <div className="mb-6 flex items-center gap-4">
                <Thumb src={product.image} tall />
                <div>
                    <h1 className="m-0 text-[22px] font-semibold tracking-tight">{product.name}</h1>
                    <p className="m-0 mt-1 text-[13px] text-black/55">
                        {product.rows.length} variants · {product.tracked ? `${product.units} units on hand` : "not tracked yet"}
                    </p>
                    <span className="mt-2 inline-flex flex-wrap gap-1.5">
                        <Chip n={product.out} label="sold out" color={STATUS_COLOR.OUT} />
                        <Chip n={product.low} label="low" color={STATUS_COLOR.LOW} />
                        <Chip n={product.untracked} label="not tracked" color={STATUS_COLOR.UNTRACKED} />
                    </span>
                </div>
            </div>
            <LoadNotices stock={stock} />
            {product.untracked > 0 && (
                <div className="mb-5"><Notice>{product.untracked} variant{product.untracked === 1 ? " is" : "s are"} not tracked and sell without limit. Use <strong>Set count</strong> on one, or tick several and use <strong>Apply to selected</strong>.</Notice></div>
            )}

            {colours.length > 1 && (
                <div role="tablist" aria-label="Colour" className="mb-5 flex flex-wrap gap-2">
                    {colours.map((c) => {
                        const active = !showAll && c.colour === current.colour;
                        const units = c.rows.reduce((n, r) => n + Math.max(0, r.onHand ?? 0), 0);
                        return (
                            <button key={c.colour} role="tab" aria-selected={active} onClick={() => choose(c.colour)} className={active ? btnSolid : btn}>
                                <span className="flex items-center gap-2.5">
                                    <Thumb src={c.image} mini />
                                    <span>{c.colour}</span>
                                    <span className={`text-[11.5px] ${active ? "opacity-70" : "text-black/45"}`}>{c.rows.every((r) => r.onHand === null) ? "not tracked" : `${units} in stock`}</span>
                                    {attention(c.rows) && <span aria-label="Needs attention" title="Has sizes that are low or sold out" className="h-2 w-2 rounded-full" style={{ background: "var(--a-st-pay)" }} />}
                                </span>
                            </button>
                        );
                    })}
                    <button role="tab" aria-selected={showAll} onClick={() => { setPicked(new Set()); setParams({ colour: "all" }, { replace: true }); }} className={showAll ? btnSolid : btn}>All colours</button>
                </div>
            )}

            {selected.length > 0 && (
                <div role="region" aria-label="Selection" className="mb-4 flex flex-wrap items-center gap-4 border border-[var(--a-border)] bg-[var(--a-subtle)] px-4 py-3">
                    <span className="text-[13px] font-medium">{selected.length} selected</span>
                    <button className={btnSolid} onClick={() => setBulk(true)}>Apply to selected</button>
                    {selected.length < visibleRows.length && (
                        <button className={linkBtn} onClick={() => setPicked(new Set(visibleRows.map((r) => r.sku)))}>Select all {visibleRows.length}</button>
                    )}
                    <button className={linkBtn} onClick={() => setPicked(new Set())}>Clear</button>
                </div>
            )}

            <Card flush title={showAll ? (colours.length > 1 ? "All colours" : colours[0].colour) : current.colour}>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] border-collapse">
                        <thead><tr>
                            <Th><input type="checkbox" checked={pageTicked} onChange={togglePage} aria-label="Select every variant on this page" /></Th>
                            {showColourColumn && <Th>Colour</Th>}
                            <Th>Size</Th><Th right>On hand</Th><Th right>Low-stock level</Th><Th>Status</Th><Th />
                        </tr></thead>
                        <tbody>{paged.rows.map((r) => (
                            <tr key={r.sku} className={`border-t border-[var(--a-border-soft)] ${picked.has(r.sku) ? "bg-[var(--a-subtle)]" : ""}`}>
                                <Td><input type="checkbox" checked={picked.has(r.sku)} onChange={() => toggle(r.sku)} aria-label={`Select ${describe(r)}`} /></Td>
                                {showColourColumn && <Td>{r.colour ?? "—"}</Td>}
                                <Td>
                                    <span className="font-medium">{r.size ? `Size ${r.size}` : r.variantName}</span>
                                    <span className="block text-[11.5px] text-black/45">{r.sku}{!r.variantActive && " · switched off"}</span>
                                </Td>
                                <Td right className="tabular-nums">
                                    {r.onHand === null ? <span className="text-black/40">Not tracked</span> : r.onHand}
                                    {!r.ledgerInSync && <span title="Doesn't match its history" className="ml-1 text-[var(--a-st-pay)]" aria-label="Doesn't match its history">⚠</span>}
                                </Td>
                                <Td right><ThresholdCell row={r} onSave={saveThreshold} /></Td>
                                <Td><StatePill label={STATUS_LABEL[r.status]} color={STATUS_COLOR[r.status]} /></Td>
                                <Td right>
                                    <span className="inline-flex items-center gap-4">
                                        <button className={btn} onClick={() => setAdjusting(r)}>{r.status === "UNTRACKED" ? "Set count" : "Adjust"}</button>
                                        <button className={linkBtn} onClick={() => setHistory(r)}>History</button>
                                    </span>
                                </Td>
                            </tr>))}</tbody>
                    </table>
                </div>
                <Pagination p={paged} />
            </Card>

            {adjusting && (
                <AdjustModal
                    row={adjusting}
                    onClose={() => setAdjusting(null)}
                    onDone={(next) => { stock.replaceRow(next); setAdjusting(null); }}
                />
            )}
            {bulk && <BulkModal rows={selected} onClose={() => { setBulk(false); setPicked(new Set()); }} onRow={stock.replaceRow} />}
            <HistoryDrawer row={history} onClose={() => setHistory(null)} />
        </>
    );
}

export function Inventory() {
    const stock = useStock();
    return (
        <Routes>
            <Route index element={<ProductList stock={stock} />} />
            <Route path=":name" element={<ProductStock stock={stock} />} />
        </Routes>
    );
}
