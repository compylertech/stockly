import { Pencil } from "lucide-react";
import { Avatar } from "../../../components/shared/Avatar";
import { Pagination } from "../../../components/shared/Pagination";
import { Button } from "../../../components/ui/button";
import { ClientStatusPill } from "./ClientStatusPill";
import { memberDisplayName } from "../types";
import type { Member } from "../types";

export function MembersTable({
  members, page, totalPages, total, pageSize, loading, onPageChange, onSelect, onEdit,
}: {
  members: Member[];
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  loading?: boolean;
  onPageChange: (n: number) => void;
  onSelect?: (m: Member) => void;
  onEdit?: (m: Member) => void;
}) {
  const headers = ["Member", "Email", "Phone", "Type", "Status"];
  const colSpan = headers.length + (onEdit ? 1 : 0);
  return (
    <>
      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border bg-[#FAFBFC] text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {headers.map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">{h}</th>
                ))}
                {onEdit && <th className="px-4 py-3 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {members.map((m) => {
                const name = memberDisplayName(m);
                return (
                  <tr
                    key={m.id}
                    onClick={() => onSelect?.(m)}
                    className={onSelect ? "cursor-pointer transition-colors hover:bg-muted/40" : "transition-colors hover:bg-muted/40"}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={name} size={32} className="text-[11px]" />
                        <div className="font-medium text-foreground">{name}</div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-foreground">{m.email ?? "—"}</td>
                    <td className="px-4 py-3 text-foreground tabular-nums">{m.phone ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs text-foreground">
                        {m.kind === "USER" ? "Self-service" : "Contact"}
                      </span>
                    </td>
                    <td className="px-4 py-3"><ClientStatusPill status={m.status} /></td>
                    {onEdit && (
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 gap-1.5 px-2 text-muted-foreground hover:text-white hover:bg-gray-600"
                          onClick={(e) => { e.stopPropagation(); onEdit(m); }}
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {members.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    {loading ? "Loading members…" : "No members yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {total > pageSize && (
        <Pagination page={page} totalPages={Math.max(1, totalPages)} total={total} pageSize={pageSize} onChange={onPageChange} />
      )}
    </>
  );
}
