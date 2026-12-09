import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../../components/ui/button";
import { Textarea } from "../../../../components/ui/textarea";
import { cn } from "../../../../lib/utils";
import { avatarColor, initials } from "../../../../lib/avatar-color";
import { fmtRelative } from "../../../../lib/format";
import { backendCommentToMessage } from "../../mappers";
import { useCreateTicketComment, useTicketComments } from "../../hooks/useTicketComments";
import type { Message, Ticket } from "../../types";

export function ConversationTab({ ticket, locked = false }: { ticket: Ticket; locked?: boolean }) {
  const commentsQuery = useTicketComments(ticket.id, "public");
  const createComment = useCreateTicketComment();
  const [draft, setDraft] = useState("");
  const messages = commentsQuery.data
    ? commentsQuery.data.comments.map((comment) => backendCommentToMessage(comment, commentsQuery.data.currentUserId))
    : ticket.messages;

  function send() {
    if (!draft.trim()) return;
    createComment.mutate(
      { ticketId: ticket.id, content: draft.trim(), internalNote: false },
      {
        onSuccess: () => {
          setDraft("");
          toast.success("Reply sent");
        },
        onError: (err) => {
          toast.error(err instanceof Error && err.message ? err.message : "Couldn't send reply.");
        },
      },
    );
  }

  return (
    <div className="card-elevated p-6">
      <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">Conversation</h3>
      <ul className="mt-5 space-y-4">
        {messages.map((m) => <MessageBubble key={m.id} m={m} />)}
        {messages.length === 0 && (
          <li className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {commentsQuery.isLoading ? "Loading messages..." : "No messages yet."}
          </li>
        )}
      </ul>
      {locked ? (
        <p className="mt-6 rounded-md border border-dashed border-border bg-muted/30 p-4 text-center text-sm text-muted-foreground">
          This ticket is {ticket.status.toLowerCase()}. Reopen it to reply.
        </p>
      ) : (
        <div className="mt-6 space-y-3 border-t border-border pt-5">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="Reply to the requester…"
            className="resize-none rounded-md border-border bg-card"
          />
          <div className="flex justify-end">
            <Button onClick={send} disabled={!draft.trim() || createComment.isPending} className="gap-1.5" style={{ backgroundColor: "#067647", color: "#FFFFFF" }}>
              <Send className="h-3.5 w-3.5" /> Send
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function MessageBubble({ m }: { m: Message }) {
  const out = m.direction === "out";
  const c = avatarColor(m.author);
  return (
    <li className={cn("flex gap-3", out ? "flex-row-reverse" : "")}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold" style={{ backgroundColor: c.bg, color: c.fg }}>
        {initials(m.author)}
      </span>
      <div className={cn("max-w-[75%] rounded-lg border px-4 py-3", out ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted")}>
        <div className={cn("flex items-baseline justify-between gap-3 text-[11px]", out ? "text-primary-foreground/80" : "text-muted-foreground")}>
          <span className="font-medium">{m.author}</span>
          <span className="font-mono">{fmtRelative(m.createdAt)}</span>
        </div>
        <div className={cn("mt-1.5 whitespace-pre-line text-sm", out ? "text-primary-foreground" : "text-foreground")}>{m.text}</div>
      </div>
    </li>
  );
}
