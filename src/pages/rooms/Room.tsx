import { ArrowLeft, ClipboardList, Megaphone, PackagePlus, Pencil, Plus, Wrench } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ReportIssueDialog } from "../../components/ReportIssueDialog";
import { Avatar, Button, Empty, Pager, Pill, Section, Td, Th, cx, usePaged } from "../../components/ui";
import {
  DAY,
  fRel,
  fd,
  fdt,
  fq,
  itemById,
  lineGaps,
  maySupply,
  money,
  spaceStatus,
  spaceSupplies,
  templateName,
  unitCost,
  userName,
  type InspectionLine,
  type Space,
  type Tone,
} from "../../lib/domain";
import { useWs } from "../../lib/store";
import { AppLayout } from "../../layouts/AppLayout";
import { ChecklistDialog } from "./ChecklistDialog";
import { IssueTable } from "./Findings";
import { SpaceDialog } from "./SpaceDialog";
import { SupplyDialog } from "./SupplyDialog";

/** What the last inspection found for one expected line. */
function lineStatus(found?: InspectionLine): { label: string; tone: Tone } {
  if (!found) return { label: "Not checked", tone: "neutral" };
  if (found.f < found.e) return { label: found.f === 0 ? "Missing" : `Missing ${found.e - found.f}`, tone: "danger" };
  if (found.f > 0 && !found.w) return { label: "Not working", tone: "danger" };
  if (found.f > 0 && !found.i) return { label: "Not installed", tone: "warning" };
  if (found.f > 0 && found.intact === false) return { label: "Damaged", tone: "danger" };
  return { label: "Present", tone: "success" };
}

function Tile({ label, value, hint, danger }: { label: string; value: ReactNode; hint: string; danger?: boolean }) {
  return (
    <div role="group" aria-label={label} className="card-elevated-sm min-w-0 p-5">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className={cx("mt-1.5 font-display text-2xl tabular-nums", danger && "text-danger")}>{value}</div>
      <div className="mt-1 truncate text-xs text-muted-foreground" title={hint}>
        {hint}
      </div>
    </div>
  );
}

export function RoomRoute() {
  const { s } = useWs();
  const { id } = useParams();
  const space = s.cfg.spaces.find((x) => x.id === id);
  return space ? <Room key={space.id} space={space} /> : <Navigate to="/app/checklists" replace />;
}

type Open = "supply" | "inspect" | "report" | "edit";

function Room({ space }: { space: Space }) {
  const { s, me, can, L } = useWs();
  const [dialog, setDialog] = useState<Open | null>(null);
  const close = () => setDialog(null);

  const status = spaceStatus(s, space);
  const template = s.cfg.checklistTemplates.find((t) => t.key === space.template);
  const history = s.insp.filter((i) => i.space === space.id).sort((a, b) => b.ts - a.ts);
  const last = history[0];
  const issues = s.inc.filter((i) => i.area === space.name).sort((a, b) => b.ts - a.ts);
  const open = issues.filter((i) => i.status !== "Resolved");
  const supplies = spaceSupplies(s, space.id).filter((m) => m.status === "posted");
  const recent = supplies.filter((m) => m.ts >= Date.now() - 30 * DAY);
  const byItem = new Map<string, number>();
  for (const m of recent) byItem.set(m.item, (byItem.get(m.item) ?? 0) + m.qty);
  const equipment = s.assets.filter((x) => !x.retired && x.where === space.name);
  const broken = equipment.filter((x) => x.cond !== "Working").length;
  const supplyPage = usePaged(supplies, "panel");
  const historyPage = usePaged(history, "panel");
  const supplier = maySupply(s, me) && !space.archived;
  const noun = L.space.toLowerCase();
  const expected = template?.lines.reduce((n, l) => n + l.e, 0) ?? 0;
  const topItems = [...byItem]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, qty]) => `${fq(qty)} ${itemById(s, id)?.name}`)
    .join(" · ");

  return (
    <AppLayout title={space.name} eyebrow={space.kind}>
      <div className="space-y-6">
        <Link to="/app/checklists" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All {L.spaces.toLowerCase()}
        </Link>

        <div className="card-elevated flex flex-col gap-5 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="eyebrow">{space.kind}</div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h2 className="font-display text-3xl leading-none">{space.name}</h2>
              {space.archived ? (
                <Pill tone="neutral">Archived</Pill>
              ) : (
                <Pill tone={status.tone}>
                  {status.label}
                  {status.open ? ` · ${status.open}` : ""}
                </Pill>
              )}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {template ? templateName(template) : "No template"} · {expected} items expected ·{" "}
              {last ? `last ${last.type.toLowerCase()} by ${userName(s, last.actor)} ${fRel(last.ts)}` : "never checked"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {supplier && (
              <Button variant="success" onClick={() => setDialog("supply")}>
                <PackagePlus className="h-4 w-4" /> Supply {noun}
              </Button>
            )}
            <Button variant={can("checklist.submit") ? "primary" : "outline"} disabled={space.archived} onClick={() => setDialog("inspect")}>
              <ClipboardList className="h-4 w-4" /> {can("checklist.submit") ? `Start ${L.checklist.toLowerCase()}` : "View checklist"}
            </Button>
            {can("issue.report") && (
              <Button variant="outline" onClick={() => setDialog("report")}>
                <Megaphone className="h-4 w-4" /> Report issue
              </Button>
            )}
            {can("space.manage") && !space.archived && (
              <Button variant="outline" onClick={() => setDialog("edit")}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Tile
            label="Last checked"
            value={last ? fRel(last.ts) : "Never"}
            hint={last ? `${last.type} · ${userName(s, last.actor)}` : `No ${L.checklist.toLowerCase()} yet`}
          />
          <Tile
            label="Open issues"
            value={open.length}
            danger={open.length > 0}
            hint={
              open.length
                ? open
                    .slice(0, 2)
                    .map((i) => i.item)
                    .join(", ")
                : "Nothing outstanding"
            }
          />
          <Tile
            label="Supplied, last 30 days"
            value={money(recent.reduce((n, m) => n + m.qty * unitCost(s, m.item), 0))}
            hint={topItems || `Nothing issued to this ${noun}`}
          />
          <Tile
            label="Equipment here"
            value={equipment.length}
            hint={broken ? `${broken} not working` : equipment.length ? "All working" : "None registered"}
          />
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-5">
          <div className="min-w-0 space-y-6 xl:col-span-3">
            <Section
              title="What should be here"
              sub={last ? `As found at the last ${L.checklist.toLowerCase()}, ${fd(last.ts)}` : `From the ${template ? templateName(template) : ""} template`}
              pad={false}
            >
              <div tabIndex={0} className="overflow-x-auto">
                <table className="w-full min-w-[520px]">
                  <thead className="bg-[#FCFCFD]">
                    <tr>
                      <Th>Item</Th>
                      <Th right>Expected</Th>
                      <Th right>Found</Th>
                      <Th>Status</Th>
                      <Th>Note</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {template?.lines.map((line) => {
                      const found = last?.lines.find((l) => l.n === line.n);
                      const state = lineStatus(found);
                      return (
                        <tr key={line.n}>
                          <Td className="whitespace-nowrap font-medium">{line.n}</Td>
                          <Td right className="text-muted-foreground">
                            {line.e}
                          </Td>
                          <Td right>{found ? found.f : "—"}</Td>
                          <Td>
                            <Pill tone={state.tone}>{state.label}</Pill>
                          </Td>
                          <Td className="text-muted-foreground">{found?.note}</Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Section>

            <Section
              title="Supplies"
              sub={`Kits and amenities issued to this ${noun} from stock`}
              pad={false}
              action={
                supplier && (
                  <Button size="sm" variant="outline" onClick={() => setDialog("supply")}>
                    <Plus className="h-3.5 w-3.5" /> Supply
                  </Button>
                )
              }
            >
              {supplies.length ? (
                <>
                  <div tabIndex={0} className="overflow-x-auto">
                    <table className="w-full min-w-[600px]">
                      <thead className="bg-[#FCFCFD]">
                        <tr>
                          <Th>When</Th>
                          <Th>Item</Th>
                          <Th right>Qty</Th>
                          <Th right>Cost</Th>
                          <Th>By</Th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {supplyPage.rows.map((m) => {
                          const item = itemById(s, m.item)!;
                          return (
                            <tr key={m.id}>
                              <Td className="whitespace-nowrap text-muted-foreground">{fdt(m.ts)}</Td>
                              <Td>
                                <div className="font-medium">{item.name}</div>
                                {m.ref && <div className="font-mono text-xs text-muted-foreground">{m.ref}</div>}
                              </Td>
                              <Td right>
                                {fq(m.qty)} <span className="text-muted-foreground">{item.unit}</span>
                              </Td>
                              <Td right>{money(m.qty * unitCost(s, m.item))}</Td>
                              <Td>
                                <span className="flex items-center gap-2 whitespace-nowrap">
                                  <Avatar name={userName(s, m.actor)} size={24} />
                                  {userName(s, m.actor)}
                                </span>
                              </Td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <Pager {...supplyPage.pager} noun="supplies" />
                </>
              ) : (
                <Empty title="Nothing supplied yet">
                  {supplier ? `Use Supply ${noun} to record kits and amenities placed here.` : "Supplies placed here will show in this list."}
                </Empty>
              )}
            </Section>
          </div>

          <div className="min-w-0 space-y-6 xl:col-span-2">
            <Section title={`Equipment in this ${noun}`} pad={false}>
              {equipment.length ? (
                <ul className="divide-y divide-border">
                  {equipment.map((x) => (
                    <li key={x.code} className="flex items-center gap-3 px-6 py-3 text-sm">
                      <Wrench className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{x.name}</div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {x.code}
                          {x.serial ? ` · ${x.serial}` : ""}
                        </div>
                      </div>
                      <Pill tone={x.cond !== "Working" ? "danger" : x.inst ? "success" : "warning"}>
                        {x.cond === "Working" && !x.inst ? "Not installed" : x.cond}
                      </Pill>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="No equipment registered here">Register equipment with this {noun} as its place.</Empty>
              )}
            </Section>

            <Section title={`${L.checklist} history`} pad={false}>
              {history.length ? (
                <>
                  <ul className="divide-y divide-border">
                    {historyPage.rows.map((check) => {
                      const findings = check.lines.reduce((n, l) => n + lineGaps(l).length, 0);
                      return (
                        <li key={check.id} className="flex items-center gap-3 px-6 py-3 text-sm">
                          <div className="min-w-0 flex-1">
                            <div className="font-medium">{check.type}</div>
                            <div className="text-xs text-muted-foreground">
                              {userName(s, check.actor)} · {fdt(check.ts)}
                            </div>
                          </div>
                          {findings ? (
                            <Pill tone="danger">
                              {findings} finding{findings > 1 ? "s" : ""}
                            </Pill>
                          ) : (
                            <Pill tone="success">All present</Pill>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <Pager {...historyPage.pager} noun="checks" />
                </>
              ) : (
                <Empty title={`No ${L.checklists.toLowerCase()} yet`} />
              )}
            </Section>
          </div>
        </div>

        <Section title={`Issues in this ${noun}`} sub={`${open.length} open · ${issues.length - open.length} resolved`} pad={false}>
          <IssueTable issues={issues} />
        </Section>
      </div>

      {dialog === "supply" && <SupplyDialog space={space} onClose={close} />}
      {dialog === "inspect" && <ChecklistDialog space={space} onClose={close} />}
      {dialog === "edit" && <SpaceDialog space={space} onClose={close} />}
      <ReportIssueDialog open={dialog === "report"} onClose={close} area={space.name} />
    </AppLayout>
  );
}
