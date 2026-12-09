import { useMemo, useState } from "react";
import { Pin, PinOff, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../../components/ui/button";
import { Textarea } from "../../../../components/ui/textarea";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "../../../../components/ui/dropdown-menu";
import { avatarColor, initials } from "../../../../lib/avatar-color";
import { fmtRelative } from "../../../../lib/format";
import { backendCommentToNote } from "../../mappers";
import {
  useCreateTicketComment,
  useDeleteTicketComment,
  useTicketComments,
  useUpdateTicketCommentPin,
} from "../../hooks/useTicketComments";
import { useTicketMutations } from "../../hooks/useTicketMutations";
import type { Note, Ticket } from "../../types";

export function HistoryTab({ ticket, locked = false }: { ticket: Ticket; locked?: boolean }) {
  const { addNote, togglePin, removeNote } = useTicketMutations();
  const commentsQuery = useTicketComments(ticket.id, "internal");
  const createComment = useCreateTicketComment();
  const updatePin = useUpdateTicketCommentPin();
  const deleteComment = useDeleteTicketComment();
  const [draft, setDraft] = useState("");
  const hasBackendNotes = Boolean(commentsQuery.data);
  const notes = commentsQuery.data
    ? commentsQuery.data.comments.map(backendCommentToNote)
    : ticket.notes;

  const sorted = useMemo(() => {
    return [...notes].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [notes]);

  function addInternalNote() {
    if (!draft.trim()) return;
    if (!hasBackendNotes && ticket.id.startsWith("TK-")) {
      addNote(ticket.id, draft.trim());
      setDraft("");
      toast.success("Note added");
      return;
    }
    createComment.mutate(
      { ticketId: ticket.id, content: draft.trim(), internalNote: true },
      {
        onSuccess: () => {
          setDraft("");
          toast.success("Note added");
        },
        onError: (err) => {
          toast.error(err instanceof Error && err.message ? err.message : "Couldn't add note.");
        },
      },
    );
  }

  function toggleBackendPin(note: Note) {
    updatePin.mutate(
      { ticketId: ticket.id, commentId: note.id, isPinned: !note.pinned },
      {
        onSuccess: () => {
          toast.success(note.pinned ? "Note unpinned" : "Note pinned");
        },
        onError: (err) => {
          toast.error(err instanceof Error && err.message ? err.message : "Couldn't update note.");
        },
      },
    );
  }

  function removeBackendNote(note: Note) {
    deleteComment.mutate(
      { ticketId: ticket.id, commentId: note.id },
      {
        onSuccess: () => {
          toast.success("Note removed");
        },
        onError: (err) => {
          toast.error(err instanceof Error && err.message ? err.message : "Couldn't delete note.");
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      {locked ? (
        <div className="card-elevated p-6">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">Add internal note</h3>
          <p className="mt-3 rounded-md border border-dashed border-border bg-muted/30 p-4 text-center text-sm text-muted-foreground">
            This ticket is {ticket.status.toLowerCase()}. Reopen it to add notes.
          </p>
        </div>
      ) : (
        <div className="card-elevated p-6">
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">Add internal note</h3>
          <p className="mt-1 text-xs text-muted-foreground">Visible to teammates only. Requesters never see these.</p>
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="Share context, blockers, decisions…"
            className="mt-4 resize-none rounded-md border-border bg-card"
          />
          <div className="mt-3 flex justify-end">
            <Button
              onClick={addInternalNote}
              disabled={!draft.trim() || createComment.isPending}
              className="gap-1.5"
              style={{ backgroundColor: "#067647", color: "#FFFFFF" }}
            >
              Add note
            </Button>
          </div>
        </div>
      )}

      <ul className="space-y-3">
        {sorted.map((n) => (
          <NoteItem
            key={n.id}
            note={n}
            onPin={
              locked
                ? undefined
                : hasBackendNotes
                ? () => toggleBackendPin(n)
                : () => togglePin(ticket.id, n.id)
            }
            onRemove={
              locked
                ? undefined
                : hasBackendNotes
                ? () => removeBackendNote(n)
                : () => { removeNote(ticket.id, n.id); toast.success("Note removed"); }
            }
          />
        ))}
        {sorted.length === 0 && (
          <li className="card-elevated p-8 text-center text-sm text-muted-foreground">
            {commentsQuery.isLoading ? "Loading internal notes..." : "No internal notes yet."}
          </li>
        )}
      </ul>
    </div>
  );
}

function NoteItem({ note, onPin, onRemove }: { note: Note; onPin?: () => void; onRemove?: () => void }) {
  const c = avatarColor(note.author);
  return (
    <li
      className="rounded-[12px] border p-5"
      style={{
        backgroundColor: note.pinned ? "#FFFAEB" : "#FFFFFF",
        borderColor: note.pinned ? "#FEDF89" : "#E4E7EC",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-semibold" style={{ backgroundColor: c.bg, color: c.fg }}>
            {initials(note.author)}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-foreground">{note.author}</span>
              {note.pinned && (
                <span className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold tracking-wider" style={{ backgroundColor: "#FEF0C7", color: "#B54708" }}>
                  PINNED
                </span>
              )}
            </div>
            <div className="text-[11px] text-muted-foreground">{fmtRelative(note.createdAt)}</div>
          </div>
        </div>
        {(onPin || onRemove) && (
          <div className="flex items-center gap-1">
            {onPin && (
              <button
                onClick={onPin}
                title={note.pinned ? "Unpin" : "Pin"}
                aria-label={note.pinned ? "Unpin" : "Pin"}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-white hover:text-foreground"
              >
                {note.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
              </button>
            )}
            {onRemove && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-white hover:text-foreground" aria-label="More">
                    <X className="h-4 w-4 rotate-45" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={onRemove} className="text-destructive focus:text-destructive">
                    <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
      </div>
      <p className="mt-3 whitespace-pre-line text-sm text-foreground">{note.text}</p>
    </li>
  );
}
