import { useState } from "react";
import { Link } from "../compat/router";
import {
  Download,
  FileText,
  User,
  UserX,
  Users,
  AlertTriangle,
  Bell,
  TrendingUp,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { AppLayout } from "../layouts/AppLayout";
import { Button } from "../components/ui/button";
import { cn } from "../lib/utils";
import { useAgentsOnDuty } from "../features/dashboard";
import { usePeople } from "../features/people";
import {
  useReportingOverview,
  useReportingTickets,
  useReportingTeam,
  useOpenSnapshot,
  useReopenedCount,
  ReportCard,
  fmtNum,
  fmtPct,
  fmtMinutes,
  StatCard,
  RangeSelector,
  presetRange,
  type DateRange,
  TeamMemberFilter,
  HorizontalBarChart,
  TrendLineChart,
  WorkloadList,
  MemberPerformanceTable,
  CapacityWorkloadTable,
  TeamAttentionList,
  type AttentionItem,
  NeedsAttentionList,
  BacklogByAge,
  MetricGrid,
  InsightBanner,
  aggregateByCategory,
  computeSlaCompliance,
  SLA_AT_RISK_WINDOW_HOURS,
  rowsToCsv,
  downloadCsv,
  dateOnly,
} from "../features/reporting";

const tabs = ["Overview", "Team", "Volume"] as const;
type Tab = (typeof tabs)[number];

function personLabel(p: {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
}) {
  return [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email || "this person";
}

export function ReportingPage() {
  const [tab, setTab] = useState<Tab>("Overview");
  const [exportingTeam, setExportingTeam] = useState(false);
  const [range, setRange] = useState<DateRange>(() => presetRange(30));
  const [assigneeId, setAssigneeId] = useState<string | undefined>(undefined);

  const overviewQuery = useReportingOverview(range.from, range.to);
  const scoped = useReportingTickets(range.from, range.to, assigneeId);
  // The Team tab is never narrowed by the assignee filter — it's the "compare
  // everyone" view. When no filter is active these are the same query as their
  // `scoped`/`openSnapshot` counterparts, so react-query dedupes the requests.
  const teamWide = useReportingTickets(range.from, range.to, undefined);
  const { data: agentsOnDuty } = useAgentsOnDuty();
  const peopleQuery = usePeople({ search: "", isActive: true, page: 0, size: 100 });
  const people = peopleQuery.data?.content ?? [];
  const team = useReportingTeam(
    people,
    teamWide.ticketsCreated,
    teamWide.ticketsResolved,
    range.from,
    range.to,
  );
  const openSnapshot = useOpenSnapshot(assigneeId);
  const openSnapshotTeamWide = useOpenSnapshot(undefined);
  const reopened = useReopenedCount(range.from, range.to);

  const selectedPerson = people.find((p) => p.userId === assigneeId);
  const scopeName = selectedPerson ? personLabel(selectedPerson) : null;

  const samplingNote =
    scoped.createdSampleTotal > scoped.ticketsCreated.length ||
    scoped.resolvedSampleTotal > scoped.ticketsResolved.length
      ? "Charts are drawn from up to 100 tickets per window — the totals above still reflect the full count."
      : undefined;

  const totalWorkload = team.reduce((sum, u) => sum + u.openTicketCount, 0);

  // Derived support-overview metrics (assignee-filter aware).
  const netBacklog = scoped.raised - scoped.resolvedCount;
  const resolutionRate = scoped.raised > 0 ? (scoped.resolvedCount / scoped.raised) * 100 : null;
  const resolvedWithTimes = scoped.ticketsResolved.filter((t) => t.createdAt && t.resolvedAt);
  const avgResolutionMinutes =
    resolvedWithTimes.length > 0
      ? resolvedWithTimes.reduce(
          (sum, t) =>
            sum + (new Date(t.resolvedAt!).getTime() - new Date(t.createdAt!).getTime()) / 60_000,
          0,
        ) / resolvedWithTimes.length
      : null;
  const slaCompliance = computeSlaCompliance(scoped.ticketsResolved);
  const topOpenCategory = aggregateByCategory(openSnapshot.open)[0]?.label ?? null;

  // Team-tab metrics — always whole-team, never assignee-filtered.
  const teamSlaCompliance = computeSlaCompliance(teamWide.ticketsResolved);
  const coveragePct =
    agentsOnDuty && agentsOnDuty.totalEmployees > 0
      ? (agentsOnDuty.onDuty / agentsOnDuty.totalEmployees) * 100
      : null;
  const offDutyWithLoad = team
    .filter((u) => u.availabilityStatus === "OFF_DUTY" && u.openTicketCount > 0)
    .sort((a, b) => b.openTicketCount - a.openTicketCount)[0];
  const teamAttentionItems: AttentionItem[] = [
    ...(openSnapshotTeamWide.atRisk.length > 0
      ? [
          {
            key: "at-risk",
            icon: AlertTriangle,
            iconBg: "#FEF3F2",
            iconColor: "#D92D20",
            text: `${openSnapshotTeamWide.atRisk.length} ticket${openSnapshotTeamWide.atRisk.length === 1 ? "" : "s"} approaching SLA`,
          },
        ]
      : []),
    ...(offDutyWithLoad
      ? [
          {
            key: "off-duty-load",
            icon: User,
            iconBg: "#FFF6ED",
            iconColor: "#B54708",
            text: (
              <>
                <span className="font-medium">{offDutyWithLoad.name}</span> has{" "}
                {offDutyWithLoad.openTicketCount} ticket
                {offDutyWithLoad.openTicketCount === 1 ? "" : "s"} while off duty
              </>
            ),
          },
        ]
      : []),
    ...(openSnapshotTeamWide.unassignedCount > 0
      ? [
          {
            key: "unassigned",
            icon: UserX,
            iconBg: "#FFF6ED",
            iconColor: "#B54708",
            text: `${openSnapshotTeamWide.unassignedCount} ticket${openSnapshotTeamWide.unassignedCount === 1 ? "" : "s"} have no assignee`,
          },
        ]
      : []),
  ];

  function exportCsv() {
    const rows: (string | number)[][] = [];
    rows.push(["Ticketly report"]);
    rows.push(["Range", `${dateOnly(range.from)} to ${dateOnly(range.to)}`]);
    rows.push(["Team member", scopeName ?? "All team members"]);
    rows.push([]);
    rows.push(["Support overview"]);
    rows.push(["Metric", "Value"]);
    rows.push(["Open tickets", overviewQuery.data?.openTickets.value ?? ""]);
    rows.push(["Unassigned", openSnapshot.unassignedCount]);
    rows.push(["SLA at risk", openSnapshot.atRisk.length]);
    rows.push(["Overdue", openSnapshot.overdue.length]);
    rows.push(["Resolution rate (%)", resolutionRate == null ? "" : resolutionRate.toFixed(1)]);
    rows.push([
      "Avg. resolution (min)",
      avgResolutionMinutes == null ? "" : avgResolutionMinutes.toFixed(1),
    ]);
    rows.push(["SLA compliance (%)", slaCompliance == null ? "" : slaCompliance.toFixed(1)]);
    rows.push(["Reopened", reopened.count]);
    rows.push([]);
    rows.push(["By status"]);
    rows.push(["Status", "Count"]);
    scoped.byStatus.forEach((s) => rows.push([s.label, s.count]));
    rows.push([]);
    rows.push(["By priority"]);
    rows.push(["Priority", "Count"]);
    scoped.byPriority.forEach((p) => rows.push([p.priority, p.count]));
    rows.push([]);
    rows.push(["By category"]);
    rows.push(["Category", "Count"]);
    scoped.byCategory.forEach((c) => rows.push([c.label, c.count]));
    rows.push([]);
    rows.push(["By channel"]);
    rows.push(["Channel", "Count"]);
    scoped.byChannel.forEach((c) => rows.push([c.label, c.count]));
    rows.push([]);
    rows.push(["Daily trend"]);
    rows.push(["Date", "Created", "Resolved"]);
    scoped.dailyTrend.forEach((t) => rows.push([t.date, t.created, t.resolved]));
    rows.push([]);
    rows.push(["Team"]);
    rows.push([
      "User",
      "Availability",
      "Open tickets",
      "Resolved (range)",
      "Avg first response (min)",
      "Avg resolution (min)",
      "SLA compliance (%)",
    ]);
    team.forEach((u) =>
      rows.push([
        u.name,
        u.availabilityStatus,
        u.openTicketCount,
        u.resolvedInRange,
        u.avgFirstResponseMinutes == null ? "" : u.avgFirstResponseMinutes.toFixed(1),
        u.avgResolutionMinutes == null ? "" : u.avgResolutionMinutes.toFixed(1),
        u.slaCompliancePercent == null ? "" : u.slaCompliancePercent.toFixed(1),
      ]),
    );
    downloadCsv(
      `ticketly-report_${dateOnly(range.from)}_to_${dateOnly(range.to)}.csv`,
      rowsToCsv(rows),
    );
  }

  async function exportTeamReport() {
    setExportingTeam(true);
    try {
      const params = new URLSearchParams({
        start: dateOnly(range.from),
        end: dateOnly(range.to),
      });
      const res = await fetch(`/api/bff/tickets/report-team?${params.toString()}`);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? body?.error?.message ?? "Failed to generate the team report");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const fileName =
        match?.[1] ?? `Team_Performance_Report_${dateOnly(range.from)}_to_${dateOnly(range.to)}.xlsx`;

      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } finally {
      setExportingTeam(false);
    }
  }

  return (
    <AppLayout eyebrow="Insights" title="Reporting">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-8 border-b border-border">
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  "relative -mb-px pb-3 text-sm transition-colors",
                  tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t}
                {tab === t && (
                  <span className="absolute -bottom-px left-0 h-px w-full bg-primary" />
                )}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <TeamMemberFilter people={people} value={assigneeId} onChange={setAssigneeId} />
            <div className="flex flex-wrap items-center gap-2">
              <RangeSelector value={range} onChange={setRange} />
              <Button variant="outline" className="h-10 gap-1.5 rounded-full" onClick={exportCsv}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
              <Button
                variant="outline"
                className="h-10 gap-1.5 rounded-full"
                onClick={exportTeamReport}
                disabled={exportingTeam}
              >
                <Download className="h-4 w-4" /> {exportingTeam ? "Exporting…" : "Export Team Report"}
              </Button>
            </div>
          </div>
        </div>

        {scopeName && tab !== "Team" && (
          <p className="text-xs text-muted-foreground">
            Showing tickets assigned to{" "}
            <span className="font-medium text-foreground">{scopeName}</span> only.
          </p>
        )}
        {samplingNote && <p className="text-xs text-muted-foreground">{samplingNote}</p>}

        {tab === "Overview" && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-foreground">
                Support overview
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Monitor workload, service levels and team performance
              </p>
            </div>
            <InsightBanner netBacklog={netBacklog} topCategory={topOpenCategory} />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <StatCard
                label="Open tickets"
                value={
                  selectedPerson
                    ? fmtNum(team.find((u) => u.id === selectedPerson.userId)?.openTicketCount)
                    : fmtNum(overviewQuery.data?.openTickets.value)
                }
                delta={
                  selectedPerson ? undefined : fmtPct(overviewQuery.data?.openTickets.percentChange)
                }
                up={(overviewQuery.data?.openTickets.percentChange ?? 0) >= 0}
                sub={selectedPerson ? "Right now" : `vs previous ${range.label.toLowerCase()}`}
                icon={FileText}
                iconBg="#EFF4FF"
                iconColor="#175CD3"
              />
              {!selectedPerson && (
                <StatCard
                  label="Unassigned"
                  value={fmtNum(openSnapshot.unassignedCount)}
                  sub="Needs an owner"
                  icon={User}
                  iconBg="#EFF4FF"
                  iconColor="#175CD3"
                />
              )}
              <StatCard
                label="SLA at risk"
                value={fmtNum(openSnapshot.atRisk.length)}
                sub={`Due within ${SLA_AT_RISK_WINDOW_HOURS} hours`}
                icon={AlertTriangle}
                iconBg="#FFFAEB"
                iconColor="#B54708"
              />
              <StatCard
                label="Overdue"
                value={fmtNum(openSnapshot.overdue.length)}
                sub="Immediate attention"
                icon={Bell}
                iconBg="#FEF3F2"
                iconColor="#D92D20"
              />
              <StatCard
                label="Resolution rate"
                value={resolutionRate == null ? "—" : `${Math.round(resolutionRate)}%`}
                sub={range.label}
                icon={TrendingUp}
                iconBg="#ECFDF3"
                iconColor="#067647"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.7fr_1fr]">
              <ReportCard
                title="Ticket flow"
                action={
                  <div className="hidden items-center gap-6 sm:flex">
                    <div className="text-right">
                      <div className="text-xs text-muted-foreground">Created</div>
                      <div className="font-display text-lg font-semibold text-foreground">
                        {scoped.raised}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-muted-foreground">Resolved</div>
                      <div className="font-display text-lg font-semibold text-foreground">
                        {scoped.resolvedCount}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-muted-foreground">Net backlog</div>
                      <div className="font-display text-lg font-semibold text-foreground">
                        {netBacklog >= 0 ? `+${netBacklog}` : netBacklog}
                      </div>
                    </div>
                  </div>
                }
              >
                {scoped.isLoading ? (
                  <p className="py-16 text-center text-sm text-muted-foreground">Loading…</p>
                ) : (
                  <TrendLineChart data={scoped.dailyTrend} />
                )}
              </ReportCard>

              <ReportCard
                title="Needs attention"
                action={
                  <Link
                    to="/app/ticket-management"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    View queue <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                }
              >
                {openSnapshot.isLoading ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
                ) : (
                  <NeedsAttentionList
                    overdue={openSnapshot.overdue}
                    atRisk={openSnapshot.atRisk}
                    unassignedSample={openSnapshot.unassignedSample}
                  />
                )}
              </ReportCard>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <ReportCard title="Backlog by age">
                {openSnapshot.isLoading ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
                ) : (
                  <BacklogByAge tickets={openSnapshot.open} />
                )}
              </ReportCard>
              <ReportCard title="Workload by assignee" subtitle="Currently assigned open tickets">
                {peopleQuery.isLoading ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
                ) : (
                  <WorkloadList data={team} />
                )}
              </ReportCard>
              <ReportCard title="Service quality" subtitle={range.label}>
                <MetricGrid
                  metrics={[
                    {
                      label: "First response",
                      value:
                        overviewQuery.data?.averageFirstResponseMinutes.value == null
                          ? "—"
                          : `${overviewQuery.data.averageFirstResponseMinutes.value}m`,
                    },
                    { label: "Avg. resolution", value: fmtMinutes(avgResolutionMinutes) },
                    {
                      label: "SLA compliance",
                      value: slaCompliance == null ? "—" : `${Math.round(slaCompliance)}%`,
                      valueClass: "text-[#067647]",
                    },
                    { label: "Reopened", value: fmtNum(reopened.count) },
                  ]}
                />
              </ReportCard>
            </div>
          </div>
        )}

        {tab === "Team" && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-foreground">
                Team performance
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Compare capacity, workload and service quality across the support team
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <StatCard
                label="On duty"
                value={
                  agentsOnDuty ? `${agentsOnDuty.onDuty} / ${agentsOnDuty.totalEmployees}` : "—"
                }
                sub={coveragePct == null ? "Right now" : `${Math.round(coveragePct)}% coverage`}
                icon={Users}
                iconBg="#EFF4FF"
                iconColor="#175CD3"
              />
              <StatCard
                label="Open workload"
                value={fmtNum(totalWorkload)}
                sub={`${netBacklog >= 0 ? "+" : ""}${netBacklog} this period`}
                icon={FileText}
                iconBg="#EFF4FF"
                iconColor="#175CD3"
              />
              <StatCard
                label="Unassigned"
                value={fmtNum(openSnapshotTeamWide.unassignedCount)}
                sub="Needs assignment"
                icon={User}
                iconBg="#FFF6ED"
                iconColor="#B54708"
              />
              <StatCard
                label="SLA at risk"
                value={fmtNum(openSnapshotTeamWide.atRisk.length)}
                sub={`Due within ${SLA_AT_RISK_WINDOW_HOURS} hours`}
                icon={AlertTriangle}
                iconBg="#FEF3F2"
                iconColor="#D92D20"
              />
              <StatCard
                label="Team SLA"
                value={teamSlaCompliance == null ? "—" : `${Math.round(teamSlaCompliance)}%`}
                sub={range.label}
                icon={ShieldCheck}
                iconBg="#ECFDF3"
                iconColor="#067647"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.7fr_1fr]">
              <ReportCard title="Capacity & workload">
                {peopleQuery.isLoading ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
                ) : (
                  <CapacityWorkloadTable
                    team={team}
                    unassignedCount={openSnapshotTeamWide.unassignedCount}
                  />
                )}
              </ReportCard>

              <ReportCard
                title="Team attention"
                action={
                  <Button asChild size="sm" className="h-9 rounded-md">
                    <Link to="/app/ticket-management">Review queue</Link>
                  </Button>
                }
              >
                {openSnapshotTeamWide.isLoading || peopleQuery.isLoading ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
                ) : (
                  <TeamAttentionList items={teamAttentionItems} />
                )}
              </ReportCard>
            </div>

            <ReportCard
              title="Member performance"
              subtitle={`Select a member to view their full report · ${range.label.toLowerCase()}`}
            >
              <MemberPerformanceTable
                data={team}
                isLoading={peopleQuery.isLoading || teamWide.isLoading}
              />
            </ReportCard>
          </div>
        )}

        {tab === "Volume" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ReportCard title="By category" subtitle={range.label}>
              <HorizontalBarChart
                data={scoped.byCategory.map((c) => ({
                  label: c.label,
                  count: c.count,
                  color: c.color,
                }))}
              />
            </ReportCard>
            <ReportCard title="By channel" subtitle={range.label}>
              <HorizontalBarChart
                data={scoped.byChannel.map((c) => ({
                  label: c.label,
                  count: c.count,
                  color: c.color,
                }))}
              />
            </ReportCard>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
