import { Link } from "../../../compat/router";
import { avatarColor, initials } from "../../../lib/avatar-color";
import type { Employee } from "../types";

export function DirectReportsGrid({ reports }: { reports: Employee[] }) {
  if (reports.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        No direct reports
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {reports.map((r) => {
        const rc = avatarColor(r.id + r.fullName);
        return (
          <li key={r.id}>
            <Link
              to="/app/people/$id"
              params={{ id: r.id }}
              className="card-elevated-sm flex items-center gap-2.5 p-2.5 transition-colors hover:border-[#CBD5E1]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold" style={{ backgroundColor: rc.bg, color: rc.fg }}>
                {initials(r.fullName)}
              </span>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium leading-tight text-foreground">{r.fullName}</div>
                <div className="truncate text-[11px] text-muted-foreground">{r.role ?? "—"}</div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
