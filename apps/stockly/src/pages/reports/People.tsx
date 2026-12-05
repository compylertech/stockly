import { ArrowLeft, CircleCheck, TriangleAlert } from "lucide-react";
import { Columns, Kpi, Legend, Ranked, SERIES } from "../../components/charts";
import { Avatar, Button, Empty, Pager, Pill, Section, Td, Th, cx, usePaged } from "../../components/ui";
import { fRel, fdt, fq, itemById, money, moveType, roleOf, standingMoves } from "../../lib/domain";
import {
  ACCURACY_TARGET,
  ACTIVITY_KINDS,
  activityKind,
  change,
  classify,
  daysIn,
  duration,
  moveCost,
  observations,
  peopleStats,
  percent,
  personStats,
  previous,
  teamLossAverage,
} from "../../lib/metrics";
import { useWs } from "../../lib/store";
import { Card, type Filters } from "./shared";

const Dash = () => <span className="text-muted-foreground">—</span>;

export function PeopleTable({ f, onOpen }: { f: Filters; onOpen: (id: string) => void }) {
  const { s, L } = useWs();
  const { rows, pager } = usePaged(f.people, "main", `${f.range.t0}|${f.range.t1}|${f.dept}`);
  const days = daysIn(f.range);
  return (
    <Section title="People" sub="Activity in this period. Select a person for their individual report." pad={false}>
      {f.people.length ? (
        <>
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full min-w-[1120px]">
              <thead className="bg-[#FCFCFD]">
                <tr>
                  <Th>Person</Th>
                  <Th right>Active days</Th>
                  <Th right>Movements</Th>
                  <Th right>Write-offs raised</Th>
                  <Th right>Approvals</Th>
                  <Th right>Count accuracy</Th>
                  {s.cfg.modules.checklists && <Th right>{L.checklists}</Th>}
                  <Th right>Issues fixed</Th>
                  <Th>Last active</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((p) => (
                  <tr
                    key={p.user.id}
                    tabIndex={0}
                    className="cursor-pointer hover:bg-[#FCFCFD]"
                    onClick={() => onOpen(p.user.id)}
                    onKeyDown={(e) => e.key === "Enter" && onOpen(p.user.id)}
                  >
                    <Td>
                      <div className="flex items-center gap-3">
                        <Avatar name={p.user.name} size={30} />
                        <div className="whitespace-nowrap">
                          <div className="font-medium">{p.user.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {p.role}
                            {p.role !== p.user.dept ? ` · ${p.user.dept}` : ""}
                          </div>
                        </div>
                      </div>
                    </Td>
                    <Td right>
                      {p.activeDays} <span className="text-muted-foreground">/ {days}</span>
                    </Td>
                    <Td right>{p.moves || <Dash />}</Td>
                    <Td right>
                      {p.lossRequests ? (
                        <>
                          {money(p.lossValue)} <span className="text-muted-foreground">· {p.lossRequests}</span>
                        </>
                      ) : (
                        <Dash />
                      )}
                    </Td>
                    <Td right>
                      {p.decided ? (
                        <>
                          {p.decided} <span className="text-muted-foreground">· {duration(p.avgDecisionHours)}</span>
                        </>
                      ) : (
                        <Dash />
                      )}
                    </Td>
                    <Td right>
                      {p.counts.lines ? (
                        <span className={cx(p.counts.accuracy < ACCURACY_TARGET && "font-medium text-[#B42318]")}>{percent(p.counts.accuracy)}</span>
                      ) : (
                        <Dash />
                      )}
                    </Td>
                    {s.cfg.modules.checklists && (
                      <Td right>
                        {p.checks ? (
                          <>
                            {p.checks} <span className="text-muted-foreground">· {p.findings} found</span>
                          </>
                        ) : (
                          <Dash />
                        )}
                      </Td>
                    )}
                    <Td right>{p.issuesFixed || <Dash />}</Td>
                    <Td className="whitespace-nowrap text-muted-foreground">{p.lastActive ? fRel(p.lastActive) : "Never"}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...pager} noun="people" />
        </>
      ) : (
        <Empty title="No one to show" />
      )}
    </Section>
  );
}

export function PersonReport({ f, userId, onBack }: { f: Filters; userId: string; onBack?: () => void }) {
  const { s, L } = useWs();
  const user = s.users.find((u) => u.id === userId)!;
  const mine = personStats(s, user, f.range);
  const before = personStats(s, user, previous(f.range));
  // Team comparisons use everyone, even when only this person's report is visible.
  const everyone = peopleStats(s, f.range);
  const teamAverage = teamLossAverage(everyone, user);
  const notes = observations(mine, everyone, money);
  const entries = s.audit.filter((a) => a.actor === userId && a.ts >= f.range.t0 && a.ts < f.range.t1).sort((a, b) => b.ts - a.ts);
  const activity = ACTIVITY_KINDS.map((name, kind) => ({
    name: name === "Counts & checks" ? `Counts & ${L.checklists.toLowerCase()}` : name,
    color: SERIES[kind],
    values: f.buckets.map((b) => entries.filter((a) => a.ts >= b.t0 && a.ts < b.t1 && activityKind(a.action) === kind).length),
  })).filter((x) => x.values.some(Boolean));
  const moves = standingMoves(s).filter((m) => m.actor === userId && m.ts >= f.range.t0 && m.ts < f.range.t1);
  const byType = new Map<string, { entries: number; value: number }>();
  for (const m of moves.filter((x) => x.status === "posted")) {
    const row = byType.get(m.type) ?? { entries: 0, value: 0 };
    byType.set(m.type, { entries: row.entries + 1, value: row.value + moveCost(s, m) });
  }
  const requests = moves.filter((m) => classify(s, m) === "writeOff").sort((a, b) => b.ts - a.ts);
  const requestPage = usePaged(requests, "panel", userId);
  const recent = usePaged(entries, "panel", `${userId}|${f.range.t0}`);
  const unit = f.buckets[0]?.unit ?? "day";

  const fourth = mine.decided ? (
    <Kpi
      label="Approval turnaround"
      value={duration(mine.avgDecisionHours)}
      change={before.decided ? change(mine.avgDecisionHours, before.avgDecisionHours) : undefined}
      good="down"
      prevLabel={f.prevLabel}
      hint={`${mine.decided} decisions`}
    />
  ) : mine.checks ? (
    <Kpi
      label={L.checklists}
      value={mine.checks}
      change={change(mine.checks, before.checks)}
      prevLabel={f.prevLabel}
      hint={`${mine.findings} findings raised`}
    />
  ) : (
    <Kpi
      label="Count accuracy"
      value={mine.counts.lines ? percent(mine.counts.accuracy) : "—"}
      change={mine.counts.lines && before.counts.lines ? change(mine.counts.accuracy, before.counts.accuracy) : undefined}
      prevLabel={f.prevLabel}
      hint={`${mine.counts.lines} lines counted`}
    />
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        {onBack && (
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
        )}
        <div className="flex items-center gap-3">
          <Avatar name={user.name} size={44} />
          <div>
            <div className="eyebrow">Individual report</div>
            <h2 className="font-display text-xl">{user.name}</h2>
            <div className="text-sm text-muted-foreground">
              {roleOf(s, user.role).label} · {user.dept}
              {user.email ? ` · ${user.email}` : ""}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Active days"
          value={mine.activeDays}
          change={change(mine.activeDays, before.activeDays)}
          prevLabel={f.prevLabel}
          hint={`${mine.actions} actions recorded`}
        />
        <Kpi
          label="Movements recorded"
          value={mine.moves}
          change={change(mine.moves, before.moves)}
          good="none"
          prevLabel={f.prevLabel}
          hint={mine.usedValue ? `${money(mine.usedValue)} of stock used` : undefined}
        />
        <Kpi
          label="Write-offs raised"
          value={mine.lossRequests ? money(mine.lossValue) : "—"}
          change={mine.lossRequests || before.lossRequests ? change(mine.lossValue, before.lossValue) : undefined}
          good="down"
          prevLabel={f.prevLabel}
          hint={teamAverage ? `Others in the team average ${money(teamAverage)}` : `${mine.lossRequests} requests`}
        />
        {fourth}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title={`Activity per ${unit}`} sub="Entries in the audit trail" className="xl:col-span-2" legend={<Legend series={activity} />}>
          <Columns
            labels={f.buckets.map((b) => b.label)}
            full={f.buckets.map((b) => b.full)}
            series={activity}
            fmt={fq}
            label="Activity"
            empty="No activity in this period."
          />
        </Card>
        <Card title="Observations" sub="Compared with others in the same team">
          {notes.length ? (
            <ul className="space-y-3 text-sm">
              {notes.map((n) => (
                <li key={n.text} className="flex gap-2">
                  {n.good ? (
                    <CircleCheck aria-label="Good" className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  ) : (
                    <TriangleAlert aria-label="Check" className="mt-0.5 h-4 w-4 shrink-0 text-[#DC6803]" />
                  )}
                  <span>{n.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing notable.</p>
          )}
        </Card>
        <Card title="What they recorded" sub="Posted movements, value at cost">
          <Ranked
            fmt={money}
            empty="No stock movements."
            rows={[...byType]
              .sort((a, b) => b[1].value - a[1].value)
              .map(([type, row]) => ({ key: type, label: moveType(s, type).label, value: row.value, note: `${row.entries} entries` }))}
          />
        </Card>
        <Card title="Write-off requests" sub={`${requests.length} in this period`}>
          {requests.length ? (
            <>
              <ul className="divide-y divide-border text-sm">
                {requestPage.rows.map((m) => {
                  const item = itemById(s, m.item)!;
                  return (
                    <li key={m.id} className="flex items-start gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">
                          {item.name} · {fq(m.qty)} {item.unit}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {m.reason || "No reason"} · {fdt(m.ts)}
                        </div>
                      </div>
                      <Pill tone={m.status === "posted" ? "success" : m.status === "pending" ? "warning" : "danger"}>
                        {m.status === "posted" ? "Approved" : m.status === "pending" ? "Waiting" : "Rejected"}
                      </Pill>
                    </li>
                  );
                })}
              </ul>
              <Pager {...requestPage.pager} noun="requests" className="-mx-6 mt-2" />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">None raised.</p>
          )}
        </Card>
        <Card title="Recent activity">
          {entries.length ? (
            <>
              <ul className="space-y-3 text-sm">
                {recent.rows.map((a, i) => (
                  <li key={i}>
                    <div>{a.action}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {a.detail} · {fdt(a.ts)}
                    </div>
                  </li>
                ))}
              </ul>
              <Pager {...recent.pager} noun="entries" className="-mx-6 mt-3" />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing in this period.</p>
          )}
        </Card>
      </div>
    </>
  );
}
