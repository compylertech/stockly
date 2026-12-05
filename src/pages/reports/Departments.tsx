import { ArrowLeft, ChevronRight } from "lucide-react";
import { Columns, Kpi, Legend, Ranked, SERIES, ShareBar, Trend } from "../../components/charts";
import { Avatar, Button, Pager, Pill, Section, Td, Th, cx, usePaged } from "../../components/ui";
import { fq, money, onHand, userName, standingMoves } from "../../lib/domain";
import {
  ACCURACY_TARGET,
  LOSS_RATE_WARN,
  approvalRecords,
  approvalStats,
  change,
  classify,
  countStats,
  departmentStats,
  duration,
  foldOther,
  isShortfall,
  lossReasons,
  moveCost,
  moveDept,
  percent,
  postedMoves,
  previous,
  totals,
} from "../../lib/metrics";
import { useWs } from "../../lib/store";
import { bucketSeries } from "./series";
import { Card, type Filters } from "./shared";

function LossRate({ current, before }: { current: number; before: number }) {
  const worse = current > before + 0.005;
  const better = current < before - 0.005;
  return (
    <span className="inline-flex items-center gap-2">
      <span className={cx(current > LOSS_RATE_WARN && "font-medium text-[#B42318]")}>{percent(current)}</span>
      {before > 0 && (
        <span className={cx("text-xs", worse ? "text-[#B42318]" : better ? "text-success" : "text-muted-foreground")}>
          {worse ? "▲" : better ? "▼" : "•"} was {percent(before)}
        </span>
      )}
    </span>
  );
}

export function DepartmentTable({ f, onOpen }: { f: Filters; onOpen: (dept: string) => void }) {
  const { s, me, L } = useWs();
  const rows = departmentStats(s, f.range).filter((d) => !f.dept || d.dept === f.dept);
  const { rows: shown, pager } = usePaged(rows, "main", f.dept);
  return (
    <Section title={`${L.department} comparison`} sub="Select a row for the full team report" pad={false}>
      <div tabIndex={0} className="overflow-x-auto">
        <table className="w-full min-w-[960px]">
          <thead className="bg-[#FCFCFD]">
            <tr>
              <Th>{L.department}</Th>
              <Th right>Used</Th>
              <Th right>Losses</Th>
              <Th right>Loss rate</Th>
              <Th right>Count accuracy</Th>
              <Th right>Low stock</Th>
              <Th right>Waiting approval</Th>
              <Th>People active</Th>
              <Th />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((d) => {
              // Without oversight rights, other people's activity is not shown.
              const people = d.contributors.filter((id) => f.oversight || id === me.id);
              return (
                <tr
                  key={d.dept}
                  tabIndex={0}
                  className="cursor-pointer hover:bg-[#FCFCFD]"
                  onClick={() => onOpen(d.dept)}
                  onKeyDown={(e) => e.key === "Enter" && onOpen(d.dept)}
                >
                  <Td className="whitespace-nowrap font-medium">{d.dept}</Td>
                  <Td right>{money(d.now.used)}</Td>
                  <Td right>{money(d.now.losses)}</Td>
                  <Td right>
                    <LossRate current={d.now.lossRate} before={d.before.lossRate} />
                  </Td>
                  <Td right>
                    {d.counts.lines ? (
                      <span className={cx(d.counts.accuracy < ACCURACY_TARGET && "font-medium text-[#B42318]")}>{percent(d.counts.accuracy)}</span>
                    ) : (
                      <span className="text-muted-foreground">No counts</span>
                    )}
                  </Td>
                  <Td right>{d.low ? <Pill tone="warning">{d.low} low</Pill> : "0"}</Td>
                  <Td right>{d.pending}</Td>
                  <Td>
                    <div className="flex gap-0.5">
                      {people.slice(0, 5).map((id) => (
                        <span key={id} title={userName(s, id)} className="rounded-full ring-2 ring-white">
                          <Avatar name={userName(s, id)} size={24} />
                        </span>
                      ))}
                      {!people.length && <span className="text-sm text-muted-foreground">—</span>}
                    </div>
                  </Td>
                  <Td>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager {...pager} noun="rows" />
    </Section>
  );
}

export function TeamReport({ f, dept, onBack, openPerson }: { f: Filters; dept: string; onBack: () => void; openPerson: (id: string) => void }) {
  const { s, me, L } = useWs();
  const before = previous(f.range);
  const moves = postedMoves(s, f.range, dept);
  const now = totals(s, moves);
  const prior = totals(s, postedMoves(s, before, dept));
  const records = approvalRecords(s).filter((r) => r.dept === dept);
  const approvals = approvalStats(records, f.range);
  const priorApprovals = approvalStats(records, before);
  const counts = countStats(s, f.range, { dept });
  const priorCounts = countStats(s, before, { dept });
  const series = bucketSeries(s, moves, records, { ...f, dept });
  const labels = f.buckets.map((b) => b.label);
  const full = f.buckets.map((b) => b.full);
  const unit = f.buckets[0]?.unit ?? "day";
  const losses = [
    { name: "Write-offs", values: series.writeOffs, color: SERIES[1] },
    { name: "Count shortfall", values: series.shortfall, color: SERIES[2] },
  ];

  const recorders = new Map<string, { entries: number; used: number; written: number }>();
  for (const m of standingMoves(s)) {
    if (m.ts < f.range.t0 || m.ts >= f.range.t1 || moveDept(s, m) !== dept || (!f.oversight && m.actor !== me.id)) continue;
    const row = recorders.get(m.actor) ?? { entries: 0, used: 0, written: 0 };
    row.entries++;
    const kind = classify(s, m);
    if (kind === "used" && m.status === "posted") row.used += moveCost(s, m);
    if (kind === "writeOff" && m.status !== "rejected") row.written += moveCost(s, m);
    recorders.set(m.actor, row);
  }

  const items = s.items
    .filter((i) => i.dept === dept)
    .map((item) => {
      const mine = moves.filter((m) => m.item === item.id);
      const sum = (list: typeof mine) => list.reduce((n, m) => n + moveCost(s, m), 0);
      const used = sum(mine.filter((m) => classify(s, m) === "used"));
      const lost = sum(mine.filter((m) => classify(s, m) === "writeOff" || isShortfall(m)));
      return { item, used, lost, balance: onHand(s, item.id) };
    })
    .sort((a, b) => b.used - a.used);
  const itemPage = usePaged(items, "panel", dept);

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <div>
          <div className="eyebrow">Team report</div>
          <h2 className="font-display text-xl">{dept}</h2>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Stock used" value={money(now.used)} change={change(now.used, prior.used)} good="none" prevLabel={f.prevLabel} />
        <Kpi
          label="Losses"
          value={money(now.losses)}
          change={change(now.losses, prior.losses)}
          good="down"
          prevLabel={f.prevLabel}
          hint={`Loss rate ${percent(now.lossRate)} · was ${percent(prior.lossRate)}`}
        />
        <Kpi
          label="Count accuracy"
          value={counts.lines ? percent(counts.accuracy) : "—"}
          change={counts.lines && priorCounts.lines ? change(counts.accuracy, priorCounts.accuracy) : undefined}
          prevLabel={f.prevLabel}
          hint={`${counts.counts} counts · ${counts.lines} lines`}
        />
        <Kpi
          label="Approval turnaround"
          value={approvals.decided ? duration(approvals.avgHours) : "—"}
          change={approvals.decided && priorApprovals.decided ? change(approvals.avgHours, priorApprovals.avgHours) : undefined}
          good="down"
          prevLabel={f.prevLabel}
          hint={`${approvals.pending} waiting now`}
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title={`Stock used per ${unit}`} sub={`Value at cost, ${s.cfg.currency}`}>
          <Trend labels={labels} full={full} values={series.used} fmt={money} label="Stock used" empty="No stock used in this period." />
        </Card>
        <Card title={`Losses per ${unit}`} sub={`Value at cost, ${s.cfg.currency}`} legend={<Legend series={losses} />}>
          <Columns labels={labels} full={full} series={losses} fmt={money} label="Losses" empty="No losses in this period." />
        </Card>
        <Card title="Why stock was lost">
          <ShareBar
            label="Losses by reason"
            empty="No losses recorded."
            fmt={money}
            parts={foldOther(lossReasons(s, moves).map((r) => ({ name: r.reason, value: r.value })))}
          />
        </Card>
        <Card
          title={`Who recorded the team's stock`}
          sub={f.oversight ? `Entries on this ${L.department.toLowerCase()}'s items` : "Only your own entries are shown"}
        >
          <Ranked
            fmt={(n) => `${n} entries`}
            empty="Nothing recorded."
            rows={[...recorders]
              .sort((a, b) => b[1].entries - a[1].entries)
              .map(([id, row]) => ({
                key: id,
                label: f.people.some((p) => p.user.id === id) ? (
                  <button type="button" className="hover:underline" onClick={() => openPerson(id)}>
                    {userName(s, id)}
                  </button>
                ) : (
                  userName(s, id)
                ),
                value: row.entries,
                note: `${money(row.used)} used${row.written ? ` · ${money(row.written)} written off` : ""}`,
              }))}
          />
        </Card>
      </div>
      <Section title="Items" sub="Used and lost in this period, at cost" pad={false}>
        <div tabIndex={0} className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead className="bg-[#FCFCFD]">
              <tr>
                <Th>Item</Th>
                <Th right>Used</Th>
                <Th right>Lost</Th>
                <Th right>Loss rate</Th>
                <Th right>On hand</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {itemPage.rows.map(({ item, used, lost, balance }) => {
                const rate = used + lost ? lost / (used + lost) : 0;
                return (
                  <tr key={item.id}>
                    <Td className="whitespace-nowrap font-medium">{item.name}</Td>
                    <Td right>{money(used)}</Td>
                    <Td right>{lost ? money(lost) : "—"}</Td>
                    <Td right>
                      <span className={cx(rate > LOSS_RATE_WARN && "font-medium text-[#B42318]")}>{percent(rate)}</span>
                    </Td>
                    <Td right>
                      {fq(balance)} <span className="text-muted-foreground">{item.unit}</span>
                      {balance <= item.reorder && (
                        <span className="ml-2">
                          <Pill tone="warning">Low</Pill>
                        </span>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pager {...itemPage.pager} noun="items" />
      </Section>
    </>
  );
}
