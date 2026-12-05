import { ArrowRight, Circle, CircleCheck, ClipboardList, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MoveDialog } from "../components/MoveDialog";
import { Avatar, Button, Pager, Pill, Section, StatCard, usePaged } from "../components/ui";
import {
  activeSpaces,
  activeUsers,
  alerts,
  canMoveItem,
  countCoverage,
  fRel,
  fq,
  hourNow,
  itemById,
  locationName,
  money,
  moveType,
  pageAccess,
  pageOfPath,
  pendingCount,
  reusablePositions,
  spaceStatus,
  stockValue,
  userName,
} from "../lib/domain";
import { moveSign } from "../lib/inventory";
import { useWs } from "../lib/store";
import { AppLayout } from "../layouts/AppLayout";

export function Overview() {
  const { s, me, can, L } = useWs();
  const navigate = useNavigate();
  const [recording, setRecording] = useState(false);
  const access = pageAccess(s, me);
  const attention = alerts(s).filter((a) => access[pageOfPath(a.to)]);
  const { rows, pager } = usePaged(attention, "panel");
  const hour = hourNow();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const canRecord = s.items.some((item) => s.cfg.moveTypes.some((type) => canMoveItem(s, me, item, type)));
  const spaces = activeSpaces(s).map((space) => ({ space, status: spaceStatus(s, space) }));
  const positions = reusablePositions(s);
  // Approvers oversee every department even without the right to move their stock.
  const everyDept = can("stock.all_depts") || can("approval.decide");
  const recent = [...s.mv]
    .filter((m) => everyDept || itemById(s, m.item)?.dept === me.dept)
    .sort((x, y) => y.ts - x.ts)
    .slice(0, 7);

  const pending = pendingCount(s);
  const openIssues = s.inc.filter((i) => i.status !== "Resolved").length;
  const stockAlerts = attention.filter((a) => ["Low stock", "Near expiry", "Expired"].includes(a.kind)).length;
  const checked = spaces.filter((x) => x.status.label === "Checked").length;
  const faulty = s.assets.filter((x) => !x.retired && x.cond !== "Working").length;
  const countsDue = countCoverage(s).filter((c) => c.due).length;
  const inUse = s.cfg.reusableStates[1]?.key ?? "";

  const cards = [
    access.approvals && (
      <StatCard
        key="ap"
        label="Pending approvals"
        value={pending}
        sub={s.cfg.remote ? "Write-offs" : "Write-offs and corrections"}
        tone={pending ? "danger" : undefined}
      />
    ),
    access.stock && <StatCard key="sa" label="Stock alerts" value={stockAlerts} sub="Low stock or near expiry" tone={stockAlerts ? "warning" : undefined} />,
    access.checklists && (
      <StatCard
        key="sp"
        label={`${L.spaces} checked`}
        value={
          <>
            {checked}
            <span className="text-xl text-muted-foreground">/{spaces.length}</span>
          </>
        }
        sub={`${openIssues} open issue${openIssues === 1 ? "" : "s"}`}
        tone={openIssues ? "danger" : checked === spaces.length ? "success" : undefined}
      />
    ),
    // The server has no reports yet, so its approvers see the value here.
    (access.reports || (s.cfg.remote && access.approvals)) && (
      <StatCard key="sv" label="Stock value" value={money(stockValue(s))} sub={`At unit cost · ${s.items.length} item${s.items.length === 1 ? "" : "s"}`} />
    ),
    access.assets && <StatCard key="as" label="Faulty equipment" value={faulty} sub="Not working or damaged" tone={faulty ? "danger" : "success"} />,
    access.counts && <StatCard key="cd" label="Areas due a count" value={countsDue} sub="Not counted in 30 days" tone={countsDue ? "warning" : "success"} />,
    access.reusables && (
      <StatCard key="rs" label={`${L.reusable} in use`} value={s.ritems.reduce((n, r) => n + (positions[r.id]?.[inUse] ?? 0), 0)} sub={inUse} />
    ),
    !access.checklists && !s.cfg.remote && (
      <StatCard key="oi" label="Open issues" value={openIssues} sub="Faults and damage" tone={openIssues ? "danger" : undefined} />
    ),
  ]
    .filter(Boolean)
    .slice(0, 4);
  const columns = ["", "lg:grid-cols-1", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4"][cards.length];

  return (
    <AppLayout title={`${greeting}, ${me.name.split(" ")[0]}`} eyebrow="Today">
      <div className="space-y-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <p className="max-w-xl text-sm text-muted-foreground">
            Here's where things stand across {s.cfg.name}.{" "}
            <span className="text-foreground">
              {attention.length ? `${attention.length} thing${attention.length === 1 ? " needs" : "s need"} attention.` : "Nothing needs attention."}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            {access.checklists && can("checklist.submit") && (
              <Button variant="outline" onClick={() => navigate("/app/checklists")}>
                <ClipboardList className="h-4 w-4" /> Start {L.checklist.toLowerCase()}
              </Button>
            )}
            {canRecord && (
              <Button variant="success" onClick={() => setRecording(true)}>
                <Plus className="h-4 w-4" /> Record movement
              </Button>
            )}
          </div>
        </div>

        <SetupChecklist />

        <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${columns}`}>{cards}</div>

        <div className={`grid grid-cols-1 gap-8 ${access.checklists || access.reusables ? "xl:grid-cols-[1.7fr_1fr]" : ""}`}>
          <Section title="Needs attention" sub="Exceptions first">
            {attention.length ? (
              <>
                <ul className="divide-y divide-border">
                  {rows.map((alert, i) => (
                    <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3.5 text-sm sm:grid-cols-[160px_minmax(0,1fr)_auto]">
                      <span className="hidden sm:block">
                        <Pill tone={alert.tone}>{alert.kind}</Pill>
                      </span>
                      <div className="min-w-0">
                        <span className="mb-1 block sm:hidden">
                          <Pill tone={alert.tone}>{alert.kind}</Pill>
                        </span>
                        {alert.text}
                      </div>
                      <Link
                        to={alert.to}
                        className="rounded-md p-1.5 text-muted-foreground hover:bg-primary hover:text-primary-foreground"
                        aria-label={`Open ${alert.kind}`}
                      >
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </li>
                  ))}
                </ul>
                <Pager {...pager} noun="alerts" className="-mx-6 -mb-6 mt-2" />
              </>
            ) : (
              <p className="py-8 text-sm text-muted-foreground">All clear.</p>
            )}
          </Section>

          {(access.checklists || access.reusables) && (
            <div className="space-y-8">
              {access.checklists && (
                <Section
                  title={`${L.space} readiness`}
                  sub={`From ${L.checklists.toLowerCase()}`}
                  action={
                    <Link to="/app/checklists" className="text-xs text-muted-foreground hover:text-primary">
                      View all
                    </Link>
                  }
                >
                  <ul className="divide-y divide-border">
                    {spaces.map(({ space, status }) => (
                      <li key={space.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <Link to={`/app/checklists/${space.id}`} className="block truncate text-sm font-medium hover:text-primary hover:underline">
                            {space.name}
                          </Link>
                          <div className="truncate text-xs text-muted-foreground">
                            {status.last ? `${status.last.type} · ${fRel(status.last.ts)}` : "Never checked"}
                          </div>
                        </div>
                        <Pill tone={status.tone}>
                          {status.label}
                          {status.open ? ` · ${status.open}` : ""}
                        </Pill>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
              {access.reusables && <ReusablePulse />}
            </div>
          )}
        </div>

        {access.stock && (
          <Section
            title="Recent movements"
            sub={everyDept ? "Latest entries in the stock ledger" : `Latest ${me.dept} entries in the stock ledger`}
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate("/app/stock?tab=ledger")}>
                View ledger <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            }
          >
            {!recent.length && <p className="py-8 text-sm text-muted-foreground">No movements yet. Receive your opening stock to start the ledger.</p>}
            <ul className="divide-y divide-border">
              {recent.map((m) => {
                const item = itemById(s, m.item)!;
                return (
                  <li
                    key={m.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 py-3.5 text-sm sm:grid-cols-[64px_minmax(0,1fr)_auto_110px_90px]"
                  >
                    <span className="font-mono text-xs text-muted-foreground">#{m.no}</span>
                    <div className="min-w-0">
                      <div className="truncate">
                        {moveType(s, m.type).label} · {item.name}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {[locationName(s, m.from || m.to), m.ref, m.reason].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    <span className="whitespace-nowrap text-right font-medium tabular-nums">
                      {moveSign(m)}
                      {fq(m.qty)} {item.unit}
                    </span>
                    <span className="hidden items-center gap-2 sm:flex">
                      <Avatar name={userName(s, m.actor)} size={24} />
                      <span className="truncate text-xs text-muted-foreground">{userName(s, m.actor).split(" ")[0]}</span>
                    </span>
                    <span className="hidden text-right text-xs text-muted-foreground sm:block">
                      {m.status === "pending" ? <Pill tone="info">Waiting</Pill> : m.status === "rejected" ? <Pill tone="neutral">Rejected</Pill> : fRel(m.ts)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}
      </div>
      {recording && <MoveDialog onClose={() => setRecording(false)} />}
    </AppLayout>
  );
}

function ReusablePulse() {
  const { s, L } = useWs();
  const positions = reusablePositions(s);
  return (
    <Section title={`${L.reusable} pulse`} sub="Where every piece you own is right now">
      <div className="space-y-4 pt-4">
        {s.rtypes.map((type) => {
          const sizes = s.ritems.filter((r) => r.type === type.id);
          const total = (key: string) => sizes.reduce((n, r) => n + positions[r.id][key], 0);
          const own = total("own");
          return (
            <div key={type.id}>
              <div className="flex justify-between gap-2 text-sm">
                <span className="truncate">
                  {type.name}{" "}
                  <span className="text-muted-foreground">
                    · {sizes.length} size{sizes.length === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{own} owned</span>
              </div>
              <div
                className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={s.cfg.reusableStates.map((x) => `${x.key} ${total(x.key)}`).join(", ")}
              >
                {s.cfg.reusableStates.map(
                  (x) =>
                    total(x.key) > 0 && (
                      <span key={x.key} title={`${x.key}: ${total(x.key)}`} style={{ width: `${(total(x.key) / (own || 1)) * 100}%`, background: x.color }} />
                    ),
                )}
              </div>
            </div>
          );
        })}
        <ul className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] text-muted-foreground">
          {s.cfg.reusableStates.map((x) => (
            <li key={x.key} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ background: x.color }} />
              {x.key} · {s.ritems.reduce((n, r) => n + positions[r.id][x.key], 0)}
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

function SetupChecklist() {
  const { s, can, L } = useWs();
  // Its steps are the demo's; the server can't do most of them yet.
  if (s.cfg.remote || (!can("settings.manage") && !can("space.manage"))) return null;
  const modules = s.cfg.modules;
  const steps: [boolean, string, string, string][] = [
    [
      s.items.length > 0,
      "Add items to the catalogue",
      `Name, unit, ${L.department.toLowerCase()}, reorder level and cost for each stock item.`,
      "/app/stock?tab=catalogue",
    ],
    [
      s.mv.some((m) => m.type === "receive" && m.status === "posted"),
      "Receive opening stock",
      "Stores or a supervisor posts a verified physical count as the first receipt for each item.",
      "/app/stock",
    ],
    ...(modules.checklists
      ? [
          [
            activeSpaces(s).length > 0,
            `Add ${L.spaces.toLowerCase()}`,
            `Each ${L.space.toLowerCase()} gets a checklist of what should be there.`,
            "/app/checklists",
          ] as [boolean, string, string, string],
        ]
      : []),
    ...(modules.assets
      ? [
          [s.assets.length > 0, "Register equipment", "Asset code, serial, location and condition for each machine or appliance.", "/app/assets"] as [
            boolean,
            string,
            string,
            string,
          ],
        ]
      : []),
    ...(modules.reusables
      ? [[s.ritems.length > 0, `Add ${L.reusable.toLowerCase()} types`, "Item, size and opening count.", "/app/reusables"] as [boolean, string, string, string]]
      : []),
    [activeUsers(s).length > 1, "Add your team", "Give each person their own sign-in and role.", "/app/settings?tab=team"],
    [s.counts.some((c) => c.status !== "Draft"), "Do the first count", "Verify one area so later differences show up.", "/app/counts"],
  ];
  const done = steps.filter(([ok]) => ok).length;
  if (done === steps.length) return null;

  return (
    <section className="card-elevated p-6" aria-label="Setup checklist">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="font-display text-2xl leading-none">Finish setting up {s.cfg.name}</h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {done} of {steps.length} done
          </p>
        </div>
        <div className="h-2 w-40 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary" style={{ width: `${(done / steps.length) * 100}%` }} />
        </div>
      </div>
      <ol className="mt-2 divide-y divide-border">
        {steps.map(([ok, title, hint, to]) => (
          <li key={title} className="flex items-center gap-3 py-3">
            {ok ? (
              <CircleCheck aria-label="Done" className="h-5 w-5 shrink-0 text-success" />
            ) : (
              <Circle aria-label="To do" className="h-5 w-5 shrink-0 text-[#D0D5DD]" />
            )}
            <div className="min-w-0 flex-1">
              <div className={ok ? "text-sm text-muted-foreground line-through" : "text-sm font-medium"}>{title}</div>
              {!ok && <div className="text-xs text-muted-foreground">{hint}</div>}
            </div>
            {!ok && (
              <Link to={to} className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:border-primary hover:text-primary">
                Start
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
