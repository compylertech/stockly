import type { ReactNode } from "react";

export function PageHeader({
  title, eyebrow, actions,
}: { title?: ReactNode; eyebrow?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <div className="min-w-0 flex items-baseline gap-3">
        {title && <h1 className="font-display truncate text-base font-semibold leading-none text-foreground">{title}</h1>}
        {eyebrow && <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</div>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
