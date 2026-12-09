import { Link } from "../../../compat/router";
import { Pencil } from "lucide-react";
import { Avatar } from "../../../components/shared/Avatar";
import { Pagination } from "../../../components/shared/Pagination";
import { Button } from "../../../components/ui/button";
import { ClientStatusPill } from "./ClientStatusPill";
import type { Organization } from "../types";

export function ClientsTable({
  clients,
  page,
  totalPages,
  total,
  pageSize,
  loading,
  onPageChange,
  onEdit,
}: {
  clients: Organization[];
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  loading?: boolean;
  onPageChange: (n: number) => void;
  onEdit?: (client: Organization) => void;
}) {
  const headers = ["Organization", "Email", "Phone", "Members", "Status"];
  const colSpan = headers.length + (onEdit ? 1 : 0);
  return (
    <>
      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-border bg-[#FAFBFC] text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {headers.map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
                {onEdit && <th className="px-4 py-3 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {clients.map((c) => (
                <tr key={c.id} className="group transition-colors hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <Link
                      to="/app/clients/$id"
                      params={{ id: c.id }}
                      className="flex cursor-pointer items-center gap-3"
                    >
                      <Avatar name={c.name} size={36} className="text-xs" />
                      <div className="min-w-0">
                        <div className="truncate font-medium text-foreground">{c.name}</div>
                        {c.code && (
                          <div className="truncate text-xs text-muted-foreground tabular-nums">
                            {c.code}
                          </div>
                        )}
                      </div>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-foreground">{c.email ?? "—"}</td>
                  <td className="px-4 py-3 text-foreground tabular-nums">{c.phone ?? "—"}</td>
                  <td className="px-4 py-3 text-foreground tabular-nums">{c.memberCount}</td>
                  <td className="px-4 py-3">
                    <ClientStatusPill status={c.status} />
                  </td>
                  {onEdit && (
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1.5 px-2 text-muted-foreground hover:text-white hover:bg-gray-600"
                        onClick={() => onEdit(c)}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
              {clients.length === 0 && (
                <tr>
                  <td
                    colSpan={colSpan}
                    className="px-4 py-12 text-center text-sm text-muted-foreground"
                  >
                    {loading ? "Loading clients…" : "No clients match your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <Pagination
        page={page}
        totalPages={Math.max(1, totalPages)}
        total={total}
        pageSize={pageSize}
        onChange={onPageChange}
      />
    </>
  );
}
