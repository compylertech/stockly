// The rows behind each report tab, used by "Copy as CSV" as the charts' table view.
import { fdt, round3, userName, type AuditEntry, type WorkspaceState } from "../../lib/domain";
import { approvalRecords, checksPerBucket, classify, departmentStats, isShortfall, moveCost, percent, postedMoves, stockSummary } from "../../lib/metrics";
import { type Table } from "./csv";
import { type Filters } from "./shared";
import { bucketSeries } from "./series";

export function summaryTable(s: WorkspaceState, f: Filters): Table {
  const { used, writeOffs, shortfall, approvalHours } = bucketSeries(s, postedMoves(s, f.range, f.dept), approvalRecords(s), f);
  const checks = checksPerBucket(s, f.buckets);
  return [
    ["Period", `Used (${s.cfg.currency})`, "Write-offs", "Count shortfall", "Average approval (h)", s.cfg.labels.checklists, "Findings"],
    ...f.buckets.map((b, i) => [
      b.full,
      round3(used[i]),
      round3(writeOffs[i]),
      round3(shortfall[i]),
      round3(approvalHours[i]),
      checks.checks[i],
      checks.findings[i],
    ]),
  ];
}

export function departmentTable(s: WorkspaceState, f: Filters): Table {
  return [
    [
      s.cfg.labels.department,
      "Used",
      "Write-offs",
      "Count shortfall",
      "Loss rate",
      "Previous loss rate",
      "Count accuracy",
      "Low stock items",
      "Waiting approval",
    ],
    ...departmentStats(s, f.range)
      .filter((d) => !f.dept || d.dept === f.dept)
      .map((d) => [
        d.dept,
        round3(d.now.used),
        round3(d.now.writeOffs),
        round3(d.now.shortfall),
        percent(d.now.lossRate),
        percent(d.before.lossRate),
        d.counts.lines ? percent(d.counts.accuracy) : "",
        d.low,
        d.pending,
      ]),
  ];
}

export function teamTable(s: WorkspaceState, f: Filters, dept: string): Table {
  const moves = postedMoves(s, f.range, dept);
  return [
    ["Item", "SKU", "Used", "Lost"],
    ...s.items
      .filter((i) => i.dept === dept)
      .map((i) => {
        const mine = moves.filter((m) => m.item === i.id);
        const sum = (list: typeof mine) => round3(list.reduce((n, m) => n + moveCost(s, m), 0));
        return [
          i.name,
          i.sku,
          sum(mine.filter((m) => classify(s, m.type) === "used")),
          sum(mine.filter((m) => classify(s, m.type) === "writeOff" || isShortfall(m))),
        ];
      }),
  ];
}

export function peopleTable(s: WorkspaceState, f: Filters): Table {
  return [
    [
      "Person",
      "Role",
      s.cfg.labels.department,
      "Active days",
      "Actions",
      "Movements",
      "Used value",
      "Write-off requests",
      "Write-off value",
      "Approvals decided",
      "Average decision (h)",
      "Count lines",
      "Count accuracy",
      s.cfg.labels.checklists,
      "Findings",
      "Issues fixed",
    ],
    ...f.people.map((p) => [
      p.user.name,
      p.role,
      p.user.dept,
      p.activeDays,
      p.actions,
      p.moves,
      round3(p.usedValue),
      p.lossRequests,
      round3(p.lossValue),
      p.decided,
      round3(p.avgDecisionHours),
      p.counts.lines,
      p.counts.lines ? percent(p.counts.accuracy) : "",
      p.checks,
      p.findings,
      p.issuesFixed,
    ]),
  ];
}

export const auditTable = (s: WorkspaceState, entries: AuditEntry[]): Table => [
  ["When", "Who", "Action", "Detail"],
  ...entries.map((e) => [fdt(e.ts), userName(s, e.actor), e.action, e.detail]),
];

export function stockTable(s: WorkspaceState, f: Filters): Table {
  const { types, rows } = stockSummary(s, f.range, f.dept);
  return [
    ["Item", "SKU", s.cfg.labels.department, "Unit", ...types.map((t) => t.label), "Adjusted", "Balance now", `Value (${s.cfg.currency})`],
    ...rows.map((r) => [r.item.name, r.item.sku, r.item.dept, r.item.unit, ...r.byType, r.adjusted, r.balance, round3(r.value)]),
  ];
}

/** Audit entries in the period that this person may see, newest first. */
export function auditEntries(s: WorkspaceState, f: Filters, me: string, query = ""): AuditEntry[] {
  const needle = query.trim().toLowerCase();
  return s.audit
    .filter(
      (e) =>
        e.ts >= f.range.t0 &&
        e.ts < f.range.t1 &&
        (f.oversight || e.actor === me) &&
        (!needle || `${e.action} ${e.detail} ${userName(s, e.actor)}`.toLowerCase().includes(needle)),
    )
    .sort((a, b) => b.ts - a.ts);
}
