import { useEffect, useState } from "react";
import { getRouteApi } from "../compat/router";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "../layouts/AppLayout";
import { Input } from "../components/ui/input";
import { isManagerRole } from "../lib/roles";
import {
  useClients,
  useOrganizationGroups,
  ClientsTable,
  ClientFormDialog,
  AddGroupDialog,
  GroupsList,
} from "../features/clients";
import type { Organization } from "../features/clients";

const PAGE_SIZE = 10;
const appRoute = getRouteApi("/app");

export function ClientsPage() {
  const { user } = appRoute.useRouteContext();
  const canManage = isManagerRole(user.defaultRole);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Organization | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  // Ungrouped clients only — branches live under their group's own page.
  const q = useClients({ search, page: page - 1, size: PAGE_SIZE, ungrouped: true });
  const groupsQuery = useOrganizationGroups();

  useEffect(() => {
    if (q.isError) toast.error("Couldn't load clients. Check your connection and try again.");
  }, [q.isError]);

  const rows = q.data?.content ?? [];
  const groups = groupsQuery.data ?? [];

  return (
    <AppLayout eyebrow="Directory" title="Clients">
      <div className="space-y-10">
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Client Organizations
            </h3>
            {canManage && <AddGroupDialog />}
          </div>
          <GroupsList groups={groups} loading={groupsQuery.isLoading} />
        </section>

        <section className="space-y-4">
          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, code, email…"
                className="h-10 rounded-md border-border bg-card pl-9"
              />
            </div>
          </div>

          <ClientsTable
            clients={rows}
            page={page}
            totalPages={q.data?.totalPages ?? 1}
            total={q.data?.totalElements ?? 0}
            pageSize={PAGE_SIZE}
            loading={q.isLoading}
            onPageChange={setPage}
            onEdit={canManage ? setEditing : undefined}
          />
        </section>

        {canManage && (
          <ClientFormDialog
            client={editing}
            open={editing !== null}
            onOpenChange={(o) => {
              if (!o) setEditing(null);
            }}
          />
        )}
      </div>
    </AppLayout>
  );
}
