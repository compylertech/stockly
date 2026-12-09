import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../../../../lib/utils";
import { fmtDate } from "../../../../lib/format";
import type { ActivityEntry } from "../../types";

const PAGE_SIZE = 5;

export function ActivityTimeline({ activity }: { activity: ActivityEntry[] }) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(activity.length / PAGE_SIZE));
  const current = Math.min(page, totalPages - 1);
  const visible = activity.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  return (
    <>
      <ol className="relative mt-4 space-y-5 pl-7">
        <span className="absolute left-[11px] top-3 bottom-3 w-px bg-border" />
        {visible.map((a) => {
          const ring =
            a.state === "current" ? "#F79009"
            : a.state === "pending" ? "#D0D5DD"
            : "#1B3A6B";
          return (
            <li key={a.id} className="relative">
              <span
                className="absolute -left-7 top-1 flex h-[14px] w-[14px] items-center justify-center rounded-full"
                style={{ backgroundColor: ring }}
                aria-hidden
              >
                <span className="h-[6px] w-[6px] rounded-full bg-white" />
              </span>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className={cn("text-sm", a.state === "pending" ? "text-muted-foreground" : "text-foreground")}>{a.text}</div>
                  {a.at && <div className="text-[11px] text-muted-foreground">{fmtDate(a.at)}</div>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
          <span className="text-xs text-muted-foreground">Page {current + 1} of {totalPages}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage(current - 1)}
              disabled={current === 0}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              onClick={() => setPage(current + 1)}
              disabled={current >= totalPages - 1}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
