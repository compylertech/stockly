import { useState } from "react";
import { Avatar, Button, Empty, Input, Pager, Pill, Section, Select, Tabs, Td, Th, usePaged } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { fdt, issueAssignees, lineGaps, spaceName, userName, type Issue, type IssueStatus } from "../../lib/domain";
import { useWs } from "../../lib/store";

type Tab = "open" | "resolved" | "history";

export function Findings() {
  const { s, L } = useWs();
  const [tab, setTab] = useState<Tab>("open");
  const newest = <T extends { ts: number }>(list: T[]) => [...list].sort((x, y) => y.ts - x.ts);
  const open = newest(s.inc.filter((i) => i.status !== "Resolved"));
  const resolved = newest(s.inc.filter((i) => i.status === "Resolved"));
  const checks = newest(s.insp);
  const checkPage = usePaged(checks, "panel");

  return (
    <Section title="Findings & incidents" sub="Missing, not installed, not working and damaged are tracked separately" pad={false}>
      <div className="px-4 sm:px-6">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            ["open", "Open", open.length],
            ["resolved", "Resolved", resolved.length],
            ["history", `${L.checklist} history`, checks.length],
          ]}
        />
      </div>
      <div role="tabpanel">
        {tab !== "history" ? (
          <IssueTable key={tab} issues={tab === "open" ? open : resolved} />
        ) : (
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="bg-[#FCFCFD]">
                <tr>
                  <Th>When</Th>
                  <Th>{L.space}</Th>
                  <Th>Type</Th>
                  <Th>Checked by</Th>
                  <Th>Result</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {checkPage.rows.map((check) => {
                  const findings = check.lines.reduce((n, l) => n + lineGaps(l).length, 0);
                  return (
                    <tr key={check.id}>
                      <Td className="whitespace-nowrap text-muted-foreground">{fdt(check.ts)}</Td>
                      <Td className="font-medium">{spaceName(s, check.space)}</Td>
                      <Td>{check.type}</Td>
                      <Td>{userName(s, check.actor)}</Td>
                      <Td>
                        {findings ? (
                          <Pill tone="danger">
                            {findings} finding{findings > 1 ? "s" : ""}
                          </Pill>
                        ) : (
                          <Pill tone="success">All present</Pill>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pager {...checkPage.pager} noun="checks" />
          </div>
        )}
      </div>
    </Section>
  );
}

export function IssueTable({ issues }: { issues: Issue[] }) {
  const { s, me, a, can } = useWs();
  const run = useRun();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const mayManage = can("issue.manage");
  const assignees = issueAssignees(s);
  const { rows, pager } = usePaged(issues, "panel");
  if (!issues.length) return <Empty title="No issues here">Findings from checklists and reports appear in this list.</Empty>;

  const update = async (id: string, status: IssueStatus) => {
    if (run(await a.updateIssue(id, status, notes[id] ?? ""))) setNotes((n) => ({ ...n, [id]: "" }));
  };

  return (
    <>
      <div tabIndex={0} className="overflow-x-auto">
        <table className="w-full min-w-[1080px]">
          <thead className="bg-[#FCFCFD]">
            <tr>
              <Th>Raised</Th>
              <Th>Where · item</Th>
              <Th>Finding</Th>
              <Th>Reported by</Th>
              <Th>Status</Th>
              <Th>Assigned to</Th>
              <Th>{mayManage ? "Action" : ""}</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((issue) => {
              const own = issue.by === me.id;
              const label = `${issue.area} ${issue.item}`;
              return (
                <tr key={issue.id} aria-label={`${label}: ${issue.kind}`} className="hover:bg-[#FCFCFD]">
                  <Td className="whitespace-nowrap text-muted-foreground">{fdt(issue.ts)}</Td>
                  <Td>
                    <div className="font-medium">{issue.area}</div>
                    <div className="text-muted-foreground">
                      {issue.item}
                      {issue.qty > 1 ? ` ×${issue.qty}` : ""}
                    </div>
                  </Td>
                  <Td>
                    <Pill tone={issue.kind === "Not installed" ? "warning" : "danger"}>{issue.kind}</Pill>
                    <div className="mt-1 max-w-[240px] text-xs text-muted-foreground">
                      {issue.src}: {issue.detail}
                    </div>
                  </Td>
                  <Td>
                    <span className="flex items-center gap-2">
                      <Avatar name={userName(s, issue.by)} size={24} />
                      <span className="whitespace-nowrap">{userName(s, issue.by)}</span>
                    </span>
                  </Td>
                  <Td>
                    <Pill tone={issue.status === "Resolved" ? "success" : issue.status === "In repair" ? "info" : "warning"}>{issue.status}</Pill>
                    {issue.hist.length > 0 && (
                      <ul className="mt-1 max-w-[220px] space-y-0.5 text-xs text-muted-foreground">
                        {issue.hist.map((h, i) => (
                          <li key={i}>
                            {h.note} · {userName(s, h.by).split(" ")[0]} · {fdt(h.ts)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Td>
                  <Td>
                    {mayManage && issue.status !== "Resolved" ? (
                      <Select
                        aria-label={`Assign ${label}`}
                        value={issue.assignee ?? ""}
                        onChange={async (e) => run(await a.assignIssue(issue.id, e.target.value))}
                        className="h-8 !w-44 text-xs"
                      >
                        <option value="">Unassigned</option>
                        {/* Keep showing someone who has since lost the permission. */}
                        {issue.assignee && !assignees.some((u) => u.id === issue.assignee) && (
                          <option value={issue.assignee}>{userName(s, issue.assignee)}</option>
                        )}
                        {assignees.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </Select>
                    ) : issue.assignee ? (
                      <span className="whitespace-nowrap">{userName(s, issue.assignee)}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </Td>
                  <Td>
                    {mayManage && issue.status !== "Resolved" && (
                      <div className="flex min-w-[220px] flex-col gap-1.5">
                        <Input
                          aria-label={`Note for ${label}`}
                          placeholder="Note (required to resolve)"
                          value={notes[issue.id] ?? ""}
                          onChange={(e) => setNotes((n) => ({ ...n, [issue.id]: e.target.value }))}
                          className="h-8 text-xs"
                        />
                        <div className="flex gap-1.5">
                          {issue.status === "Open" && (
                            <Button size="sm" variant="outline" onClick={() => update(issue.id, "In repair")}>
                              In repair
                            </Button>
                          )}
                          <Button size="sm" disabled={own} onClick={() => update(issue.id, "Resolved")}>
                            Resolve
                          </Button>
                        </div>
                        {own && <span className="text-xs text-muted-foreground">You raised this. Someone else must resolve it.</span>}
                      </div>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager {...pager} noun="issues" />
    </>
  );
}
