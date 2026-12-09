import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export function EmptyState({
  children, className, variant = "card",
}: { children: ReactNode; className?: string; variant?: "card" | "dashed" }) {
  return (
    <div
      className={cn(
        variant === "dashed"
          ? "rounded-md border border-dashed border-border p-8 text-center text-xs text-muted-foreground"
          : "card-elevated p-8 text-center text-sm text-muted-foreground",
        className,
      )}
    >
      {children}
    </div>
  );
}
