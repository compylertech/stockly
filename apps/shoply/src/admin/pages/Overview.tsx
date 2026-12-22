// global imports
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

// local imports
import { formatMoney } from "../shared";
import { fetchExchangeRates, fetchStockAlerts } from "../api";
import type { ExchangeRate } from "../types";
import { useAdminData } from "../data";
import { ADMIN, STAGES, earns, placedTime, stageOf } from "../model";
import { BRAND, Card, Empty, Icons, PageHead, STAGE_COLOR, STAGE_LABEL, OrderBadge, Stat, Td, Th, fmtDate, inputBare, linkBtn } from "../ui";
import { DataNotices } from "./notices";

const RANGES = [7, 30, 90] as const;
const DAY = 86_400_000;
const dayKey = (t: number) => {
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const pct = (prev: number, cur: number) => (prev === 0 ? null : ((cur - prev) / prev) * 100);

function compactMoney(v: number, currency: string) {
    try {
        return new Intl.NumberFormat("en-US", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(v);
    } catch {
        return String(v);
    }
}

/** Round a maximum up to a 1/2/5 step so the axis ticks land on tidy numbers. */
function niceCeil(max: number) {
    if (max <= 0) return 100;
    const exp = 10 ** Math.floor(Math.log10(max));
    const f = max / exp;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * exp;
}

interface Point { day: string; value: number; orders: number }

/** One series, one colour: a line over a soft fill, recessive grid, hover crosshair with a tooltip. */
function RevenueChart({ points, currency }: { points: Point[]; currency: string }) {
    const gid = useId();
    const box = useRef<HTMLDivElement>(null);
    const [hover, setHover] = useState<number | null>(null);
    const W = 720, H = 250, L = 52, R = 14, T = 14, B = 28;
    const pw = W - L - R, ph = H - T - B;
    const n = points.length;
    const top = niceCeil(Math.max(...points.map((p) => p.value)));
    const x = (i: number) => L + (n === 1 ? pw / 2 : (i / (n - 1)) * pw);
    const y = (v: number) => T + ph * (1 - v / top);
    const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
    const area = `${line} L${x(n - 1).toFixed(1)},${T + ph} L${x(0).toFixed(1)},${T + ph} Z`;
    const ticks = [0, 1, 2, 3, 4].map((k) => (top / 4) * k);
    const labelIdx = [...new Set([0, Math.floor((n - 1) / 2), n - 1])];
    // Over most of a year or more, a day and month alone would not say which year.
    const withYear = n > 300;

    const move = (e: React.MouseEvent) => {
        const r = box.current!.getBoundingClientRect();
        const vx = ((e.clientX - r.left) / r.width) * W;
        setHover(Math.min(n - 1, Math.max(0, Math.round(((vx - L) / pw) * (n - 1)))));
    };
    const hp = hover === null ? null : points[hover];

    return (
        <div ref={box} className="relative" onMouseMove={move} onMouseLeave={() => setHover(null)}>
            <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label="Revenue per day">
                <defs>
                    <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor={BRAND} stopOpacity="0.22" /><stop offset="1" stopColor={BRAND} stopOpacity="0" />
                    </linearGradient>
                </defs>
                {ticks.map((t) => (
                    <g key={t}>
                        <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#000" strokeOpacity={t === 0 ? 0.18 : 0.07} />
                        <text x={L - 8} y={y(t) + 3.5} textAnchor="end" fontSize="10.5" fill="#000" fillOpacity="0.45">{compactMoney(t, currency)}</text>
                    </g>
                ))}
                <path d={area} fill={`url(#${gid})`} />
                <path d={line} fill="none" stroke={BRAND} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {n === 1 && <circle cx={x(0)} cy={y(points[0].value)} r="5" fill={BRAND} />}
                {labelIdx.map((i) => (
                    <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="10.5" fill="#000" fillOpacity="0.45">
                        {new Date(`${points[i].day}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(withYear ? { year: "2-digit" as const } : {}) })}
                    </text>
                ))}
                {hover !== null && hp && (
                    <g>
                        <line x1={x(hover)} x2={x(hover)} y1={T} y2={T + ph} stroke="#000" strokeOpacity="0.2" strokeDasharray="3 3" />
                        <circle cx={x(hover)} cy={y(hp.value)} r="5" fill={BRAND} stroke="#fff" strokeWidth="2" />
                    </g>
                )}
            </svg>
            {hp && hover !== null && (
                <div className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 whitespace-nowrap border border-[var(--a-border)] bg-white px-3 py-2 text-[12px]"
                    style={{ left: `${Math.min(88, Math.max(12, (x(hover) / W) * 100))}%` }}>
                    <p className="m-0 text-black/50">{fmtDate(`${hp.day}T12:00:00`)}</p>
                    <p className="m-0 mt-0.5 text-[14px] font-semibold">{formatMoney(hp.value, currency)}</p>
                    <p className="m-0 text-black/50">{hp.orders} paid {hp.orders === 1 ? "order" : "orders"}</p>
                </div>
            )}
        </div>
    );
}

const ALL = "ALL";

/** Picks which currency the dashboard shows: one of the currencies orders exist in, or everything converted into the main one. */
function CurrencyPicker({ options, value, onChange }: { options: string[]; value: string; onChange: (c: string) => void }) {
    return (
        <div className="inline-flex border border-[var(--a-border)] bg-white p-0.5" role="group" aria-label="Currency">
            {options.map((c) => (
                <button key={c} onClick={() => onChange(c)} className={`a-seg ${c === value ? "is-active" : ""}`}>{c === ALL ? "All" : c}</button>
            ))}
        </div>
    );
}

/** The admin's own first and last day, both included. */
interface Period { from: string; to: string }

/** Longer than this and the daily chart stops being readable (and the loop that builds it grows without end). */
const MAX_DAYS = 1830;

/** Midnight at the start of the first day and at the end of the last, in either order, and how many days that is. */
function periodBounds({ from, to }: Period) {
    const [first, last] = from <= to ? [from, to] : [to, from];
    const end = new Date(`${last}T00:00:00`);
    end.setDate(end.getDate() + 1);
    const days = Math.min(MAX_DAYS, Math.max(1, Math.round((end.getTime() - new Date(`${first}T00:00:00`).getTime()) / DAY)));
    return { start: end.getTime() - days * DAY, end: end.getTime(), days };
}

function RangePicker({ value, onChange, period, onPeriod }: { value: number; onChange: (n: (typeof RANGES)[number]) => void; period: Period | null; onPeriod: (p: Period) => void }) {
    const today = dayKey(Date.now());
    const set = (patch: Partial<Period>) => {
        const next = { ...period!, ...patch };
        // A half-typed or cleared date keeps the last complete one on screen.
        if (next.from && next.to) onPeriod(next);
    };
    return (
        <span className="inline-flex flex-wrap items-center gap-2">
            <span className="inline-flex border border-[var(--a-border)] bg-white p-0.5">
                {RANGES.map((r) => (
                    <button key={r} onClick={() => onChange(r)} className={`a-seg ${!period && r === value ? "is-active" : ""}`}>{r} days</button>
                ))}
                <button onClick={() => onPeriod(period ?? { from: dayKey(Date.now() - 29 * DAY), to: today })} className={`a-seg ${period ? "is-active" : ""}`}>Custom</button>
            </span>
            {period && (
                <span className="inline-flex items-center gap-1.5">
                    <input type="date" aria-label="From date" value={period.from} max={today} onChange={(e) => set({ from: e.target.value })} className={`${inputBare} w-[140px]`} />
                    <span className="text-black/30">–</span>
                    <input type="date" aria-label="To date" value={period.to} max={today} onChange={(e) => set({ to: e.target.value })} className={`${inputBare} w-[140px]`} />
                </span>
            )}
        </span>
    );
}

export function Overview() {
    const { orders, view, links, loading, token } = useAdminData();
    // A glance at stock for the badge below; a failure just means no badge, never an error on the dashboard.
    const [stock, setStock] = useState<{ low: number; out: number } | null>(null);
    useEffect(() => {
        let live = true;
        fetchStockAlerts(token).then((a) => live && setStock(a)).catch(() => undefined);
        return () => { live = false; };
    }, [token]);
    const [picked, setPicked] = useState<(typeof RANGES)[number] | null>(null);
    const [period, setPeriod] = useState<Period | null>(null);
    const [table, setTable] = useState(false);
    // The rates the shop already charges with (saved in the backend); only read here, never changed from the dashboard.
    const [rates, setRates] = useState<ExchangeRate[] | null>(null);
    useEffect(() => {
        let live = true;
        fetchExchangeRates(token).then((r) => live && setRates(r.filter((x) => x.active))).catch(() => live && setRates([]));
        return () => { live = false; };
    }, [token]);
    const [choice, setChoice] = useState<string | null>(null);

    // Orders carry their own currency and a number must never mix two, so the dashboard works in the
    // store's main currency and counts what it leaves out.
    const mainCurrency = useMemo(() => {
        if (view?.currency) return view.currency;
        const tally = new Map<string, number>();
        for (const o of orders) tally.set(o.currency, (tally.get(o.currency) ?? 0) + 1);
        return [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "USD";
    }, [view, orders]);
    const present = useMemo(() => [...new Set(orders.map((o) => o.currency))].sort((a, b) => (a === mainCurrency ? -1 : b === mainCurrency ? 1 : a.localeCompare(b))), [orders, mainCurrency]);
    const options = present.length > 1 ? [...present, ALL] : present;
    /** 1 `from` = this many `to`, from the saved rates (a rate saved the other way round is inverted); null when none is saved. */
    const rate = (from: string, to: string): number | null => {
        if (from === to) return 1;
        const direct = rates?.find((r) => r.from === from && r.to === to);
        if (direct) return direct.rate;
        const back = rates?.find((r) => r.from === to && r.to === from);
        return back ? 1 / back.rate : null;
    };
    // With orders in two currencies and a saved rate for each, start on All so nothing is hidden; otherwise on the main currency.
    const canConvertAll = options.includes(ALL) && rates !== null && present.every((c) => rate(c, mainCurrency) !== null);
    const mode = choice && options.includes(choice) ? choice : canConvertAll ? ALL : mainCurrency;
    // What currency the numbers are shown in: the picked one, or the main one when everything is converted into it.
    const currency = mode === ALL ? mainCurrency : mode;
    const rateTo = (from: string): number | null => rate(from, currency);
    // Until the admin picks a window, show 30 days, or 90 if nothing has been paid in the last 30.
    const range = picked ?? (orders.some((o) => earns(o) && placedTime(o) >= Date.now() - 30 * DAY) ? 30 : 90);
    // In one currency, orders in the others are left out; under All they are converted, and any with no saved rate are left out.
    const inScope = (o: { currency: string }) => (mode === ALL ? rateTo(o.currency) !== null : o.currency === currency);
    const foreign = orders.filter((o) => !inScope(o)).length;
    const missingRates = mode === ALL && rates !== null ? [...new Set(orders.filter((o) => rateTo(o.currency) === null).map((o) => o.currency))] : [];
    const converted = mode === ALL ? present.filter((c) => c !== currency && rateTo(c) !== null) : [];

    /*
     * Definitions (they must reconcile with the Orders page):
     *  - window = orders whose placedAt falls in the last N days, or between the two chosen dates; previous window =
     *    the same number of days before that.
     *  - revenue = sum of grandTotal over window orders that are paid and not cancelled or refunded.
     *  - orders = count placed in the window; paid = those counted for revenue; AOV = revenue / paid.
     *  - deltas = percent change against the previous window; null (no arrow) when that was zero.
     */
    const d = useMemo(() => {
        const now = Date.now();
        const mine = orders.filter(inScope);
        // An order's amounts in the shown currency (the same amount unless All is converting it).
        const conv = (o: { currency: string }, n: number) => n * (rateTo(o.currency) ?? 0);
        const inWindow = (o: { placedAt: string | null }, from: number, to: number) => { const t = placedTime(o); return t >= from && t < to; };
        const paidIn = (from: number, to: number) => mine.filter((o) => earns(o) && inWindow(o, from, to));
        const span = period ? periodBounds(period) : { start: now - range * DAY, end: now + DAY, days: range };
        const before = span.start - span.days * DAY;
        const cur = paidIn(span.start, span.end);
        const prev = paidIn(before, span.start);
        const sum = (xs: typeof cur) => xs.reduce((n, o) => n + conv(o, o.grandTotal), 0);
        const revenue = sum(cur), prevRevenue = sum(prev);
        const placed = mine.filter((o) => inWindow(o, span.start, span.end)).length;
        const prevPlaced = mine.filter((o) => inWindow(o, before, span.start)).length;

        const byDay = new Map<string, Point>();
        const lastDay = period ? span.end - DAY / 2 : now;
        for (let i = span.days - 1; i >= 0; i--) { const k = dayKey(lastDay - i * DAY); byDay.set(k, { day: k, value: 0, orders: 0 }); }
        for (const o of cur) { const p = byDay.get(dayKey(placedTime(o))); if (p) { p.value += conv(o, o.grandTotal); p.orders += 1; } }

        const units = new Map<string, { title: string; qty: number; revenue: number }>();
        for (const o of cur) for (const it of o.items) {
            if (it.sku === "DIRECT-SALE") continue;
            const key = it.name ?? it.sku;
            const u = units.get(key) ?? { title: key, qty: 0, revenue: 0 };
            u.qty += it.quantity; u.revenue += conv(o, it.totalPrice);
            units.set(key, u);
        }
        const statuses = STAGES.map((s) => ({ s, n: mine.filter((o) => stageOf(o) === s).length }));
        const owed = mine.filter((o) => stageOf(o) === "AWAITING_PAYMENT").reduce((n, o) => n + conv(o, o.grandTotal), 0);
        const toFulfil = mine.filter((o) => stageOf(o) === "AWAITING_FULFILMENT");
        const fulfilValue = toFulfil.reduce((n, o) => n + conv(o, o.grandTotal), 0);
        return {
            revenue, placed, paid: cur.length, aov: cur.length ? revenue / cur.length : 0,
            dRevenue: pct(prevRevenue, revenue), dOrders: pct(prevPlaced, placed),
            dAov: pct(prev.length ? prevRevenue / prev.length : 0, cur.length ? revenue / cur.length : 0),
            toFulfil: toFulfil.length, fulfilValue, points: [...byDay.values()], top: [...units.values()].sort((a, b) => b.qty - a.qty).slice(0, 5), statuses, owed,
        };
    }, [orders, range, period, currency, mode, rates]);

    const maxQty = Math.max(...d.top.map((t) => t.qty), 1);
    const total = d.statuses.reduce((n, x) => n + x.n, 0) || 1;
    const subtitle = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    const activeLinks = links.filter((l) => l.active).length;

    return (
        <>
            <PageHead title="Overview" subtitle={subtitle}>
                <span className="inline-flex flex-wrap items-center gap-3">
                    {options.length > 1 && <CurrencyPicker options={options} value={mode} onChange={setChoice} />}
                    <RangePicker value={range} onChange={(r) => { setPicked(r); setPeriod(null); }} period={period} onPeriod={setPeriod} />
                </span>
            </PageHead>
            <DataNotices of={["orders"]} />
            {stock && stock.low + stock.out > 0 && (
                <p className="m-0 mb-5 border border-[var(--a-warn-border)] bg-[var(--a-warn-bg)] px-4 py-3 text-[12.5px] text-[var(--a-warn-ink)]">
                    <strong>Stock:</strong> {stock.out > 0 && `${stock.out} sold out`}{stock.out > 0 && stock.low > 0 && " · "}{stock.low > 0 && `${stock.low} running low`}.{" "}
                    <Link to={`${ADMIN}/inventory`} className={linkBtn}>Open inventory</Link>
                </p>
            )}
            {mode === ALL && converted.length > 0 && (
                <p className="m-0 mb-5 text-[12px] text-black/50">
                    Everything is shown in {currency}. {converted.map((c) => `${c} is converted at 1 ${c} = ${Number((rateTo(c) ?? 0).toFixed(4))} ${currency}`).join("; ")}: the rates the shop charges with
                    (set under Products, Exchange rates). Converted figures are estimates; the money actually received is in the order's own currency.
                </p>
            )}
            {missingRates.length > 0 && (
                <p className="m-0 mb-5 border border-[var(--a-warn-border)] bg-[var(--a-warn-bg)] px-4 py-3 text-[12.5px] text-[var(--a-warn-ink)]">
                    There is no saved rate for {missingRates.join(", ")} to {currency}, so those orders are left out of the figures. Add the rate under Products, Exchange rates.
                </p>
            )}
            {mode !== ALL && foreign > 0 && (
                <p className="m-0 mb-5 text-[12px] text-black/50">{foreign} {foreign === 1 ? "order is" : "orders are"} in another currency and left out of the {currency} figures.{options.includes(ALL) && " Choose All to include them, converted."}</p>
            )}

            {loading && !orders.length ? (
                <Card><Empty>Loading…</Empty></Card>
            ) : !orders.length ? (
                <Card>
                    <Empty>No orders yet. They appear here as customers check out.</Empty>
                </Card>
            ) : (
                <div className="space-y-6">
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Stat label="Revenue" value={formatMoney(d.revenue, currency)} icon={Icons.revenue} delta={d.dRevenue} hint="vs previous period" />
                        <Stat label="Orders" value={String(d.placed)} icon={Icons.bag} delta={d.dOrders} hint={`${d.paid} paid`} />
                        <Stat label="Average order" value={formatMoney(d.aov, currency)} icon={Icons.avg} delta={d.dAov} hint="paid orders" />
                        <Stat label="Active discounts" value={String(activeLinks)} icon={Icons.discounts} hint={`${links.length} links in total`} />
                    </div>

                    <div className="grid gap-6 xl:grid-cols-[1.9fr_1fr]">
                        <Card title="Revenue" action={<button onClick={() => setTable((t) => !t)} className={linkBtn}>{table ? "View chart" : "View as table"}</button>}>
                            {table ? (
                                <div className="max-h-[250px] overflow-y-auto">
                                    <table className="w-full border-collapse"><tbody>
                                        {d.points.filter((p) => p.value).reverse().map((p) => (
                                            <tr key={p.day} className="border-b border-[var(--a-border-soft)] last:border-0"><Td className="px-0!">{fmtDate(`${p.day}T12:00:00`)}</Td><Td right>{p.orders} paid</Td><Td right className="pr-0!">{formatMoney(p.value, currency)}</Td></tr>
                                        ))}
                                    </tbody></table>
                                    {!d.points.some((p) => p.value) && <Empty>No paid orders in this period.</Empty>}
                                </div>
                            ) : <RevenueChart points={d.points} currency={currency} />}
                        </Card>

                        <Card title="Orders by status">
                            <div className="flex h-2.5 gap-0.5 overflow-hidden">
                                {d.statuses.filter((x) => x.n).map((x) => <div key={x.s} style={{ width: `${(x.n / total) * 100}%`, background: STAGE_COLOR[x.s] }} title={`${STAGE_LABEL[x.s]}: ${x.n}`} />)}
                            </div>
                            <ul className="m-0 mt-4 list-none space-y-2.5 p-0 text-[13px]">
                                {d.statuses.map((x) => (
                                    <li key={x.s} className="flex items-center justify-between">
                                        <span className="flex items-center gap-2"><span className="h-2 w-2" style={{ background: STAGE_COLOR[x.s] }} />{STAGE_LABEL[x.s]}</span>
                                        <span className="font-medium">{x.n}</span>
                                    </li>
                                ))}
                            </ul>
                            {d.toFulfil > 0 && (
                                <p className="m-0 mt-4 border-t border-[var(--a-border-soft)] pt-3 text-[12.5px] text-black/55">
                                    {d.toFulfil} paid {d.toFulfil === 1 ? "order" : "orders"} to fulfil ({formatMoney(d.fulfilValue, currency)}).
                                </p>
                            )}
                            {d.owed > 0 && (
                                <p className="m-0 mt-3 text-[12.5px] text-black/55">{formatMoney(d.owed, currency)} is waiting on payment. <Link to={`${ADMIN}/orders`} className={linkBtn}>Review</Link></p>
                            )}
                        </Card>
                    </div>

                    <div className="grid gap-6 xl:grid-cols-2">
                        <Card title="Top products" action={<span className="text-[12px] text-black/40">{period ? `${fmtDate(`${period.from}T12:00:00`)} to ${fmtDate(`${period.to}T12:00:00`)}` : `Last ${range} days`}</span>}>
                            {d.top.length ? (
                                <ul className="m-0 list-none space-y-4 p-0">
                                    {d.top.map((t) => (
                                        <li key={t.title}>
                                            <div className="flex items-baseline justify-between gap-3 text-[13px]"><span>{t.title}</span><span className="text-black/50">{t.qty} sold · <span className="text-black">{formatMoney(t.revenue, currency)}</span></span></div>
                                            <div className="mt-1.5 h-1.5 bg-black/5"><div className="h-full" style={{ width: `${(t.qty / maxQty) * 100}%`, background: BRAND }} /></div>
                                        </li>
                                    ))}
                                </ul>
                            ) : <Empty>No paid orders in this period.</Empty>}
                        </Card>
                        <Card title="Recent orders" flush action={<Link to={`${ADMIN}/orders`} className={linkBtn}>View all</Link>}>
                            <table className="w-full border-collapse">
                                <thead><tr><Th>Order</Th><Th>Date</Th><Th>Status</Th><Th right>Total</Th></tr></thead>
                                <tbody>{orders.slice(0, 6).map((o) => (
                                    <tr key={o.orderNumber} className="border-t border-[var(--a-border-soft)]"><Td className="font-medium">{o.orderNumber}</Td><Td>{fmtDate(o.placedAt)}</Td><Td><OrderBadge order={o} /></Td><Td right>{formatMoney(o.grandTotal, o.currency)}</Td></tr>
                                ))}</tbody>
                            </table>
                        </Card>
                    </div>
                </div>
            )}
        </>
    );
}
