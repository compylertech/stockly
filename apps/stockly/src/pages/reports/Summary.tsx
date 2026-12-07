import { ChevronRight, CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { Pager, usePaged } from "../../components/ui";
import { Columns, Kpi, Legend, Ranked, SERIES, Trend } from "../../components/charts";
import { fq, money, pageAccess, pageOfPath } from "../../lib/domain";
import {
  approvalRecords,
  approvalStats,
  attention,
  change,
  checkStats,
  checksPerBucket,
  countStats,
  departmentStats,
  dayKey,
  duration,
  lossItems,
  percent,
  postedMoves,
  previous,
  reusableLosses,
  totals,
  type Attention,
} from "../../lib/metrics";
import { useWs } from "../../lib/store";
import { type StockReport } from "../../server/api";
import { bucketSeries } from "./series";
import { Card, type Filters } from "./shared";

export function Summary({ f, sums: remote, openDept, openPerson }: { f: Filters; sums: StockReport | null; openDept: (dept: string) => void; openPerson: (id: string) => void }) {
  const { s, me, L } = useWs();
  const before = previous(f.range);
  const moves = postedMoves(s, f.range, f.dept);
  // On a server the sums come from it, added up over the whole period rather than over the movements this screen holds.
  const now = remote?.now ?? totals(s, moves);
  const prior = remote?.before ?? totals(s, postedMoves(s, before, f.dept));
  const records = approvalRecords(s);
  const inDept = records.filter((r) => !f.dept || r.dept === f.dept);
  const approvals = approvalStats(inDept, f.range);
  const priorApprovals = approvalStats(inDept, before);
  const counts = countStats(s, f.range, { dept: f.dept });
  const priorCounts = countStats(s, before, { dept: f.dept });
  const checks = checkStats(s, f.range);
  const perBucket = checksPerBucket(s, f.buckets);
  const local = bucketSeries(s, moves, records, f);
  const series = remote
    ? {
        ...local,
        // A bucket takes the local days that fall inside it.
        ...(() => {
          const inside = (b: (typeof f.buckets)[number]) =>
            remote.days.filter((d) => d.day >= dayKey(b.t0, s.cfg.timezone) && d.day < dayKey(b.t1, s.cfg.timezone));
          const sum = (key: "used" | "writeOffs" | "shortfall") => f.buckets.map((b) => inside(b).reduce((n, d) => n + d[key], 0));
          return { used: sum("used"), writeOffs: sum("writeOffs"), shortfall: sum("shortfall") };
        })(),
      }
    : local;
  const items = attention(s, f.range, f.dept, f.people, money);
  const itemPage = usePaged(items, "panel", `${f.range.t0}|${f.range.t1}|${f.dept}`);
  const labels = f.buckets.map((b) => b.label);
  const full = f.buckets.map((b) => b.full);
  const unit = f.buckets[0]?.unit ?? "day";
  const losses = [
    { name: "Write-offs", values: series.writeOffs, color: SERIES[1] },
    { name: "Count shortfall", values: series.shortfall, color: SERIES[2] },
  ];
  const checkSeries = [
    { name: L.checklists, values: perBucket.checks },
    { name: "Findings", values: perBucket.findings, color: SERIES[1] },
  ];
  const written = reusableLosses(s, f.range);
  const depts = (
    remote
      ? remote.byDepartment.map((d) => ({ dept: d.department, now: d.now, before: d.before }))
      : departmentStats(s, f.range)
  )
    .filter((d) => (!f.dept || d.dept === f.dept) && d.now.losses > 0)
    .sort((a, b) => b.now.losses - a.now.losses);
  const worst = remote
    ? remote.lossItems.map((x) => ({ key: x.itemId, name: x.name, value: x.value, qty: x.qty, unit: x.unit, mainReason: x.mainReason }))
    : lossItems(s, moves).map((x) => ({ key: x.item.id, name: x.item.name, value: x.value, qty: x.qty, unit: x.item.unit, mainReason: x.mainReason }));

  const openLink = (item: Attention) => {
    const className = "inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-primary hover:underline";
    const body = (
      <>
        Open <ChevronRight className="h-3.5 w-3.5" />
      </>
    );
    const target = item.open;
    if (target.kind === "page")
      return pageAccess(s, me)[pageOfPath(target.path)] ? (
        <Link to={target.path} className={className} aria-label={`Open: ${item.subject}`}>
          {body}
        </Link>
      ) : null;
    return (
      <button
        type="button"
        className={className}
        aria-label={`Open ${item.subject}`}
        onClick={() => (target.kind === "dept" ? openDept(target.dept) : openPerson(target.id))}
      >
        {body}
      </button>
    );
  };

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Stock used"
          value={money(now.used)}
          change={change(now.used, prior.used)}
          good="none"
          prevLabel={f.prevLabel}
          hint="Issues, sales and recipe deductions at cost"
        />
        <Kpi
          label="Losses"
          value={money(now.losses)}
          change={change(now.losses, prior.losses)}
          good="down"
          prevLabel={f.prevLabel}
          hint={`Loss rate ${percent(now.lossRate)}`}
        />
        <Kpi
          label="Approval turnaround"
          value={approvals.decided ? duration(approvals.avgHours) : "—"}
          change={approvals.decided && priorApprovals.decided ? change(approvals.avgHours, priorApprovals.avgHours) : undefined}
          good="down"
          prevLabel={f.prevLabel}
          hint={approvals.decided ? `${percent(approvals.within24)} within 24 h · ${approvals.rejected} rejected` : "No decisions in this period"}
        />
        <Kpi
          label="Count accuracy"
          value={counts.lines ? percent(counts.accuracy) : "—"}
          change={counts.lines && priorCounts.lines ? change(counts.accuracy, priorCounts.accuracy) : undefined}
          prevLabel={f.prevLabel}
          hint={counts.lines ? `${counts.lines} lines · ${counts.counts} counts · ${counts.off} off` : "No stock counts in this period"}
        />
      </div>

      <Card title="Needs attention" sub="Raised automatically from this period's figures">
        {items.length ? (
          <>
            <ul className="divide-y divide-border">
              {itemPage.rows.map((item, i) => (
                <li key={i} className="flex items-start gap-3 py-3 text-sm">
                  {item.tone === "danger" ? (
                    <CircleAlert aria-label="Urgent" className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                  ) : (
                    <TriangleAlert aria-label="Warning" className="mt-0.5 h-4 w-4 shrink-0 text-[#DC6803]" />
                  )}
                  <span className="min-w-0 flex-1">
                    <b>{item.subject}</b>
                    {item.text}
                  </span>
                  {openLink(item)}
                </li>
              ))}
            </ul>
            <Pager {...itemPage.pager} noun="items" className="-mx-6 -mb-6 mt-2" />
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CircleCheck className="h-4 w-4 text-success" /> Nothing out of line in this period.
          </p>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title={`Stock used per ${unit}`} sub={`Value at cost, ${s.cfg.currency}`}>
          <Trend labels={labels} full={full} values={series.used} fmt={money} label="Stock used" empty="No stock used in this period." />
        </Card>
        <Card title={`Losses per ${unit}`} sub={`Value at cost, ${s.cfg.currency}`} legend={<Legend series={losses} />}>
          <Columns labels={labels} full={full} series={losses} fmt={money} label="Losses" empty="No losses in this period." />
        </Card>
        <Card title={`Losses by ${L.department.toLowerCase()}`} sub="With the share of what the team used that was lost">
          <Ranked
            color={SERIES[1]}
            fmt={money}
            empty="No losses recorded."
            rows={depts.map((d) => ({
              key: d.dept,
              label: (
                <button type="button" className="hover:underline" onClick={() => openDept(d.dept)}>
                  {d.dept}
                </button>
              ),
              value: d.now.losses,
              note: `Loss rate ${percent(d.now.lossRate)}${d.before.lossRate ? ` · was ${percent(d.before.lossRate)}` : ""}`,
            }))}
          />
        </Card>
        <Card title="Items losing the most" sub="Biggest reason shown under each item">
          <Ranked
            color={SERIES[1]}
            fmt={money}
            empty="No losses recorded."
            rows={worst.map((x) => ({
              key: x.key,
              label: x.name,
              value: x.value,
              note: `${fq(x.qty)} ${x.unit} · mostly “${x.mainReason}”`,
            }))}
          />
        </Card>
        <Card title={`Approval turnaround per ${unit}`} sub="Average hours from request to decision">
          <Columns
            labels={labels}
            full={full}
            series={[{ name: "Average hours", values: series.approvalHours }]}
            fmt={(n) => (n ? duration(n) : "No decisions")}
            label="Approval turnaround"
            empty="No decisions in this period."
          />
        </Card>
        {s.cfg.modules.checklists && (
          <Card
            title={`${L.checklists} and findings per ${unit}`}
            sub={`${checks.checks} done · ${percent(checks.clean)} with no findings · issues fixed in ${checks.avgFixHours ? duration(checks.avgFixHours) : "—"} on average`}
            legend={<Legend series={checkSeries} />}
          >
            <Columns
              labels={labels}
              full={full}
              series={checkSeries}
              stacked={false}
              fmt={fq}
              label={`${L.checklists} and findings`}
              empty={`No ${L.checklists.toLowerCase()} in this period.`}
            />
          </Card>
        )}
      </div>

      {s.cfg.modules.reusables && (
        <Card title={`${L.reusable} written off by size`} sub={`${written.total} pieces this period · ${reusableLosses(s, before).total} the period before`}>
          <Ranked
            color={SERIES[2]}
            fmt={(n) => `${fq(n)} pcs`}
            empty="Nothing written off."
            rows={written.bySize.map(({ item, qty }) => ({ key: item.id, label: `${item.name} · ${item.size}`, value: qty }))}
          />
        </Card>
      )}
    </>
  );
}
