import { useEffect, useState } from "react";
import { useNavigate, useParams, getRouteApi } from "../compat/router";
import { toast } from "sonner";
import { useNotifications } from "../features/notifications";
import { AppLayout } from "../layouts/AppLayout";
import { Button } from "../components/ui/button";
import { cn } from "../lib/utils";
import { isAddTechUser, isClientUser } from "../lib/roles";
import {
  useAssignTicket,
  useTicket,
  useTicketComments,
  useTicketDetail,
  useTicketMutations,
  useTicketAttachments,
  useUploadTicketAttachment,
  useChangeTicketStatus,
  useCreateTicketComment,
  useUpdateTicketCommentPin,
  DetailHeader,
  DetailsTab,
  ConversationTab,
  HistoryTab,
  AttachmentsTab,
  ResolveDialog,
  ReassignModal,
  formatResolutionNote,
  type ResolutionDetails,
} from "../features/tickets";
import { ticketDisplayId } from "../features/tickets/display";

const tabs = ["Overview", "Communications", "Internal Notes", "Attachments"] as const;
type Tab = (typeof tabs)[number];
const appRoute = getRouteApi("/app");

export function TicketDetailPage() {
  const { id } = useParams({ from: "/app/ticket-management/$id" });
  const navigate = useNavigate();
  const { user } = appRoute.useRouteContext();
  // External CRM client users can't reassign/resolve or view internal notes.
  const isClient = isClientUser(user.defaultRole);
  const showBankFields = isAddTechUser(user.email);

  // Opening a ticket counts as seeing it — clear its "updated" flag.
  const { markTicketRead } = useNotifications();
  useEffect(() => {
    markTicketRead(id);
  }, [id, markTicketRead]);
  const mockTicket = useTicket(id);
  const ticketQuery = useTicketDetail(id);
  const ticket = ticketQuery.data ?? mockTicket;
  const mockTabsTicket = mockTicket ?? ticket;
  const { resolve, reassign, setStatus, addAttachment } = useTicketMutations();
  const assignTicket = useAssignTicket();
  const changeStatus = useChangeTicketStatus();
  const createComment = useCreateTicketComment();
  const pinComment = useUpdateTicketCommentPin();
  const uploadAttachment = useUploadTicketAttachment();

  async function handleReopen() {
    // Reopening always lands on "In Progress" — never back to "Open"/"Registered".
    // Mock tickets (TK-… ids) just update the local store.
    if (id.startsWith("TK-")) {
      setStatus(id, "In Progress");
      toast.success(`${displayId} reopened`);
      return;
    }
    try {
      await changeStatus.mutateAsync({ ticketId: id, status: "In Progress" });
      toast.success(`${displayId} reopened`);
    } catch (err) {
      toast.error(
        err instanceof Error && err.message ? err.message : "Couldn't reopen the ticket.",
      );
    }
  }

  async function handleResolve(details: ResolutionDetails) {
    setConfirmOpen(false);
    const note = formatResolutionNote(details);
    // Mock tickets (TK-… ids) just update the local store.
    if (id.startsWith("TK-")) {
      if (details.jobCard) {
        const file = details.jobCard;
        const reader = new FileReader();
        reader.onload = () => {
          addAttachment(id, file, String(reader.result || ""));
          resolve(id, note);
          toast.success(`${displayId} marked as Resolved`);
        };
        reader.readAsDataURL(file);
        return;
      }
      resolve(id, note);
      toast.success(`${displayId} marked as Resolved`);
      return;
    }
    try {
      if (details.jobCard) {
        await uploadAttachment.mutateAsync({
          ticketId: id,
          file: details.jobCard,
          displayName: "Job Card",
        });
      }
      const comment = await createComment.mutateAsync({
        ticketId: id,
        content: note,
        internalNote: true,
      });
      if (comment?.id) {
        await pinComment.mutateAsync({ ticketId: id, commentId: comment.id, isPinned: true });
      }
      await changeStatus.mutateAsync({ ticketId: id, status: "Resolved" });
      toast.success(`${displayId} marked as Resolved`);
    } catch (err) {
      toast.error(
        err instanceof Error && err.message ? err.message : "Couldn't resolve the ticket.",
      );
    }
  }
  const publicCommentsQuery = useTicketComments(id, "public", Boolean(ticket));
  const internalCommentsQuery = useTicketComments(id, "internal", Boolean(ticket));
  const attachmentsQuery = useTicketAttachments(id, Boolean(ticket) && !id.startsWith("TK-"));

  const [tab, setTab] = useState<Tab>("Overview");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reassignOpen, setReassignOpen] = useState(false);

  if (ticketQuery.isLoading && !mockTicket) {
    return (
      <AppLayout eyebrow="Tickets" title="Loading…">
        <div className="card-elevated p-10 text-center text-sm text-muted-foreground">
          Loading ticket…
        </div>
      </AppLayout>
    );
  }

  if (!ticket || !mockTabsTicket) {
    return (
      <AppLayout eyebrow="Tickets" title="Not found">
        <div className="card-elevated p-10 text-center text-sm text-muted-foreground">
          That ticket no longer exists.
          <div className="mt-4">
            <Button onClick={() => navigate({ to: "/app/ticket-management" })}>
              Back to tickets
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  // Resolved/Closed = final state: locked until reopened (back to In Progress only).
  const locked = ticket.status === "Resolved" || ticket.status === "Closed";
  const visibleTabs = tabs.filter((t) => !(isClient && t === "Internal Notes"));
  const counts: Record<Tab, number> = {
    Overview: ticket.activity.filter((a) => a.state !== "pending").length,
    Communications: publicCommentsQuery.data?.comments.length ?? mockTabsTicket.messages.length,
    "Internal Notes": internalCommentsQuery.data?.comments.length ?? mockTabsTicket.notes.length,
    Attachments: attachmentsQuery.data?.length ?? mockTabsTicket.attachments.length,
  };
  const displayId = ticketDisplayId(ticket);

  return (
    <AppLayout eyebrow="Tickets" title={displayId}>
      <div className="space-y-8">
        <DetailHeader
          ticket={ticket}
          onReassign={() => setReassignOpen(true)}
          onResolve={() => setConfirmOpen(true)}
          onReopen={handleReopen}
          showActions={!isClient}
        />

        <div className="flex items-center gap-8 border-b border-border overflow-x-auto">
          {visibleTabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "relative -mb-px shrink-0 pb-3 text-sm transition-colors",
                tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t}
              <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">{counts[t]}</span>
              {tab === t && <span className="absolute -bottom-px left-0 h-px w-full bg-primary" />}
            </button>
          ))}
        </div>

        {tab === "Overview" && (
          <DetailsTab ticket={ticket} locked={locked} showBankFields={showBankFields} />
        )}
        {tab === "Communications" && <ConversationTab ticket={mockTabsTicket} locked={locked} />}
        {tab === "Internal Notes" && !isClient && (
          <HistoryTab ticket={mockTabsTicket} locked={locked} />
        )}
        {tab === "Attachments" && <AttachmentsTab ticket={mockTabsTicket} locked={locked} />}
      </div>

      <ResolveDialog open={confirmOpen} onOpenChange={setConfirmOpen} onConfirm={handleResolve} />

      <ReassignModal
        open={reassignOpen}
        onOpenChange={setReassignOpen}
        ticketId={ticket.id}
        ticketLabel={displayId}
        currentAssignee={ticket.assignee}
        onReassign={(assignee) => {
          if (ticket.id.startsWith("TK-")) {
            reassign(ticket.id, assignee.fullName);
            toast.success(`Reassigned to ${assignee.fullName}`);
            return;
          }
          assignTicket.mutate(
            { ticketId: ticket.id, assigneeId: assignee.id },
            {
              onSuccess: () => {
                toast.success(`Reassigned to ${assignee.fullName}`);
              },
              onError: (err) => {
                toast.error(
                  err instanceof Error && err.message ? err.message : "Couldn't reassign ticket.",
                );
              },
            },
          );
        }}
      />
    </AppLayout>
  );
}
