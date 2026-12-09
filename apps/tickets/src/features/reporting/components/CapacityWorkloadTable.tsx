import { useState } from "react";
import { Avatar } from "../../../components/shared/Avatar";
import { Pagination } from "../../../components/shared/Pagination";
import { AvailabilityPill } from "../../people";
import type { TeamRow } from "../hooks/useReportingTeam";
import { DEFAULT_CAPACITY } from "../lib/capacity";

const ASSIGNED_COLOR = "#2a78d6";
const UNASSIGNED_COLOR = "#eb6834";
const PAGE_SIZE = 5;

type Row = { kind: "member"; data: TeamRow } | { kind: "unassigned"; count: number };

export function CapacityWorkloadTable({
  team,
  unassignedCount,
}: {
  team: TeamRow[];
  unassignedCount: number;
}) {
  const [page, setPage] = useState(1);

  const scale = Math.max(
    DEFAULT_CAPACITY,
    ...team.map((u) => u.openTicketCount),
    unassignedCount,
    1,
  );
  const capacityMarkerPct = Math.min(100, (DEFAULT_CAPACITY / scale) * 100);

  // Unassigned is kept as a trailing pseudo-row of the same paginated list,
  // rather than pinned to every page, so counts on each page always add up.
  const rows: Row[] = [
    ...team.map((data): Row => ({ kind: "member", data })),
    ...(unassignedCount > 0 ? [{ kind: "unassigned" as const, count: unassignedCount }] : []),
  ];
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * PAGE_SIZE;
  const visible = rows.slice(start, start + PAGE_SIZE);

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              <th className="px-3 py-2 font-medium">Member</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Open workload</th>
              <th className="px-3 py-2 text-right font-medium">Capacity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((row) => {
              if (row.kind === "unassigned") {
                return (
                  <tr key="unassigned">
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar
                          name="Unassigned"
                          size={26}
                          className="shrink-0 bg-muted text-[10px] text-muted-foreground"
                        />
                        <span className="truncate text-foreground">Unassigned</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">—</td>
                    <td className="px-3 py-3">
                      <div className="relative h-2 w-full max-w-70 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, (row.count / scale) * 100)}%`,
                            backgroundColor: UNASSIGNED_COLOR,
                          }}
                        />
                        <div
                          className="absolute top-1/2 h-3 w-px -translate-y-1/2 border-l border-dashed border-foreground/40"
                          style={{ left: `${capacityMarkerPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-foreground">
                      {row.count}
                    </td>
                  </tr>
                );
              }
              const user = row.data;
              const pct = Math.min(100, (user.openTicketCount / scale) * 100);
              return (
                <tr key={user.id}>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={user.name} size={26} className="shrink-0 text-[10px]" />
                      <span className="truncate text-foreground">{user.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <AvailabilityPill status={user.availabilityStatus} />
                  </td>
                  <td className="px-3 py-3">
                    <div className="relative h-2 w-full max-w-70 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: ASSIGNED_COLOR }}
                      />
                      <div
                        className="absolute top-1/2 h-3 w-px -translate-y-1/2 border-l border-dashed border-foreground/40"
                        style={{ left: `${capacityMarkerPct}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-foreground">
                    {user.openTicketCount} / {DEFAULT_CAPACITY}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-8 text-center text-sm text-muted-foreground">
                  No team members found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: ASSIGNED_COLOR }} />{" "}
          Assigned
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-px border-l border-dashed border-foreground/40" /> Capacity
        </span>
      </div>

      {rows.length > PAGE_SIZE && (
        <div className="mt-3">
          <Pagination
            page={current}
            totalPages={totalPages}
            total={rows.length}
            pageSize={PAGE_SIZE}
            onChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
