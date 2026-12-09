import { Link, useNavigate, useParams } from "../compat/router";
import { ChevronLeft, Mail, Phone, Calendar, Globe2, IdCard } from "lucide-react";
import { AppLayout } from "../layouts/AppLayout";
import { Button } from "../components/ui/button";
import { cn } from "../lib/utils";
import { roleLabel } from "../lib/format";
import {
  usePersonDetail,
  ProfileHeader, ReportingLine, DirectReportsGrid, RecentTicketsList,
  type Employee, type AvailabilityStatus,
} from "../features/people";
import type { TicketStatus } from "../features/tickets";
import type { RecentTicket } from "../features/people/components/RecentTicketsList";
import type { PersonDetailData, PersonTicketSummary, UserRelationship } from "../lib/api/people.functions";

function fullName(firstName?: string | null, lastName?: string | null, fallback?: string | null) {
  return [firstName, lastName].filter(Boolean).join(" ") || fallback || "—";
}

function formatStableDate(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function personFromDetail(detail: PersonDetailData): Employee {
  const profile = detail.employmentProfile;
  const department = profile?.departmentName ?? detail.department?.name ?? undefined;
  return {
    id: detail.user.id,
    fullName: fullName(
      profile?.firstName ?? detail.user.firstName,
      profile?.lastName ?? detail.user.lastName,
      detail.user.email,
    ),
    email: detail.user.email ?? "—",
    phone: detail.user.phoneNumber ?? "—",
    available: detail.user.availabilityStatus === "AVAILABLE",
    assignedTickets: detail.stats?.activeTicketCount,
    role: profile?.jobTitle ?? (detail.user.defaultRole ? roleLabel(detail.user.defaultRole) : undefined),
    department,
    managerId: detail.supervisor?.ownerUserId ?? profile?.managerUserId ?? null,
    joinedAt: profile?.hireDate ?? detail.user.createdAt ?? undefined,
    timezone: undefined,
  };
}

function employeeFromRelationship(
  relationship: UserRelationship,
  side: "owner" | "member",
  department?: string,
): Employee {
  const isOwner = side === "owner";
  return {
    id: isOwner ? relationship.ownerUserId : relationship.memberUserId,
    fullName: (isOwner ? relationship.ownerUserName : relationship.memberUserName) ?? "—",
    role: undefined,
    department,
    managerId: isOwner ? null : relationship.ownerUserId,
    timezone: undefined,
  };
}

function backendStatus(status?: string | null): TicketStatus | undefined {
  switch ((status ?? "").toUpperCase()) {
    case "IN_PROGRESS":
      return "In Progress";
    case "ON_HOLD":
    case "PENDING":
      return "On Hold";
    case "PENDING_PART_REPLACEMENT":
      return "Pending Part Replacement";
    case "RESOLVED":
      return "Resolved";
    case "CLOSED":
      return "Closed";
    case "OPEN":
      return "Open";
    default:
      return undefined;
  }
}

function ticketFromBackend(ticket: PersonTicketSummary): RecentTicket {
  return {
    id: ticket.ticketNumber ?? ticket.id,
    subject: ticket.title ?? "—",
    status: backendStatus(ticket.status),
  };
}

function formatResolveMinutes(minutes?: number | null) {
  if (minutes == null) return "—";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hours < 24) return mins ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours ? `${days}d ${remainingHours}h` : `${days}d`;
}

export function PersonDetailPage() {
  const { id } = useParams({ from: "/app/people/$id" });
  const navigate = useNavigate();
  const { data: detail, isLoading } = usePersonDetail(id);

  if (isLoading) {
    return (
      <AppLayout eyebrow="People" title="Loading…">
        <div className="card-elevated p-10 text-center text-sm text-muted-foreground">Loading profile…</div>
      </AppLayout>
    );
  }

  if (!detail) {
    return (
      <AppLayout eyebrow="People" title="Not found">
        <div className="card-elevated p-10 text-center text-sm text-muted-foreground">
          That person no longer exists.
          <div className="mt-4">
            <Button onClick={() => navigate({ to: "/app/user-management" })}>Back to people</Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  const person = personFromDetail(detail);
  const availabilityStatus: AvailabilityStatus = detail.user.availabilityStatus;
  const employeeId = detail.user.userNumber ?? detail.employmentProfile?.id ?? detail.user.id;
  const departmentName = detail.employmentProfile?.departmentName ?? detail.department?.name ?? undefined;
  const manager = detail.supervisor ? employeeFromRelationship(detail.supervisor, "owner", departmentName) : undefined;
  const reports = detail.directReports.map((r) => employeeFromRelationship(r, "member", departmentName));
  const myTickets = detail.recentTickets.map(ticketFromBackend);
  const active = detail.stats?.activeTicketCount ?? "—";
  const resolved30d = detail.stats?.resolvedTicketCount ?? "—";
  const avgResolve = formatResolveMinutes(detail.stats?.averageResolveMinutes);
  const parentDepartmentName = detail.department?.parentDepartmentName ?? "—";
  const departmentMemberCount = detail.department?.memberCount ?? "—";
  const directReportCount = detail.directReportCount ?? reports.length;

  return (
    <AppLayout eyebrow="People" title={person.fullName}>
      <div className="space-y-6">
        <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit gap-1 text-muted-foreground hover:bg-primary hover:text-primary-foreground">
          <Link to="/app/user-management"><ChevronLeft className="h-4 w-4" /> Back to people</Link>
        </Button>

        <ProfileHeader person={person} availabilityStatus={availabilityStatus} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { label: "Active tickets", value: active },
            { label: "Resolved (30d)", value: resolved30d },
            { label: "Avg. resolve time", value: avgResolve },
          ].map((s) => (
            <div key={s.label} className="card-elevated-sm flex h-full flex-col justify-between p-6">
              <div className="font-display text-4xl leading-[1.15] text-foreground tabular-nums">{s.value}</div>
              <div className="mt-3 text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="card-elevated p-6">
            <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">Details</h3>
            <dl className="mt-4 space-y-3 text-sm">
              <DetailRow Icon={Mail} label="Email" value={person.email ?? "—"} />
              <DetailRow Icon={Phone} label="Phone" value={person.phone ?? "—"} />
              <DetailRow Icon={Calendar} label="Joined" value={formatStableDate(person.joinedAt)} />
              <DetailRow Icon={Globe2} label="Timezone" value={person.timezone ?? "—"} />
              <DetailRow Icon={IdCard} label="Employee ID" value={employeeId} mono />
            </dl>
          </section>

          <section className="card-elevated p-6">
            <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">Department</h3>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="text-muted-foreground">Department</span>
                <span className="font-medium text-foreground">{person.department ?? "—"}</span>
              </div>
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="text-muted-foreground">Parent group</span>
                <span className="font-medium text-foreground">{parentDepartmentName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Member count</span>
                <span className="font-display text-lg leading-none text-foreground tabular-nums">{departmentMemberCount}</span>
              </div>
            </div>
          </section>
        </div>

        <section className="card-elevated p-6">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">Reporting line</h3>
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <div className="mb-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Reports up to</div>
              <ReportingLine person={person} manager={manager} />
            </div>
            <div>
              <div className="mb-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Direct reports <span className="text-muted-foreground">· {directReportCount}</span>
              </div>
              <DirectReportsGrid reports={reports} />
            </div>
          </div>
        </section>

        <section className="card-elevated p-6">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground hover:bg-primary hover:text-primary-foreground">Recent tickets</h3>
          <RecentTicketsList tickets={myTickets} />
        </section>
      </div>
    </AppLayout>
  );
}

function DetailRow({ Icon, label, value, mono }: { Icon: typeof Mail; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center gap-3 border-b border-border pb-3 last:border-0 last:pb-0">
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="w-28 text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 flex-1 truncate text-foreground", mono && "font-mono text-xs")}>{value}</span>
    </div>
  );
}
