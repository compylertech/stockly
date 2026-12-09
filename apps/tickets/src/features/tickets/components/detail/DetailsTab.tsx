import { Link } from "../../../../compat/router";
import { fmtDate, toBankNameCase } from "../../../../lib/format";
import { avatarColor, initials } from "../../../../lib/avatar-color";
import { findEmployeeByName } from "../../../people";
import { StatusDropdown } from "../StatusDropdown";
import { TicketPriorityPill } from "../pills";
import { ticketDisplayId } from "../../display";
import { ActivityTimeline } from "./ActivityTimeline";
import { useTicketHistory } from "../../hooks/useTicketHistory";
import { useBankOptions, useBankBranchOptions } from "../../hooks/useTicketFormOptions";
import type { Ticket } from "../../types";

export function DetailsTab({
  ticket,
  locked = false,
  showBankFields = false,
}: {
  ticket: Ticket;
  locked?: boolean;
  /** AddTech-internal-only: show the ATM-support Bank/Bank Branch fields. */
  showBankFields?: boolean;
}) {
  const c = avatarColor(ticket.assignee);
  const r = avatarColor(ticket.requester.name);
  const { data: history } = useTicketHistory(ticket.id);
  const activity = history && history.length > 0 ? history : ticket.activity;

  const banksQuery = useBankOptions({}, showBankFields);
  const branchesQuery = useBankBranchOptions(
    ticket.bankId ?? "",
    showBankFields && Boolean(ticket.bankId),
  );
  const bankName = banksQuery.data?.find((b) => b.id === ticket.bankId)?.name;
  const branchName = branchesQuery.data?.find((b) => b.id === ticket.bankBranchId)?.name;

  const details: Array<[string, React.ReactNode]> = [
    [
      "Status",
      <StatusDropdown
        key="st"
        ticketId={ticket.id}
        ticketLabel={ticketDisplayId(ticket)}
        status={ticket.status}
        readOnly={locked}
      />,
    ],
    ["Priority", <TicketPriorityPill key="p" priority={ticket.priority} />],
    ["Category", ticket.category],
    [
      "Reference ID",
      <span key="r" className="font-mono text-xs">
        {ticket.referenceId}
      </span>,
    ],
    ["Team", ticket.team],
    ["Assigned engineer", ticket.assignee],
    ...(showBankFields && ticket.bankId
      ? ([["Bank", bankName ? toBankNameCase(bankName) : "—"]] as Array<[string, React.ReactNode]>)
      : []),
    ...(showBankFields && ticket.bankBranchId
      ? ([["Bank Branch", branchName ? toBankNameCase(branchName) : "—"]] as Array<
          [string, React.ReactNode]
        >)
      : []),
    ["Opened", fmtDate(ticket.openedAt)],
    ["SLA due", fmtDate(ticket.slaDue)],
    ...(ticket.resolvedAt
      ? ([["Resolved", fmtDate(ticket.resolvedAt)]] as Array<[string, React.ReactNode]>)
      : []),
    ...(ticket.closedAt
      ? ([["Closed", fmtDate(ticket.closedAt)]] as Array<[string, React.ReactNode]>)
      : []),
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.7fr_1fr]">
      <div className="space-y-6">
        <section className="card-elevated p-6">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Ticket details
          </h3>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
            {details.map(([k, v]) => (
              <div key={k as string} className="space-y-1">
                <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {k}
                </dt>
                <dd className="text-sm text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card-elevated p-6">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Description
          </h3>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground">
            {ticket.description || "No description provided."}
          </p>
        </section>

        <section className="card-elevated p-6">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Activity
          </h3>
          <ActivityTimeline activity={activity} />
        </section>
      </div>

      <div className="space-y-6">
        <section className="card-elevated p-6">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Assignee
          </h3>
          {(() => {
            const emp = findEmployeeByName(ticket.assignee);
            const inner = (
              <>
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold"
                  style={{ backgroundColor: c.bg, color: c.fg }}
                >
                  {initials(ticket.assignee)}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground group-hover:text-primary">
                    {ticket.assignee}
                  </div>
                  <div className="text-xs text-muted-foreground">{emp?.role ?? "—"}</div>
                </div>
              </>
            );
            return emp ? (
              <Link
                to="/app/people/$id"
                params={{ id: emp.id }}
                className="group mt-4 flex items-center gap-3 rounded-md -m-2 p-2 transition-colors hover:bg-[#F9FAFB]"
              >
                {inner}
              </Link>
            ) : (
              <div className="mt-4 flex items-center gap-3">{inner}</div>
            );
          })()}
        </section>
        <section className="card-elevated p-6">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Requester
          </h3>
          <div className="mt-4 flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold"
              style={{ backgroundColor: r.bg, color: r.fg }}
            >
              {initials(ticket.requester.name)}
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-foreground">
                {ticket.requester.name}
              </div>
              {ticket.requester.company && (
                <div className="truncate text-xs text-muted-foreground">
                  {ticket.requester.company}
                </div>
              )}
            </div>
          </div>
          <dl className="mt-4 space-y-2 border-t border-border pt-3 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Email</dt>
              <dd className="truncate text-foreground">{ticket.requester.email}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Phone</dt>
              <dd className="truncate text-foreground">{ticket.requester.phone || "—"}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
