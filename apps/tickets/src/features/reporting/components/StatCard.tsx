import type { ComponentType, CSSProperties } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export interface StatCardProps {
  label: string;
  value: string;
  sub: string;
  delta?: string;
  up?: boolean;
  icon: ComponentType<{ className?: string; style?: CSSProperties }>;
  iconBg: string;
  iconColor: string;
}

export function StatCard({
  label,
  value,
  sub,
  delta,
  up,
  icon: Icon,
  iconBg,
  iconColor,
}: StatCardProps) {
  return (
    <div className="card-elevated-sm p-5 transition-colors hover:border-[#CBD5E1]">
      <div className="flex items-start justify-between">
        <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          {label}
        </div>
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
          style={{ backgroundColor: iconBg }}
        >
          <Icon className="h-4 w-4" style={{ color: iconColor }} />
        </span>
      </div>
      <div className="mt-3 font-display text-4xl leading-none text-foreground">{value}</div>
      {delta ? (
        <div
          className="mt-2 inline-flex items-center gap-0.5 text-xs font-semibold"
          style={{ color: up ? "#067647" : "#D92D20" }}
        >
          {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
          {delta}
        </div>
      ) : (
        <div className="mt-2 text-xs text-muted-foreground">{sub}</div>
      )}
    </div>
  );
}
