import { Archive, ClipboardList, Megaphone, Pencil, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ReportIssueDialog } from "../../components/ReportIssueDialog";
import { Button, Checkbox, Empty, Notice, Pill } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { fRel, spaceStatus, templateName, userName, type Space } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { AppLayout } from "../../layouts/AppLayout";
import { ChecklistDialog } from "./ChecklistDialog";
import { Findings } from "./Findings";
import { SpaceDialog } from "./SpaceDialog";

export function Rooms() {
  const { s, a, can, role, L } = useWs();
  const run = useRun();
  const [checking, setChecking] = useState<Space | null>(null);
  const [editing, setEditing] = useState<Space | "new" | null>(null);
  const [reporting, setReporting] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const spaces = s.cfg.spaces.filter((x) => showArchived || !x.archived);
  const noun = L.space.toLowerCase();

  return (
    <AppLayout title={L.checklistsNav} eyebrow={L.spaces}>
      <div className="space-y-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <p className="max-w-xl text-sm text-muted-foreground">
            Each {noun} is checked against the items it should have. Every gap becomes its own finding, so missing, not installed, not working and damaged are
            never mixed up.
          </p>
          <div className="flex flex-wrap gap-2">
            {can("issue.report") && (
              <Button variant="outline" onClick={() => setReporting(true)}>
                <Megaphone className="h-4 w-4" /> Report an issue
              </Button>
            )}
            {can("space.manage") && (
              <Button variant="success" onClick={() => setEditing("new")}>
                <Plus className="h-4 w-4" /> Add {noun}
              </Button>
            )}
          </div>
        </div>
        {!can("checklist.submit") && (
          <Notice>
            As {role.label.toLowerCase()} you can see each {noun}'s recorded status. Only roles allowed to submit {L.checklists.toLowerCase()} can certify one.
          </Notice>
        )}
        {s.cfg.spaces.some((x) => x.archived) && (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <Checkbox checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Show archived {L.spaces.toLowerCase()}
          </label>
        )}
        {!spaces.length && (
          <div className="card-elevated">
            <Empty title={`No ${L.spaces.toLowerCase()} yet`}>Add each {noun} and choose the checklist of items it should have.</Empty>
          </div>
        )}
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {spaces.map((space) => {
            const status = spaceStatus(s, space);
            const template = s.cfg.checklistTemplates.find((t) => t.key === space.template);
            const items = template?.lines.reduce((n, l) => n + l.e, 0) ?? 0;
            return (
              <li key={space.id} aria-label={space.name} className={`card-elevated-sm flex flex-col p-5 ${space.archived ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="eyebrow truncate">{space.kind}</div>
                    <h3 className="mt-2 font-display text-2xl leading-none">
                      <Link to={`/app/checklists/${space.id}`} className="hover:text-primary hover:underline">
                        {space.name}
                      </Link>
                    </h3>
                  </div>
                  {can("space.manage") && (
                    <div className="flex shrink-0 gap-0.5">
                      {!space.archived && (
                        <button
                          type="button"
                          aria-label={`Edit ${space.name}`}
                          title="Edit"
                          onClick={() => setEditing(space)}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`${space.archived ? "Restore" : "Archive"} ${space.name}`}
                        title={space.archived ? "Restore" : "Archive"}
                        onClick={async () => run(await a.setSpaceArchived(space.id, !space.archived))}
                        className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {space.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  )}
                </div>
                <div className="mt-3">
                  {space.archived ? (
                    <Pill tone="neutral">Archived</Pill>
                  ) : (
                    <Pill tone={status.tone}>
                      {status.label}
                      {status.open ? ` · ${status.open}` : ""}
                    </Pill>
                  )}
                </div>
                <p className="mt-3 flex-1 text-xs text-muted-foreground">
                  {status.last ? `${status.last.type} by ${userName(s, status.last.actor).split(" ")[0]} · ${fRel(status.last.ts)}` : "Never checked"}
                  <br />
                  {template ? templateName(template) : "No template"} · {items} items
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link
                    to={`/app/checklists/${space.id}`}
                    aria-label={`Open ${space.name}`}
                    className="inline-flex h-8 items-center justify-center rounded-md border border-border bg-white px-3 text-xs font-medium text-secondary-foreground hover:bg-secondary"
                  >
                    Open {L.space.toLowerCase()}
                  </Link>
                  <Button size="sm" variant={can("checklist.submit") ? "primary" : "outline"} disabled={space.archived} onClick={() => setChecking(space)}>
                    <ClipboardList className="h-3.5 w-3.5" /> {can("checklist.submit") ? "Inspect" : "Checklist"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        <Findings />
      </div>
      {checking && <ChecklistDialog space={checking} onClose={() => setChecking(null)} />}
      {editing && <SpaceDialog space={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      <ReportIssueDialog open={reporting} onClose={() => setReporting(false)} />
    </AppLayout>
  );
}
