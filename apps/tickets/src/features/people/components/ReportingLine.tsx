import { Link } from "../../../compat/router";
import { ChevronRight } from "lucide-react";
import { avatarColor, initials } from "../../../lib/avatar-color";
import type { Employee } from "../types";

export function ReportingLine({ person, manager }: { person: Employee; manager: Employee | undefined }) {
  if (!manager) {
    return (
      <div className="rounded-md border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        No manager
      </div>
    );
  }
  return (
    <ol className="relative space-y-3 pl-7">
      <span className="absolute left-[11px] top-3 bottom-3 w-px bg-border" />
      {[manager, person].map((p) => {
        const isMe = p.id === person.id;
        const ac = avatarColor(p.id + p.fullName);
        return (
          <li key={p.id} className="relative">
            <span
              className="absolute -left-7 top-3 flex h-[14px] w-[14px] items-center justify-center rounded-full"
              style={{ backgroundColor: isMe ? "#F79009" : "#1B3A6B" }}
              aria-hidden
            >
              <span className="h-[6px] w-[6px] rounded-full bg-white" />
            </span>
            {isMe ? (
              <div className="flex items-center gap-3 rounded-md border border-primary bg-[#EFF4FF] px-3 py-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-semibold" style={{ backgroundColor: ac.bg, color: ac.fg }}>
                  {initials(p.fullName)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-foreground">{p.fullName}</div>
                  <div className="truncate text-xs text-muted-foreground">{p.role ?? "—"}</div>
                </div>
                <span className="rounded border border-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">Viewing</span>
              </div>
            ) : (
              <Link
                to="/app/people/$id"
                params={{ id: p.id }}
                className="flex items-center gap-3 rounded-md border border-transparent px-3 py-2.5 transition-colors hover:border-border hover:bg-[#F9FAFB]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-semibold" style={{ backgroundColor: ac.bg, color: ac.fg }}>
                  {initials(p.fullName)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-foreground">{p.fullName}</div>
                  <div className="truncate text-xs text-muted-foreground">{p.role ?? "—"}</div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
