import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Download } from "lucide-react";
import { Button } from "../proto/components/ui/button";

export const GREEN = "#0e6656";
export const INDIGO = "#6366F1";
export const AMBER = "#FFA500";
export const PALETTE = [GREEN, "#1E90FF", "#00CED1", AMBER, INDIGO, "#E11D48", "#8B5CF6", "#84CC16"];

/** Five round steps up to the largest value, for a chart's left axis. */
export function ticksFor(values: number[]): number[] {
  const top = Math.max(...values, 0);
  const unit = Math.pow(10, Math.max(0, String(Math.ceil(top)).length - 1));
  const max = Math.max(unit, Math.ceil(top / unit) * unit);
  return [0, 1, 2, 3, 4, 5].map((i) => (max / 5) * i);
}

/** A figure with what it is, and how it moved against the period before when that is known. */
export function Metric({ title, value, change, note }: { title: string; value: string; change?: number | null; note?: string }) {
  return (
    <div className="rounded-lg border border-line bg-white p-5">
      <h3 className="text-ink">{value}</h3>
      <p className="mt-3 text-sm text-ink-muted">{title}</p>
      <div className="mt-1 flex min-h-[18px] items-center gap-1.5">
        {change != null && change !== 0 ? (
          <>
            {change > 0 ? <ArrowUpRight className="h-3.5 w-3.5 text-[#047857]" /> : <ArrowDownRight className="h-3.5 w-3.5 text-[#dc2626]" />}
            <span className={`text-xs ${change > 0 ? "text-[#047857]" : "text-[#dc2626]"}`}>{Math.abs(change)}%</span>
            <span className="text-xs text-ink-subtle">than the period before</span>
          </>
        ) : (
          note && <span className="text-xs text-ink-subtle">{note}</span>
        )}
      </div>
    </div>
  );
}

export function Panel({ title, children, empty }: { title: string; children: ReactNode; empty?: string }) {
  return (
    <div className="rounded-lg border border-line bg-white p-5">
      <h3 className="mb-6 text-ink">{title}</h3>
      {empty ? <div className="flex h-[300px] items-center justify-center text-sm text-ink-muted">{empty}</div> : <div className="h-[300px]">{children}</div>}
    </div>
  );
}

export function Legend({ parts }: { parts: { name: string; value: string; color: string }[] }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
      {parts.map((p) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: p.color }} />
          <span className="text-xs text-ink-muted">{p.name}</span>
          <span className="text-xs text-ink">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

export function ExportButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Button className="cursor-pointer bg-brand text-white hover:bg-brand-hover" onClick={onClick} disabled={disabled}>
      <Download className="mr-2 h-4 w-4" />
      Export
    </Button>
  );
}

export const plain = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
