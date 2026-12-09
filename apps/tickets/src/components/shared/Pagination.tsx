import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../../lib/utils";

export function Pagination({
  page, totalPages, total, pageSize, onChange,
}: { page: number; totalPages: number; total: number; pageSize: number; onChange: (n: number) => void }) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex items-center justify-between pt-2">
      <div className="text-xs text-muted-foreground tabular-nums">
        Showing <span className="text-foreground">{from}–{to}</span> of <span className="text-foreground">{total}</span>
      </div>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs text-foreground transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </button>
        {Array.from({ length: totalPages }).map((_, i) => {
          const n = i + 1;
          return (
            <button
              key={n}
              onClick={() => onChange(n)}
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-md border text-xs tabular-nums transition-colors",
                n === page ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary",
              )}
            >
              {n}
            </button>
          );
        })}
        <button
          onClick={() => onChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs text-foreground transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
