import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "../../../compat/router";
import { ChevronRight, Search } from "lucide-react";
import { Avatar } from "../../../components/shared/Avatar";
import { Pagination } from "../../../components/shared/Pagination";
import { Input } from "../../../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { AvailabilityPill } from "../../people";
import type { AvailabilityStatus } from "../../people";
import type { TeamRow } from "../hooks/useReportingTeam";
import { fmtDurationHM, fmtPercent, slaColorClass } from "../lib/format";
import { Sparkline } from "./Sparkline";

const ALL_AVAILABILITY = "__all__";
const AVAILABILITY_OPTIONS: { value: AvailabilityStatus; label: string }[] = [
  { value: "AVAILABLE", label: "Available" },
  { value: "BUSY", label: "Busy" },
  { value: "ON_BREAK", label: "On break" },
  { value: "OFF_DUTY", label: "Off duty" },
];
const PAGE_SIZE = 10;

export function MemberPerformanceTable({
  data,
  isLoading,
}: {
  data: TeamRow[];
  isLoading?: boolean;
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState<string>(ALL_AVAILABILITY);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((u) => {
      if (availability !== ALL_AVAILABILITY && u.availabilityStatus !== availability) return false;
      if (q && !u.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, search, availability]);

  // Filtering can shrink the result set out from under whatever page was showing.
  useEffect(() => setPage(1), [search, availability]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-56">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search member"
            className="h-9 rounded-md border-border bg-card pl-8 text-sm"
          />
        </div>
        <Select value={availability} onValueChange={setAvailability}>
          <SelectTrigger className="h-9 w-full rounded-md border-border bg-card text-sm sm:w-40">
            <SelectValue placeholder="All availability" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_AVAILABILITY}>All availability</SelectItem>
            {AVAILABILITY_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              <th className="px-3 py-2 font-medium">Member</th>
              <th className="px-3 py-2 font-medium">Availability</th>
              <th className="px-3 py-2 text-right font-medium">Open</th>
              <th className="px-3 py-2 text-right font-medium">Resolved</th>
              <th className="px-3 py-2 text-right font-medium">First response</th>
              <th className="px-3 py-2 text-right font-medium">Avg. resolution</th>
              <th className="px-3 py-2 text-right font-medium">SLA</th>
              <th className="px-3 py-2 text-right font-medium">Trend</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((user) => (
              <tr
                key={user.id}
                onClick={() =>
                  navigate({ to: "/app/reporting/$userId", params: { userId: user.id } })
                }
                className="cursor-pointer transition-colors hover:bg-[#F9FAFB]"
              >
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={user.name} size={26} className="shrink-0 text-[10px]" />
                    <span className="truncate text-foreground">{user.name}</span>
                  </div>
                </td>
                <td className="px-3 py-3">
                  <AvailabilityPill status={user.availabilityStatus} />
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-foreground">
                  {user.openTicketCount}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-foreground">
                  {user.resolvedInRange}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-foreground">
                  {fmtDurationHM(user.avgFirstResponseMinutes)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-foreground">
                  {fmtDurationHM(user.avgResolutionMinutes)}
                </td>
                <td
                  className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${slaColorClass(user.slaCompliancePercent)}`}
                >
                  {fmtPercent(user.slaCompliancePercent)}
                </td>
                <td className="px-3 py-3">
                  <div className="flex justify-end">
                    <Sparkline data={user.sparkline} />
                  </div>
                </td>
                <td className="px-3 py-3 text-right">
                  <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground" />
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-sm text-muted-foreground">
                  {isLoading ? "Loading team…" : "No team members match your filters."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > PAGE_SIZE && (
        <Pagination
          page={current}
          totalPages={totalPages}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          onChange={setPage}
        />
      )}
    </div>
  );
}
