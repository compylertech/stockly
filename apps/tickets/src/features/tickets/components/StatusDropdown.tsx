import { useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import { toast } from "sonner";
import { getRouteApi } from "../../../compat/router";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "../../../components/ui/dropdown-menu";
import { useChangeTicketStatus } from "../hooks/useChangeTicketStatus";
import { useCreateTicketComment, useUpdateTicketCommentPin } from "../hooks/useTicketComments";
import { useUploadTicketAttachment } from "../hooks/useTicketAttachments";
import { STATUS_TONE, getValidTransitions, transitionLabel, statusLabel } from "../status-machine";
import { TicketStatusPill } from "./pills";
import { ResolveDialog, formatResolutionNote, type ResolutionDetails } from "./ResolveDialog";
import { isClientUser } from "../../../lib/roles";
import type { TicketStatus } from "../types";

const appRoute = getRouteApi("/app");

export function StatusDropdown({
  ticketId,
  ticketLabel,
  status,
  size = "md",
  readOnly = false,
}: {
  ticketId: string;
  ticketLabel?: string;
  status: TicketStatus;
  size?: "sm" | "md";
  readOnly?: boolean;
}) {
  const changeStatus = useChangeTicketStatus();
  const createComment = useCreateTicketComment();
  const pinComment = useUpdateTicketCommentPin();
  const uploadAttachment = useUploadTicketAttachment();
  const { user } = appRoute.useRouteContext();
  const tone = STATUS_TONE[status];
  const nexts = getValidTransitions(status);
  const displayId = ticketLabel ?? ticketId;
  const [resolveOpen, setResolveOpen] = useState(false);

  const applyStatus = (n: TicketStatus, label: string) => {
    changeStatus.mutate(
      { ticketId, status: n },
      {
        onSuccess: () => {
          toast.success(`${displayId} → ${label === "Reopen" ? "Reopened (In Progress)" : n}`);
        },
        onError: (err) => {
          toast.error(err instanceof Error && err.message ? err.message : "Status change blocked");
        },
      },
    );
  };

  const handleResolve = async (details: ResolutionDetails) => {
    setResolveOpen(false);
    const note = formatResolutionNote(details);
    try {
      if (details.jobCard) {
        await uploadAttachment.mutateAsync({
          ticketId,
          file: details.jobCard,
          displayName: "Job Card",
        });
      }
      const comment = await createComment.mutateAsync({
        ticketId,
        content: note,
        internalNote: true,
      });
      if (comment?.id) {
        await pinComment.mutateAsync({ ticketId, commentId: comment.id, isPinned: true });
      }
      await changeStatus.mutateAsync({ ticketId, status: "Resolved" });
      toast.success(`${displayId} → Resolved`);
    } catch (err) {
      toast.error(
        err instanceof Error && err.message ? err.message : "Couldn't resolve the ticket.",
      );
    }
  };

  // CRM client users (and explicitly locked usages) can't change status —
  // show a read-only pill instead.
  if (readOnly || isClientUser(user.defaultRole)) {
    return <TicketStatusPill status={status} />;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-opacity hover:opacity-80 ${
              size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs"
            }`}
            style={{ backgroundColor: tone.bg, color: tone.fg }}
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: tone.dot }}
            />
            {statusLabel(status)}
            <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuLabel className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Change status
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled className="text-muted-foreground">
            <Check className="mr-2 h-3.5 w-3.5 opacity-100" />
            {statusLabel(status)} <span className="ml-auto text-[10px]">current</span>
          </DropdownMenuItem>
          {nexts.map((n) => {
            const label = transitionLabel(status, n);
            const t = STATUS_TONE[n];
            return (
              <DropdownMenuItem
                key={n}
                disabled={changeStatus.isPending}
                onClick={(e) => {
                  e.stopPropagation();
                  if (n === "Resolved") {
                    setResolveOpen(true);
                    return;
                  }
                  applyStatus(n, label);
                }}
              >
                <span
                  className="mr-2 h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: t.dot }}
                />
                {label}
                {label === "Reopen" && (
                  <span className="ml-auto text-[10px] text-muted-foreground">→ In Progress</span>
                )}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <ResolveDialog open={resolveOpen} onOpenChange={setResolveOpen} onConfirm={handleResolve} />
    </>
  );
}
