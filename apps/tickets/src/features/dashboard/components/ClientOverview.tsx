import { useMemo, useState } from "react";
import { Link } from "../../../compat/router";
import { ArrowRight, HelpCircle, ClipboardList, Wrench, Headphones } from "lucide-react";
import type { ComponentType } from "react";
import { Avatar } from "../../../components/shared/Avatar";
import { LogTicketDialog } from "../../tickets";
import { useNotifications } from "../../notifications";
import { fmtDate, fmtRelative } from "../../../lib/format";
import { cn } from "../../../lib/utils";

type Request = {
  id: string;
  ticketNumber: string | null;
  title: string | null;
  status: string | null;
  assigneeName: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  resolvedAt: string | null;
};

const ACTIVE = new Set([
  "NEW", "OPEN", "IN_PROGRESS", "WORK_IN_PROGRESS", "PENDING",
  "ON_HOLD", "REOPENED", "WAITING_FOR_CUSTOMER", "WAITING_FOR_THIRD_PARTY",
]);

function up(s: string | null | undefined) {
  return (s ?? "").toUpperCase();
}

/** Client-facing status label + pill styling. */
function clientStatus(status: string | null): { label: string; cls: string } {
  switch (up(status)) {
    case "WAITING_FOR_CUSTOMER":
      return { label: "Needs your reply", cls: "bg-amber-100 text-amber-800" };
    case "IN_PROGRESS":
    case "WORK_IN_PROGRESS":
      // Orange to match the staff-facing "In Progress" status tone, distinct from
      // the amber used for "Needs your reply" so the two never look identical.
      return { label: "In progress", cls: "bg-orange-100 text-orange-800" };
    case "ON_HOLD":
    case "PENDING":
    case "WAITING_FOR_THIRD_PARTY":
      return { label: "On hold", cls: "bg-amber-50 text-amber-700" };
    case "RESOLVED":
      return { label: "Resolved", cls: "bg-emerald-100 text-emerald-800" };
    case "CLOSED":
      return { label: "Closed", cls: "bg-muted text-muted-foreground" };
    case "CANCELLED":
      return { label: "Cancelled", cls: "bg-muted text-muted-foreground" };
    case "REOPENED":
      return { label: "Reopened", cls: "bg-blue-50 text-blue-700" };
    default:
      return { label: "Registered", cls: "bg-blue-50 text-blue-700" };
  }
}

function sameMonth(iso: string | null, now: Date) {
  if (!iso) return false;
  const d = new Date(iso);
  return d.getUTCFullYear() === now.getUTCFullYear() && d.getUTCMonth() === now.getUTCMonth();
}

const FILTERS = ["All", "Needs your reply", "In progress", "Resolved"] as const;
type Filter = (typeof FILTERS)[number];

function matchesFilter(status: string | null, filter: Filter) {
  const s = up(status);
  switch (filter) {
    case "Needs your reply":
      return s === "WAITING_FOR_CUSTOMER";
    case "In progress":
      return s === "IN_PROGRESS" || s === "WORK_IN_PROGRESS";
    case "Resolved":
      return s === "RESOLVED" || s === "CLOSED";
    default:
      return true;
  }
}

const REQUEST_TYPES: { label: string; value: string; icon: ComponentType<{ className?: string }> }[] = [
  { label: "Query", value: "QUERY", icon: HelpCircle },
  { label: "Service request", value: "SERVICE_REQUEST", icon: ClipboardList },
  { label: "Maintenance", value: "MAINTENANCE", icon: Wrench },
  { label: "Technical support", value: "TECHNICAL_SUPPORT", icon: Headphones },
];

export function ClientOverview({ requests, isLoading }: { requests: Request[]; isLoading: boolean }) {
  const [filter, setFilter] = useState<Filter>("All");
  const { unseenTicketIds } = useNotifications();

  const stats = useMemo(() => {
    const now = new Date();
    return {
      active: requests.filter((r) => ACTIVE.has(up(r.status))).length,
      needsReply: requests.filter((r) => up(r.status) === "WAITING_FOR_CUSTOMER").length,
      resolvedThisMonth: requests.filter(
        (r) => (up(r.status) === "RESOLVED" || up(r.status) === "CLOSED") && sameMonth(r.resolvedAt ?? r.updatedAt, now),
      ).length,
      raisedThisMonth: requests.filter((r) => sameMonth(r.createdAt, now)).length,
    };
  }, [requests]);

  const visible = useMemo(
    () => requests.filter((r) => matchesFilter(r.status, filter)).slice(0, 6),
    [requests, filter],
  );

  const recent = useMemo(
    () =>
      [...requests]
        .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
        .slice(0, 4),
    [requests],
  );

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <StatCard
          label="Active requests"
          value={stats.active}
          sub={stats.needsReply > 0 ? `${stats.needsReply} needs your reply` : "Nothing needs you"}
          subClass={stats.needsReply > 0 ? "text-amber-700" : "text-muted-foreground"}
        />
        <StatCard label="Resolved this month" value={stats.resolvedThisMonth} sub="Closed requests" />
        <StatCard label="This month" value={stats.raisedThisMonth} sub="Requests raised" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.7fr_1fr]">
        {/* On mobile: Start a request on top, then Your requests, then Recent activity.
            On xl: Your requests fills the left column, the other two stack on the right. */}
        <section className="order-2 card-elevated p-6 xl:order-0 xl:col-start-1 xl:row-start-1 xl:row-span-2">
          <header className="flex items-center justify-between">
            <h2 className="font-display text-2xl leading-none text-foreground">Your requests</h2>
            <Link
              to="/app/ticket-management"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </header>

          <div className="mt-4 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                  filter === f
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="mt-2 divide-y divide-border">
            {isLoading ? (
              <p className="py-8 text-sm text-muted-foreground">Loading your requests…</p>
            ) : visible.length === 0 ? (
              <p className="py-8 text-sm text-muted-foreground">No requests here yet.</p>
            ) : (
              visible.map((r) => {
                const s = clientStatus(r.status);
                const updated = r.updatedAt && r.updatedAt !== r.createdAt;
                const unseen = unseenTicketIds.has(r.id);
                return (
                  <div key={r.id} className={cn("py-5", unseen && "-mx-3 rounded-md bg-amber-50 px-3 ring-1 ring-inset ring-amber-200")}>
                    <div className="flex flex-wrap items-center gap-3">
                      {unseen && <span aria-label="Updated" className="h-2 w-2 shrink-0 rounded-full bg-amber-500 animate-pulse" />}
                      <Link
                        to="/app/ticket-management/$id"
                        params={{ id: r.id }}
                        className="text-base font-medium text-foreground hover:text-primary"
                      >
                        {r.title ?? "Untitled request"}
                      </Link>
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", s.cls)}>{s.label}</span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                      {r.ticketNumber ?? r.id}
                      {"  ·  "}
                      {updated ? `Updated ${fmtRelative(r.updatedAt!)}` : `Opened ${fmtDate(r.createdAt ?? "")}`}
                    </div>
                    <div className="mt-2 flex items-center gap-2.5 text-sm text-muted-foreground">
                      <Avatar name={r.assigneeName ?? "Support"} size={24} className="text-[10px]" />
                      <span className="truncate">
                        {r.assigneeName
                          ? `${r.assigneeName} is handling this.`
                          : "Awaiting assignment — the support team will pick this up shortly."}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="order-1 card-elevated p-6 xl:order-0 xl:col-start-2 xl:row-start-1">
          <h2 className="font-display text-2xl leading-none text-foreground">Start a request</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Pick the closest match — you can add detail on the next screen.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {REQUEST_TYPES.map((t) => (
              <LogTicketDialog
                key={t.value}
                defaultRequestType={t.value}
                trigger={
                  <button
                    type="button"
                    className="flex flex-col gap-3 rounded-lg border border-border p-4 text-left transition-colors hover:border-primary hover:bg-muted/40"
                  >
                    <t.icon className="h-5 w-5 text-primary" />
                    <span className="text-sm font-medium text-foreground">{t.label}</span>
                  </button>
                }
              />
            ))}
          </div>
        </section>

        <section className="order-3 card-elevated p-6 xl:order-0 xl:col-start-2 xl:row-start-2">
          <h2 className="font-display text-2xl leading-none text-foreground">Recent activity</h2>
          <ul className="mt-4 space-y-4">
            {recent.length === 0 ? (
              <li className="text-sm text-muted-foreground">No recent activity.</li>
            ) : (
              recent.map((r) => {
                const s = clientStatus(r.status);
                const unseen = unseenTicketIds.has(r.id);
                return (
                  <li key={r.id} className="flex gap-3">
                    <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full border border-primary", unseen && "border-amber-500 bg-amber-500 animate-pulse")} />
                    <div className="min-w-0">
                      <Link
                        to="/app/ticket-management/$id"
                        params={{ id: r.id }}
                        className="block truncate text-sm text-foreground hover:text-primary"
                      >
                        {r.title ?? r.ticketNumber} — {s.label}
                      </Link>
                      <div className="text-xs text-muted-foreground">{fmtRelative(r.updatedAt ?? r.createdAt ?? "")}</div>
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}

function StatCard({
  label, value, sub, subClass = "text-muted-foreground",
}: { label: string; value: number; sub: string; subClass?: string }) {
  return (
    <div className="card-elevated p-6">
      <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-2 font-display text-4xl text-foreground tabular-nums">{value}</div>
      <div className={cn("mt-2 text-sm", subClass)}>{sub}</div>
    </div>
  );
}
