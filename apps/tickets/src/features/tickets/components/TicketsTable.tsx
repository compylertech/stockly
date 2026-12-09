import { Link } from "../../../compat/router";
import { Pagination } from "../../../components/shared/Pagination";
import { cn } from "../../../lib/utils";
import { fmtDate, toSentenceCase, toBankNameCase } from "../../../lib/format";
import { findEmployeeByName } from "../../people";
import { useNotifications } from "../../notifications";
import { StatusDropdown } from "./StatusDropdown";
import { ticketDisplayId } from "../display";
import { useBankBranchLabels } from "../hooks/useBankBranchLabels";
import type { Ticket } from "../types";

const PAGE_SIZE = 10;

export function TicketsTable({
  data,
  page,
  onPageChange,
  onRowClick,
  showBankColumns = false,
}: {
  data: Ticket[];
  page: number;
  onPageChange: (n: number) => void;
  onRowClick: (id: string) => void;
  /** AddTech-internal-only: replaces the Client Organization column with Bank/Bank Branch. */
  showBankColumns?: boolean;
}) {
  const { unseenTicketIds } = useNotifications();
  const totalPages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * PAGE_SIZE;
  const rows = data.slice(start, start + PAGE_SIZE);

  const rowIds = rows.map((t) => t.id);
  const { byTicketId: bankInfo } = useBankBranchLabels(rowIds, showBankColumns);

  const headers = showBankColumns
    ? [
        "Ticket Number",
        "Bank",
        "Bank Branch",
        "Title",
        "Assignee",
        "Category",
        "Status",
        "Opened",
        "Resolved",
      ]
    : ["Ticket Number", "Title", "Assignee", "Category", "Status", "Opened", "Resolved"];

  return (
    <div className="space-y-4">
      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-sm">
            <thead>
              <tr className="border-b border-border bg-[#FAFBFC] text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {headers.map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((t) => {
                const unseen = unseenTicketIds.has(t.id);
                const bank = bankInfo.get(t.id);
                return (
                  <tr
                    key={t.id}
                    onClick={() => onRowClick(t.id)}
                    className={cn(
                      "group cursor-pointer transition-colors hover:bg-[#F9FAFB]",
                      unseen && "bg-amber-50",
                    )}
                  >
                    <td className="px-4 py-4">
                      <span className="flex items-center gap-2">
                        {unseen && (
                          <span
                            aria-label="Updated"
                            className="h-2 w-2 shrink-0 rounded-full bg-amber-500 animate-pulse"
                          />
                        )}
                        <span className="font-mono text-xs text-foreground group-hover:text-primary">
                          {ticketDisplayId(t)}
                        </span>
                      </span>
                    </td>
                    {showBankColumns && (
                      <>
                        <td className="px-4 py-4 text-foreground">
                          {bank?.bankName ? toBankNameCase(bank.bankName) : "—"}
                        </td>
                        <td className="px-4 py-4 text-foreground">
                          {bank?.branchName ? toBankNameCase(bank.branchName) : "—"}
                        </td>
                      </>
                    )}
                    <td className="px-4 py-4 text-foreground">{toSentenceCase(t.subject)}</td>
                    <td className="px-4 py-4 text-foreground" onClick={(e) => e.stopPropagation()}>
                      {(() => {
                        const emp = findEmployeeByName(t.assignee);
                        return emp ? (
                          <Link
                            to="/app/people/$id"
                            params={{ id: emp.id }}
                            className="hover:text-primary"
                          >
                            {t.assignee}
                          </Link>
                        ) : (
                          <span>{t.assignee}</span>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-4 text-muted-foreground">{t.category}</td>
                    <td className="px-4 py-4" onClick={(e) => e.stopPropagation()}>
                      <StatusDropdown
                        ticketId={t.id}
                        ticketLabel={ticketDisplayId(t)}
                        status={t.status}
                        size="sm"
                      />
                    </td>
                    <td className="px-4 py-4 font-mono text-xs text-muted-foreground">
                      {fmtDate(t.openedAt)}
                    </td>
                    <td className="px-4 py-4 font-mono text-xs text-muted-foreground">
                      {t.resolvedAt ? fmtDate(t.resolvedAt) : "—"}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={headers.length}
                    className="px-4 py-12 text-center text-sm text-muted-foreground"
                  >
                    No tickets match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <Pagination
        page={current}
        totalPages={totalPages}
        total={data.length}
        pageSize={PAGE_SIZE}
        onChange={onPageChange}
      />
    </div>
  );
}
