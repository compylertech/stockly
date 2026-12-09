export { useReportingOverview } from "./hooks/useReportingOverview";
export { useReportingTickets, aggregateByCategory } from "./hooks/useReportingTickets";
export type {
  StatusSlice,
  PrioritySlice,
  CategorySlice,
  ChannelSlice,
  TrendPoint,
} from "./hooks/useReportingTickets";
export { useReportingTeam, computeTeamAverages } from "./hooks/useReportingTeam";
export type { TeamRow, TeamAverages } from "./hooks/useReportingTeam";
export { useAssigneeStats } from "./hooks/useAssigneeStats";
export { useOpenSnapshot } from "./hooks/useOpenSnapshot";
export type { FlaggedTicket } from "./hooks/useOpenSnapshot";
export { useReopenedCount, countReopensForTickets } from "./hooks/useReopenedCount";

export { ReportCard } from "./components/ReportCard";
export { ReportingKpis, fmtNum, fmtPct } from "./components/ReportingKpis";
export type { Stat } from "./components/ReportingKpis";
export { StatCard } from "./components/StatCard";
export { RangeSelector, presetRange } from "./components/RangeSelector";
export type { DateRange } from "./components/RangeSelector";
export { RangeDropdown } from "./components/RangeDropdown";
export { TeamMemberFilter } from "./components/TeamMemberFilter";
export { HorizontalBarChart } from "./components/HorizontalBarChart";
export { TrendLineChart } from "./components/TrendLineChart";
export { WorkloadList } from "./components/WorkloadList";
export { MemberPerformanceTable } from "./components/MemberPerformanceTable";
export { CapacityWorkloadTable } from "./components/CapacityWorkloadTable";
export { TeamAttentionList } from "./components/TeamAttentionList";
export type { AttentionItem } from "./components/TeamAttentionList";
export { Sparkline } from "./components/Sparkline";
export { NeedsAttentionList } from "./components/NeedsAttentionList";
export { BacklogByAge } from "./components/BacklogByAge";
export { MetricGrid } from "./components/MetricGrid";
export type { GridMetric } from "./components/MetricGrid";
export { InsightBanner } from "./components/InsightBanner";
export { ComparisonBar } from "./components/ComparisonBar";
export type { ComparisonRow } from "./components/ComparisonBar";
export { StatusSegmentBar } from "./components/StatusSegmentBar";
export { WeeklyFlowChart } from "./components/WeeklyFlowChart";
export { WeeklyProductivityTable } from "./components/WeeklyProductivityTable";

export { rowsToCsv, downloadCsv } from "./lib/csvExport";
export { dateOnly } from "./lib/dates";
export {
  slaDueDate,
  hoursBetween,
  computeSlaCompliance,
  SLA_HOURS,
  SLA_AT_RISK_WINDOW_HOURS,
} from "./lib/sla";
export { DEFAULT_CAPACITY } from "./lib/capacity";
export { fmtMinutes, fmtPercent, fmtDurationHM } from "./lib/format";
export { buildWeeklyBuckets } from "./lib/weekly";
export type { WeekBucket } from "./lib/weekly";
