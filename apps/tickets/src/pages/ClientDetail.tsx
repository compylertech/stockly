import { useState, type ComponentType } from "react";
import { Link, useNavigate, useParams, getRouteApi } from "../compat/router";
import { ChevronLeft, Mail, Phone, Globe2, IdCard, MapPin, Pencil } from "lucide-react";
import { AppLayout } from "../layouts/AppLayout";
import { Button } from "../components/ui/button";
import { isManagerRole } from "../lib/roles";
import {
  useClient,
  useClientMembers,
  ClientStatusPill,
  MembersTable,
  AddMemberDialog,
  ClientFormDialog,
  EditMemberDialog,
} from "../features/clients";
import type { Member } from "../features/clients";

const PAGE_SIZE = 10;
const appRoute = getRouteApi("/app");

function Row({
  Icon,
  label,
  value,
  mono,
}: {
  Icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-b border-border pb-3 last:border-0 last:pb-0">
      <span className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4" /> {label}
      </span>
      <span
        className={
          mono ? "font-mono text-xs text-foreground" : "text-sm font-medium text-foreground"
        }
      >
        {value}
      </span>
    </div>
  );
}

export function ClientDetailPage() {
  const { id } = useParams({ from: "/app/clients/$id" });
  const { user } = appRoute.useRouteContext();
  const canManage = isManagerRole(user.defaultRole);
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [editingClient, setEditingClient] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);

  const { data: client, isLoading } = useClient(id);
  const membersQ = useClientMembers({ organizationId: id, page: page - 1, size: PAGE_SIZE });

  if (isLoading) {
    return (
      <AppLayout eyebrow="Clients" title="Loading…">
        <div className="card-elevated p-10 text-center text-sm text-muted-foreground">
          Loading client…
        </div>
      </AppLayout>
    );
  }

  if (!client) {
    return (
      <AppLayout eyebrow="Clients" title="Not found">
        <div className="card-elevated p-10 text-center text-sm text-muted-foreground">
          That client no longer exists.
          <div className="mt-4">
            <Button onClick={() => navigate({ to: "/app/clients" })}>Back to clients</Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  const members = membersQ.data?.content ?? [];

  return (
    <AppLayout eyebrow="Clients" title={client.name}>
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
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display truncate text-xl font-semibold text-foreground">
                {client.name}
              </h2>
              {client.code && (
                <span className="rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs text-foreground tabular-nums">
                  {client.code}
                </span>
              )}
              <ClientStatusPill status={client.status} />
            </div>
            {client.legalName && (
              <div className="mt-1 text-xs text-muted-foreground">{client.legalName}</div>
            )}
            {client.organizationGroupId && client.organizationGroupName && (
              <Link
                to="/app/clients/groups/$groupId"
                params={{ groupId: client.organizationGroupId }}
                className="mt-1 inline-block text-xs text-primary hover:underline"
              >
                Part of {client.organizationGroupName}
              </Link>
            )}
          </div>
          {canManage && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="h-10 cursor-pointer gap-2 rounded-md px-4 text-sm hover:bg-gray-600"
                onClick={() => setEditingClient(true)}
              >
                <Pencil className="h-4 w-4" /> Edit client
              </Button>
              <AddMemberDialog organizationId={client.id} />
            </div>
          )}
        </div>

        <section className="card-elevated p-6">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Details
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            <Row
              Icon={IdCard}
              label="Registration #"
              value={client.registrationNumber ?? "—"}
              mono
            />
            <Row Icon={IdCard} label="Tax ID" value={client.taxId ?? "—"} mono />
            <Row Icon={Mail} label="Email" value={client.email ?? "—"} />
            <Row Icon={Phone} label="Phone" value={client.phone ?? "—"} />
            <Row Icon={Globe2} label="Website" value={client.website ?? "—"} />
            <Row Icon={MapPin} label="Address" value={client.address ?? "—"} />
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Members{" "}
            <span className="ml-2 text-foreground tabular-nums">
              {membersQ.data?.totalElements ?? 0}
            </span>
          </h3>
          <MembersTable
            members={members}
            page={page}
            totalPages={membersQ.data?.totalPages ?? 1}
            total={membersQ.data?.totalElements ?? 0}
            pageSize={PAGE_SIZE}
            loading={membersQ.isLoading}
            onPageChange={setPage}
            onEdit={canManage ? setEditingMember : undefined}
          />
        </section>
      </div>

      {canManage && (
        <>
          <ClientFormDialog
            client={editingClient ? client : null}
            open={editingClient}
            onOpenChange={setEditingClient}
          />
          <EditMemberDialog
            member={editingMember}
            open={editingMember !== null}
            onOpenChange={(o) => {
              if (!o) setEditingMember(null);
            }}
          />
        </>
      )}
    </AppLayout>
  );
}
