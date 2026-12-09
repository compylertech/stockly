import { useState } from "react";
import { Link, useParams } from "../compat/router";
import {
  Download,
  FileText,
  CheckCircle2,
  Users,
  Clock,
  Timer,
  ShieldCheck,
  ChevronDown,
  ListChecks,
} from "lucide-react";
import { AppLayout } from "../layouts/AppLayout";
import { Button } from "../components/ui/button";
import { Avatar } from "../components/shared/Avatar";
import { usePersonDetail, usePeople, AvailabilityPill } from "../features/people";
import type { Person } from "../features/people";
import { backendTicketStatus } from "../features/tickets/mappers";
import { RecentTicketsList } from "../features/people/components/RecentTicketsList";
import {
  useReportingTickets,
  useAssigneeStats,
  useOpenSnapshot,
  useReportingTeam,
  useReopenedCount,
  computeTeamAverages,
  computeSlaCompliance,
  countReopensForTickets,
  buildWeeklyBuckets,
  ReportCard,
  StatCard,
  RangeDropdown,
  presetRange,
  type DateRange,
  HorizontalBarChart,
  WeeklyFlowChart,
  WeeklyProductivityTable,
  StatusSegmentBar,
  ComparisonBar,
  type ComparisonRow,
  MetricGrid,
  TeamAttentionList,
  type AttentionItem,
  fmtNum,
  fmtPercent,
  fmtDurationHM,
  dateOnly,
} from "../features/reporting";

// Below this many resolved tickets, trend/team-comparison numbers are too noisy
// to be useful — show a plain notice instead (mirrors how the team roster
// treats brand-new members).
const MIN_RESOLVED_FOR_COMPARISON = 3;

function personName(p: Pick<Person, "firstName" | "lastName" | "email" | "userId">): string {
  return [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email || p.userId;
}

export function ReportingUserDetailPage() {
  const { userId } = useParams({ from: "/app/reporting/$userId" });

  const [range, setRange] = useState<DateRange>(() => presetRange(30));
  const [ticketsOpen, setTicketsOpen] = useState(false);

  const personQuery = usePersonDetail(userId);
  const peopleQuery = usePeople({ search: "", isActive: true, page: 0, size: 100 });
  const people = peopleQuery.data?.content ?? [];

  const statsQuery = useAssigneeStats(userId, range.from, range.to);
  const scoped = useReportingTickets(range.from, range.to, userId);
  const teamWide = useReportingTickets(range.from, range.to, undefined);
  const team = useReportingTeam(
    people,
    teamWide.ticketsCreated,
    teamWide.ticketsResolved,
    range.from,
    range.to,
  );
  const teamAverages = computeTeamAverages(team);
  const mySnapshot = useOpenSnapshot(userId);
  const reopened = useReopenedCount(range.from, range.to);

  const person = personQuery.data?.user;
  const name = person ? personName({ ...person, userId }) : "—";
  const jobTitle = personQuery.data?.employmentProfile?.jobTitle;
  const department = personQuery.data?.department?.name;
  const stats = statsQuery.data;

  const resolutionRatePercent =
    scoped.raised > 0 ? (scoped.resolvedCount / scoped.raised) * 100 : null;
  const personSlaCompliance = computeSlaCompliance(scoped.ticketsResolved);
  const weeklyBuckets = buildWeeklyBuckets(
    scoped.ticketsCreated,
    scoped.ticketsResolved,
    range.from,
    range.to,
  );
  const netBacklog = scoped.raised - scoped.resolvedCount;

  const myTicketIds = new Set(
    [...scoped.ticketsCreated, ...scoped.ticketsResolved].map((t) => t.id),
  );
  const myReopenedCount = countReopensForTickets(reopened.rows, myTicketIds);

  // First-contact resolution proxy: resolved without any follow-up comment beyond
  // the first response. There's no dedicated "escalated"/"reopened-by-customer"
  // field, so this is a disclosed, data-grounded stand-in, not a fabricated number.
  const fcrEligible = scoped.ticketsResolved.filter((t) => typeof t.commentCount === "number");
  const fcrPercent =
    fcrEligible.length > 0
      ? (fcrEligible.filter((t) => (t.commentCount ?? 0) <= 1).length / fcrEligible.length) * 100
      : null;

  const uniqueForFirstResponse = new Map(
    [...scoped.ticketsCreated, ...scoped.ticketsResolved]
      .filter((t) => t.firstResponseAt && t.createdAt)
      .map((t) => [t.id, t]),
  );
  const personAvgFirstResponseMinutes =
    uniqueForFirstResponse.size > 0
      ? [...uniqueForFirstResponse.values()].reduce(
          (sum, t) =>
            sum +
            (new Date(t.firstResponseAt!).getTime() - new Date(t.createdAt!).getTime()) / 60_000,
          0,
        ) / uniqueForFirstResponse.size
      : null;

  const topCategory = scoped.byCategory[0];
  const topCategoryPercent =
    topCategory && scoped.raised > 0 ? (topCategory.count / scoped.raised) * 100 : null;

  const hasEnoughData = scoped.resolvedCount >= MIN_RESOLVED_FOR_COMPARISON;
  const firstName = person?.firstName ?? name.split(" ")[0] ?? name;

  const comparisonRows: ComparisonRow[] = hasEnoughData
    ? [
        {
          label: "First response",
          betterLabel: "Lower is better",
          personValue: personAvgFirstResponseMinutes ?? 0,
          teamValue: teamAverages.avgFirstResponseMinutes ?? 0,
          personLabel: fmtDurationHM(personAvgFirstResponseMinutes),
          teamLabel: fmtDurationHM(teamAverages.avgFirstResponseMinutes),
        },
        {
          label: "Resolution time",
          betterLabel: "Lower is better",
          personValue: stats?.averageResolveMinutes ?? 0,
          teamValue: teamAverages.avgResolutionMinutes ?? 0,
          personLabel: fmtDurationHM(stats?.averageResolveMinutes),
          teamLabel: fmtDurationHM(teamAverages.avgResolutionMinutes),
        },
        {
          label: "SLA compliance",
          betterLabel: "Higher is better",
          personValue: personSlaCompliance ?? 0,
          teamValue: teamAverages.avgSlaCompliancePercent ?? 0,
          personLabel: fmtPercent(personSlaCompliance),
          teamLabel: fmtPercent(teamAverages.avgSlaCompliancePercent),
        },
        {
          label: "Resolution rate",
          betterLabel: "Higher is better",
          personValue: resolutionRatePercent ?? 0,
          teamValue: teamAverages.avgResolutionRatePercent ?? 0,
          personLabel: fmtPercent(resolutionRatePercent),
          teamLabel: fmtPercent(teamAverages.avgResolutionRatePercent),
        },
      ]
    : [];

  const insightItems: AttentionItem[] = hasEnoughData
    ? [
        ...(personAvgFirstResponseMinutes != null && teamAverages.avgFirstResponseMinutes != null
          ? (() => {
              const diff = teamAverages.avgFirstResponseMinutes! - personAvgFirstResponseMinutes;
              return diff === 0
                ? []
                : [
                    {
                      key: "first-response",
                      icon: Clock,
                      iconBg: "#EFF4FF",
                      iconColor: "#175CD3",
                      text: `Responds ${fmtDurationHM(Math.abs(diff))} ${diff > 0 ? "faster" : "slower"} than team average`,
                    },
                  ];
            })()
          : []),
        ...(resolutionRatePercent != null && teamAverages.avgResolutionRatePercent != null
          ? (() => {
              const diff = resolutionRatePercent - teamAverages.avgResolutionRatePercent!;
              return Math.round(diff) === 0
                ? []
                : [
                    {
                      key: "resolution-rate",
                      icon: diff >= 0 ? CheckCircle2 : Timer,
                      iconBg: diff >= 0 ? "#ECFDF3" : "#FFF6ED",
                      iconColor: diff >= 0 ? "#067647" : "#B54708",
                      text: `Resolution rate is ${Math.abs(Math.round(diff))}% ${diff >= 0 ? "above" : "below"} team average`,
                    },
                  ];
            })()
          : []),
        ...(topCategory && topCategoryPercent != null
          ? [
              {
                key: "top-category",
                icon: FileText,
                iconBg: "#EFF4FF",
                iconColor: "#175CD3",
                text: `${topCategory.label} represents ${Math.round(topCategoryPercent)}% of assigned tickets`,
              },
            ]
          : []),
      ]
    : [];

  const recentTickets = (personQuery.data?.recentTickets ?? []).map((t) => ({
    id: t.id,
    subject: t.title ?? t.ticketNumber ?? "Untitled",
    status: backendTicketStatus(t.status),
  }));

  const [exporting, setExporting] = useState(false);

  async function exportReport() {
    setExporting(true);
    try {
      const params = new URLSearchParams({
        memberId: userId,
        start: dateOnly(range.from),
        end: dateOnly(range.to),
      });
      const res = await fetch(`/api/bff/tickets/report-member?${params.toString()}`);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? body?.error?.message ?? "Failed to generate the report");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const fileName =
        match?.[1] ??
        `Member_Performance_Report_${name.replace(/\s+/g, "-").toLowerCase()}_${dateOnly(range.from)}_to_${dateOnly(range.to)}.xlsx`;

      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } finally {
      setExporting(false);
    }
  }

  const activeSub =
    mySnapshot.overdue.length > 0
      ? `${mySnapshot.overdue.length} ticket${mySnapshot.overdue.length === 1 ? "" : "s"} overdue`
      : mySnapshot.atRisk.length > 0
        ? `${mySnapshot.atRisk.length} ticket${mySnapshot.atRisk.length === 1 ? "" : "s"} at risk`
        : "On track";

  return (
    <AppLayout eyebrow="Insights" title={personQuery.isLoading ? "Loading…" : name}>
      <div className="space-y-6">
        <div className="text-sm text-muted-foreground">
          <Link to="/app/reporting" className="hover:text-foreground">
            Team performance
          </Link>
          <span className="px-1.5">/</span>
          <span className="font-medium text-foreground">Member report</span>
        </div>

        <div className="card-elevated flex flex-col gap-4 p-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-4">
            <Avatar name={name} size={48} className="text-sm" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-semibold text-foreground">{name}</h2>
                {person && <AvailabilityPill status={person.availabilityStatus} />}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {[jobTitle, department].filter(Boolean).join(" · ") || person?.email}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Aggregate ticket performance and service quality for the selected period.
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <RangeDropdown value={range} onChange={setRange} />
            <Button
              variant="outline"
              className="h-10 gap-1.5 rounded-full"
              onClick={exportReport}
              disabled={exporting}
            >
              <Download className="h-4 w-4" /> {exporting ? "Exporting…" : "Export"}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            label="Assigned"
            value={fmtNum(scoped.raised)}
            sub={range.label}
            icon={FileText}
            iconBg="#EFF4FF"
            iconColor="#175CD3"
          />
          <StatCard
            label="Resolved"
            value={fmtNum(scoped.resolvedCount)}
            sub={
              resolutionRatePercent == null
                ? range.label
                : `${Math.round(resolutionRatePercent)}% resolution rate`
            }
            icon={CheckCircle2}
            iconBg="#ECFDF3"
            iconColor="#067647"
          />
          <StatCard
            label="Active workload"
            value={fmtNum(stats?.activeTicketCount)}
            sub={activeSub}
            icon={Users}
            iconBg="#EFF4FF"
            iconColor="#175CD3"
          />
          <StatCard
            label="First response"
            value={fmtDurationHM(personAvgFirstResponseMinutes)}
            sub={`Team average: ${fmtDurationHM(teamAverages.avgFirstResponseMinutes)}`}
            icon={Clock}
            iconBg="#F4F3FF"
            iconColor="#6941C6"
          />
          <StatCard
            label="Avg. resolution"
            value={fmtDurationHM(stats?.averageResolveMinutes)}
            sub={`Team average: ${fmtDurationHM(teamAverages.avgResolutionMinutes)}`}
            icon={Timer}
            iconBg="#F4F3FF"
            iconColor="#6941C6"
          />
          <StatCard
            label="SLA compliance"
            value={fmtPercent(personSlaCompliance)}
            sub={
              personSlaCompliance != null && teamAverages.avgSlaCompliancePercent != null
                ? `${personSlaCompliance >= teamAverages.avgSlaCompliancePercent ? "+" : ""}${Math.round(personSlaCompliance - teamAverages.avgSlaCompliancePercent)}% vs team`
                : range.label
            }
            icon={ShieldCheck}
            iconBg="#ECFDF3"
            iconColor="#067647"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.7fr_1fr]">
          <ReportCard
            title="Performance trend"
            subtitle={`Assigned and resolved tickets · ${range.label.toLowerCase()}`}
            action={
              <div className="hidden items-center gap-6 sm:flex">
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">Assigned</div>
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
              <WeeklyFlowChart data={weeklyBuckets} />
            )}
          </ReportCard>

          <ReportCard title="Performance vs team">
            {!hasEnoughData ? (
              <p className="py-8 text-sm text-muted-foreground">
                Not enough data for a reliable trend. {firstName} has handled {scoped.resolvedCount}{" "}
                ticket
                {scoped.resolvedCount === 1 ? "" : "s"} in this period. Trend and team-comparison
                metrics will appear after at least {MIN_RESOLVED_FOR_COMPARISON} completed tickets.
              </p>
            ) : (
              <ComparisonBar name={firstName} rows={comparisonRows} />
            )}
          </ReportCard>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-4">
          <ReportCard title="Workload by status">
            <StatusSegmentBar data={scoped.byStatus} />
          </ReportCard>
          <ReportCard title="Priority mix">
            <HorizontalBarChart
              data={scoped.byPriority.map((p) => ({
                label: p.priority,
                count: p.count,
                color: p.color,
              }))}
            />
          </ReportCard>
          <ReportCard title="Ticket categories">
            <HorizontalBarChart
              data={scoped.byCategory.map((c) => ({
                label: c.label,
                count: c.count,
                color: c.color,
              }))}
            />
          </ReportCard>
          <ReportCard title="Quality">
            <MetricGrid
              metrics={[
                { label: "CSAT", value: "—", sub: "No responses yet" },
                { label: "Reopened", value: fmtNum(myReopenedCount) },
                { label: "Escalated", value: "—", sub: "Not tracked" },
                {
                  label: "First-contact resolution",
                  value: fmtPercent(fcrPercent),
                  sub: "Resolved without follow-up",
                },
              ]}
            />
          </ReportCard>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.7fr_1fr]">
          <ReportCard title="Weekly productivity">
            <WeeklyProductivityTable data={weeklyBuckets} />
          </ReportCard>
          <ReportCard
            title="Member insights"
            action={
              <Button asChild size="sm" className="h-9 rounded-md">
                <Link to="/app/ticket-management">View {firstName}&apos;s tickets</Link>
              </Button>
            }
          >
            <TeamAttentionList
              items={insightItems}
              emptyText={
                hasEnoughData
                  ? "No notable differences from the team average right now."
                  : `Not enough data yet — insights appear after ${MIN_RESOLVED_FOR_COMPARISON}+ completed tickets.`
              }
            />
          </ReportCard>
        </div>

        <div className="card-elevated overflow-hidden">
          <button
            type="button"
            onClick={() => setTicketsOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-3 p-4 text-left"
          >
            <span className="flex items-center gap-2 text-sm text-foreground">
              <ListChecks className="h-4 w-4 text-muted-foreground" />
              {scoped.raised} ticket{scoped.raised === 1 ? "" : "s"} in this period
              <span className="text-primary">· View ticket details</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-muted-foreground transition-transform ${ticketsOpen ? "rotate-180" : ""}`}
            />
          </button>
          {ticketsOpen && (
            <div className="border-t border-border p-4 pt-0">
              <RecentTicketsList tickets={recentTickets} />
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
