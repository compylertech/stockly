import { useState } from "react";
import { Pagination } from "../../../components/shared/Pagination";
import { fmtDurationHM, fmtPercent, slaColorClass } from "../lib/format";
import type { WeekBucket } from "../lib/weekly";

const PAGE_SIZE = 10;

export function WeeklyProductivityTable({ data }: { data: WeekBucket[] }) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * PAGE_SIZE;
  const visible = data.slice(start, start + PAGE_SIZE);

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              <th className="px-3 py-2 font-medium">Week</th>
              <th className="px-3 py-2 text-right font-medium">Assigned</th>
              <th className="px-3 py-2 text-right font-medium">Resolved</th>
              <th className="px-3 py-2 text-right font-medium">SLA</th>
              <th className="px-3 py-2 text-right font-medium">Avg. resolution</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((b) => (
              <tr key={b.label}>
                <td className="px-3 py-2.5 text-foreground">{b.label}</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-foreground">
                  {b.assigned}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-foreground">
                  {b.resolved}
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${slaColorClass(b.slaCompliancePercent)}`}
                >
                  {fmtPercent(b.slaCompliancePercent)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-foreground">
                  {fmtDurationHM(b.avgResolutionMinutes)}
                </td>
              </tr>
            ))}
            {data.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-sm text-muted-foreground">
                  No data for this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {data.length > PAGE_SIZE && (
        <div className="mt-3">
          <Pagination
            page={current}
            totalPages={totalPages}
            total={data.length}
            pageSize={PAGE_SIZE}
            onChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
