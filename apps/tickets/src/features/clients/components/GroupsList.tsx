import { Link } from "../../../compat/router";
import { Building2, ChevronRight } from "lucide-react";
import type { OrganizationGroup } from "../types";

export function GroupsList({
  groups,
  loading,
}: {
  groups: OrganizationGroup[];
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="card-elevated p-8 text-center text-sm text-muted-foreground">
        Loading client organization…
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div className="card-elevated p-8 text-center text-sm text-muted-foreground">
        No organizations yet. Create one to start organizing branches under a parent client organization.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map((g) => (
        <Link
          key={g.id}
          to="/app/clients/groups/$groupId"
          params={{ groupId: g.id }}
          className="card-elevated group flex items-center gap-3 p-4 transition-colors hover:bg-muted/40"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Building2 className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium text-foreground">{g.name}</div>
            <div className="text-xs text-muted-foreground tabular-nums">
              {g.branchCount} branch{g.branchCount === 1 ? "" : "es"}
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
      ))}
    </div>
  );
}
