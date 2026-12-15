// Plain SVG and HTML charts. Every chart has a hover (and arrow-key) tooltip,
// an aria-label, muted axis labels and an empty message instead of an empty axis.
// Text never wears a series colour.
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "./kit";

export const SERIES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

export interface Series {
  name: string;
  values: number[];
  color?: string;
}

const GRID = "#EAECF0";
const AXIS = "var(--muted-foreground)";
const LEFT = 48;
const BOTTOM = 26;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    setWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A round axis maximum that splits into four clean steps. */
function niceMax(value: number): number {
  if (value <= 0) return 4;
  const step = value / 4;
  const scale = 10 ** Math.floor(Math.log10(step));
  const unit = step / scale;
  const nice = (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) * scale;
  return (value >= 4 && nice < 1 ? 1 : nice) * 4;
}

const tick = (n: number) =>
  Math.abs(n) >= 1e4
    ? new Intl.NumberFormat("en-GB", { notation: "compact", maximumFractionDigits: 1 }).format(n)
    : n.toLocaleString("en-GB", { maximumFractionDigits: 1 });

function useCursor(count: number) {
  const [at, setAt] = useState<number | null>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") return setAt(null);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    setAt((x) => Math.max(0, Math.min(count - 1, x === null ? (step > 0 ? 0 : count - 1) : x + step)));
  };
  return { at: at !== null && at < count ? at : null, setAt, keys: { tabIndex: 0, onKeyDown, onBlur: () => setAt(null) } };
}

const Nothing = ({ children }: { children: ReactNode }) => <p className="py-10 text-center text-sm text-muted-foreground">{children}</p>;

function Tooltip({ x, width, title, children }: { x: number; width: number; title: string; children: ReactNode }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-0 z-10 w-max -translate-x-1/2 rounded-md border border-border bg-white px-3 py-2 text-xs"
      style={{ left: Math.max(95, Math.min(x, width - 95)) }}
    >
      <div className="mb-1 font-medium">{title}</div>
      {children}
    </div>
  );
}

const Row = ({ color, name, value }: { color?: string; name: string; value: string }) => (
  <div className="flex items-center gap-2">
    {color && <span className="h-2 w-2 rounded-sm" style={{ background: color }} />}
    <span className="text-muted-foreground">{name}</span>
    <span className="ml-auto pl-3 font-medium tabular-nums">{value}</span>
  </div>
);

export function Legend({ series }: { series: { name: string; color?: string }[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {series.map((x, i) => (
        <li key={x.name} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: x.color ?? SERIES[i] }} />
          {x.name}
        </li>
      ))}
    </ul>
  );
}

interface AxisProps {
  labels: string[];
  full: string[];
  fmt: (n: number) => string;
  label: string;
  empty: string;
  height?: number;
}

/** Line and area over time, with a crosshair. */
export function Trend({ labels, full, values, fmt, label, empty, height = 220 }: AxisProps & { values: number[] }) {
  const [ref, width] = useWidth();
  const { at, setAt, keys } = useCursor(values.length);
  const max = niceMax(Math.max(0, ...values));
  const plot = Math.max(0, width - LEFT - 16);
  const tall = height - BOTTOM - 12;
  const x = (i: number) => LEFT + (values.length <= 1 ? plot / 2 : (plot * i) / (values.length - 1));
  const y = (v: number) => 12 + tall - (v / max) * tall;
  const points = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const every = Math.max(1, Math.ceil(values.length / Math.max(1, Math.floor(plot / 56))));
  const marked = at ?? values.length - 1;
  const hasData = values.some((v) => v);

  return (
    <div ref={ref} className="relative">
      {!hasData ? (
        <Nothing>{empty}</Nothing>
      ) : (
        width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`${label}, ${full[0]} to ${full[full.length - 1]}, peak ${fmt(Math.max(...values))}`}
            {...keys}
            onMouseMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              setAt(Math.max(0, Math.min(values.length - 1, Math.round(((e.clientX - box.left - LEFT) / Math.max(1, plot)) * (values.length - 1)))));
            }}
            onMouseLeave={() => setAt(null)}
          >
            {[0, 0.25, 0.5, 0.75, 1].map((f) => (
              <g key={f}>
                <line x1={LEFT} x2={width - 16} y1={y(f * max)} y2={y(f * max)} stroke={GRID} />
                <text x={LEFT - 8} y={y(f * max) + 4} textAnchor="end" fontSize={11} fill={AXIS}>
                  {tick(f * max)}
                </text>
              </g>
            ))}
            <polygon points={`${x(0)},${y(0)} ${points} ${x(values.length - 1)},${y(0)}`} fill={SERIES[0]} opacity={0.1} />
            <polyline points={points} fill="none" stroke={SERIES[0]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {labels.map((text, i) =>
              i % every === 0 ? (
                <text key={i} x={x(i)} y={height - 8} textAnchor="middle" fontSize={11} fill={AXIS}>
                  {text}
                </text>
              ) : null,
            )}
            {at !== null && <line x1={x(at)} x2={x(at)} y1={12} y2={12 + tall} stroke="#98A2B3" />}
            <circle cx={x(marked)} cy={y(values[marked])} r={4.5} fill={SERIES[0]} stroke="#fff" strokeWidth={2} />
          </svg>
        )
      )}
      {at !== null && hasData && (
        <Tooltip x={x(at)} width={width} title={full[at]}>
          <Row name={label} value={fmt(values[at])} />
        </Tooltip>
      )}
    </div>
  );
}

/** Columns per bucket, stacked or side by side. */
export function Columns({ labels, full, series, fmt, label, empty, stacked = true, height = 220 }: AxisProps & { series: Series[]; stacked?: boolean }) {
  const [ref, width] = useWidth();
  const { at, setAt, keys } = useCursor(labels.length);
  const sums = labels.map((_, i) =>
    stacked ? series.reduce((n, x) => n + Math.max(0, x.values[i] || 0), 0) : Math.max(0, ...series.map((x) => x.values[i] || 0)),
  );
  const max = niceMax(Math.max(0, ...sums));
  const plot = Math.max(0, width - LEFT - 4);
  const tall = height - BOTTOM - 8;
  const slot = labels.length ? plot / labels.length : 0;
  const per = stacked ? 1 : series.length;
  const bar = Math.min(24, Math.max(2, (slot * 0.62) / per));
  const y = (v: number) => 8 + tall - (v / max) * tall;
  const every = Math.max(1, Math.ceil(labels.length / Math.max(1, Math.floor(plot / 56))));
  const hasData = sums.some((v) => v);

  /** A bar with a rounded data end, square at the baseline. */
  const column = (key: string, x: number, bottom: number, top: number, color: string, rounded: boolean) => {
    const h = Math.max(0, bottom - top);
    if (h <= 0.5) return null;
    const r = rounded ? Math.min(4, h, bar / 2) : 0;
    return (
      <path
        key={key}
        fill={color}
        d={`M${x},${bottom} V${top + r} Q${x},${top} ${x + r},${top} H${x + bar - r} Q${x + bar},${top} ${x + bar},${top + r} V${bottom} Z`}
      />
    );
  };

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setAt(null)}>
      {!hasData ? (
        <Nothing>{empty}</Nothing>
      ) : (
        width > 0 && (
          <svg width={width} height={height} role="img" aria-label={`${label}: ${series.map((x) => x.name).join(", ")}`} {...keys}>
            {[0, 0.25, 0.5, 0.75, 1].map((f) => (
              <g key={f}>
                <line x1={LEFT} x2={width - 4} y1={y(f * max)} y2={y(f * max)} stroke={GRID} />
                <text x={LEFT - 8} y={y(f * max) + 4} textAnchor="end" fontSize={11} fill={AXIS}>
                  {tick(f * max)}
                </text>
              </g>
            ))}
            {labels.map((text, i) => {
              const middle = LEFT + slot * i + slot / 2;
              const last = series.reduce((found, x, j) => ((x.values[i] || 0) > 0 ? j : found), -1);
              let total = 0;
              return (
                <g key={i}>
                  {at === i && <rect x={LEFT + slot * i} y={8} width={slot} height={tall} fill="#F2F4F7" />}
                  {series.map((x, j) => {
                    const value = Math.max(0, x.values[i] || 0);
                    const color = x.color ?? SERIES[j];
                    if (!stacked) return column(`${i}-${j}`, middle - (bar * per + 2 * (per - 1)) / 2 + j * (bar + 2), y(0), y(value), color, true);
                    // A 2px gap separates stacked segments.
                    const bottom = y(total) - (total > 0 ? 2 : 0);
                    total += value;
                    return column(`${i}-${j}`, middle - bar / 2, bottom, y(total), color, j === last);
                  })}
                  {i % every === 0 && (
                    <text x={middle} y={height - 8} textAnchor="middle" fontSize={11} fill={AXIS}>
                      {text}
                    </text>
                  )}
                  <rect x={LEFT + slot * i} y={8} width={slot} height={tall} fill="transparent" onMouseEnter={() => setAt(i)} />
                </g>
              );
            })}
            <line x1={LEFT} x2={width - 4} y1={y(0)} y2={y(0)} stroke="#D0D5DD" />
          </svg>
        )
      )}
      {at !== null && hasData && (
        <Tooltip x={LEFT + slot * at + slot / 2} width={width} title={full[at]}>
          {series.map((x, j) => (
            <Row key={x.name} color={x.color ?? SERIES[j]} name={x.name} value={fmt(x.values[at] || 0)} />
          ))}
          {stacked && series.length > 1 && (
            <div className="mt-1 border-t border-border pt-1">
              <Row name="Total" value={fmt(sums[at])} />
            </div>
          )}
        </Tooltip>
      )}
    </div>
  );
}

/** Horizontal bars, largest first, each with its value. */
export function Ranked({
  rows,
  fmt,
  empty,
  color = SERIES[0],
}: {
  rows: { key: string; label: ReactNode; value: number; note?: ReactNode }[];
  fmt: (n: number) => string;
  empty: string;
  color?: string;
}) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (!max) return <Nothing>{empty}</Nothing>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} title={`${fmt(r.value)} · ${Math.round((r.value / max) * 100)}% of the largest`}>
          <div className="mb-1 flex items-baseline gap-3 text-sm">
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <span className="font-medium tabular-nums">{fmt(r.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-muted" aria-hidden>
            {r.value > 0 && <div className="h-2 rounded-full" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: color }} />}
          </div>
          {r.note && <div className="mt-1 text-xs text-muted-foreground">{r.note}</div>}
        </li>
      ))}
    </ul>
  );
}

/** One bar split into parts of a whole, with a legend listing each part. */
export function ShareBar({ parts, fmt, label, empty }: { parts: { name: string; value: number }[]; fmt: (n: number) => string; label: string; empty: string }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  if (!total) return <Nothing>{empty}</Nothing>;
  const share = (v: number) => Math.round((v / total) * 100);
  return (
    <div>
      <div
        role="img"
        aria-label={`${label}: ${parts.map((p) => `${p.name} ${share(p.value)}%`).join(", ")}`}
        className="flex h-3 gap-[2px] overflow-hidden rounded-full"
      >
        {parts.map(
          (p, i) =>
            p.value > 0 && (
              <div key={p.name} title={`${p.name}: ${fmt(p.value)}`} style={{ width: `${(p.value / total) * 100}%`, background: SERIES[i % SERIES.length] }} />
            ),
        )}
      </div>
      <ul className="mt-3 grid gap-1.5 text-sm">
        {parts.map((p, i) => (
          <li key={p.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: SERIES[i % SERIES.length] }} />
            <span className="min-w-0 truncate text-muted-foreground">{p.name}</span>
            <span className="ml-auto font-medium tabular-nums">{fmt(p.value)}</span>
            <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">{share(p.value)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Headline figure with its change against the previous period. */
export function Kpi({
  label,
  value,
  change,
  good = "up",
  prevLabel,
  hint,
}: {
  label: string;
  value: ReactNode;
  /** Omit to show no comparison; null when there was nothing to compare with. */
  change?: number | null;
  /** Which direction is good; "none" keeps the figure grey. */
  good?: "up" | "down" | "none";
  prevLabel: string;
  hint?: ReactNode;
}) {
  const flat = change != null && Math.abs(change) < 0.005;
  const up = (change ?? 0) > 0;
  const better = change == null || flat || good === "none" ? null : up === (good === "up");
  const Icon = flat || change == null ? Minus : up ? ArrowUp : ArrowDown;
  return (
    <div role="group" aria-label={label} className="card-elevated-sm p-5">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1.5 font-display text-2xl tabular-nums">{value}</div>
      {change !== undefined && (
        <div className="mt-2 text-xs">
          <span
            className={cx(
              "inline-flex items-center gap-1 whitespace-nowrap font-medium",
              better === null ? "text-muted-foreground" : better ? "text-success" : "text-[#B42318]",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {change === null ? "Nothing" : flat ? "No change" : `${Math.abs(Math.round(change * 100))}% ${up ? "up" : "down"}`}
          </span>{" "}
          <span className="text-muted-foreground">{change === null ? "in the previous period" : prevLabel}</span>
        </div>
      )}
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
