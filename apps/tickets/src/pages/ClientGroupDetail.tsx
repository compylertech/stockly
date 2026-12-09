import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, getRouteApi } from "../compat/router";
import { ChevronLeft, Building2 } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "../layouts/AppLayout";
import { Button } from "../components/ui/button";
import { isManagerRole } from "../lib/roles";
import {
  useClients,
  useOrganizationGroup,
  ClientsTable,
  AddClientDialog,
  ClientFormDialog,
} from "../features/clients";
import type { Organization } from "../features/clients";

const PAGE_SIZE = 10;
const appRoute = getRouteApi("/app");

export function ClientGroupDetailPage() {
  const { groupId } = useParams({ from: "/app/clients/groups/$groupId" });
  const { user } = appRoute.useRouteContext();
  const canManage = isManagerRole(user.defaultRole);
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Organization | null>(null);

  const { data: group, isLoading, isError } = useOrganizationGroup(groupId);
  const q = useClients({
    search: "",
    page: page - 1,
    size: PAGE_SIZE,
    organizationGroupId: groupId,
  });

  useEffect(() => {
    if (isError) toast.error("Couldn't load this organization. Check your connection and try again.");
  }, [isError]);

  if (isLoading) {
    return (
      <AppLayout eyebrow="Clients" title="Loading…">
        <div className="card-elevated p-10 text-center text-sm text-muted-foreground">
          Loading client organization…
        </div>
      </AppLayout>
    );
  }

  if (!group) {
    return (
      <AppLayout eyebrow="Clients" title="Not found">
        <div className="card-elevated p-10 text-center text-sm text-muted-foreground">
          That client organization no longer exists.
          <div className="mt-4">
            <Button onClick={() => navigate({ to: "/app/clients" })}>Back to clients</Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  const rows = q.data?.content ?? [];

  return (
    <AppLayout eyebrow="Clients" title={group.name}>
      <div className="space-y-6">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 w-fit gap-1 text-muted-foreground hover:bg-primary hover:text-primary-foreground"
        >
          <Link to="/app/clients">
            <ChevronLeft className="h-4 w-4" /> Back to clients
          </Link>
        </Button>

        <div className="card-elevated flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Building2 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display truncate text-xl font-semibold text-foreground">
                {group.name}
              </h2>
              {group.description && (
                <div className="mt-1 text-xs text-muted-foreground">{group.description}</div>
              )}
            </div>
          </div>
          {canManage && <AddClientDialog lockGroupId={group.id} />}
        </div>

        <section className="space-y-4">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Branches{" "}
            <span className="ml-2 text-foreground tabular-nums">{q.data?.totalElements ?? 0}</span>
          </h3>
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
      </div>

      {canManage && (
        <ClientFormDialog
          client={editing}
          open={editing !== null}
          onOpenChange={(o) => {
            if (!o) setEditing(null);
          }}
        />
      )}
    </AppLayout>
  );
}
