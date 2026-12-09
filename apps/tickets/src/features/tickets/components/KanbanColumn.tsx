import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { TicketCard } from "./TicketCard";
import { COLUMN_ACCENT, statusLabel } from "../status-machine";
import type { Ticket, TicketStatus } from "../types";

const PAGE_SIZE = 5;

export function KanbanColumn({
  status, items, onDrop,
}: {
  status: TicketStatus;
  items: Ticket[];
  onDrop: (status: TicketStatus, ticketId: string) => void;
}) {
  const [page, setPage] = useState(1);
  const [dragging, setDragging] = useState<string | null>(null);
  const accent = COLUMN_ACCENT[status];
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const cur = Math.min(page, totalPages);
  const start = (cur - 1) * PAGE_SIZE;
  const visible = items.slice(start, start + PAGE_SIZE);

  return (
    <div
      className="rounded-[14px] border border-border p-4 transition-colors"
      style={{ backgroundColor: "#F0F2F5" }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const id = e.dataTransfer.getData("text/plain");
        if (id) onDrop(status, id);
        setDragging(null);
      }}
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
          <span className="font-display text-sm font-semibold text-foreground">{statusLabel(status)}</span>
          <span className="text-xs font-medium text-muted-foreground">{items.length}</span>
        </div>
        <button className="rounded-md p-1 text-muted-foreground hover:bg-white hover:text-foreground">
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>
      <ul className="space-y-3 min-h-[100px]">
        {visible.map((t) => (
          <li key={t.id}>
            <TicketCard
              ticket={t}
              accent={accent}
              dragging={dragging === t.id}
              onDragStart={(e) => { e.dataTransfer.setData("text/plain", t.id); setDragging(t.id); }}
              onDragEnd={() => setDragging(null)}
            />
          </li>
        ))}
        {visible.length === 0 && (
          <li className="rounded-md border border-dashed border-border bg-white/40 p-6 text-center text-xs text-muted-foreground">
            Drop here
          </li>
        )}
      </ul>
      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
          <button disabled={cur <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded px-2 py-1 hover:bg-white disabled:opacity-40">Prev</button>
          <span className="tabular-nums">{cur}/{totalPages}</span>
          <button disabled={cur >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="rounded px-2 py-1 hover:bg-white disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}
