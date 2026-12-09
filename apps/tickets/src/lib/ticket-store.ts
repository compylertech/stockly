import { create } from "zustand";
import {
  tickets as seedTickets,
  type Ticket,
  type TicketStatus,
  type Note,
  type Message,
  type Attachment,
  type ActivityEntry,
  isValidTransition,
  transitionLabel,
} from "./mock-data";

let nid = 9000;
const uid = (p: string) => `${p}-${++nid}`;

interface TicketState {
  tickets: Ticket[];
  getTicket: (id: string) => Ticket | undefined;

  setStatus: (id: string, next: TicketStatus, note?: string) => { ok: boolean; reason?: string };
  resolve: (id: string, note?: string) => void;
  reassign: (id: string, agentName: string) => void;

  addNote: (id: string, text: string, author?: string) => void;
  togglePin: (ticketId: string, noteId: string) => void;
  removeNote: (ticketId: string, noteId: string) => void;

  addMessage: (id: string, text: string, author?: string) => void;

  addAttachment: (id: string, file: File, dataUrl: string) => void;
  removeAttachment: (ticketId: string, attachmentId: string) => void;

  createTicket: (input: Partial<Ticket> & { subject: string }) => Ticket;
}

const ME = "Barbara Wellington";

function pushActivity(t: Ticket, kind: ActivityEntry["kind"], text: string): Ticket {
  const entry: ActivityEntry = { id: uid("act"), at: new Date().toISOString(), kind, text, state: "done" };
  // mark previous "current" as done, drop pending sentinels (we'll re-append at the end)
  const cleaned = t.activity.filter((a) => a.state !== "pending").map((a) => (a.state === "current" ? { ...a, state: "done" as const } : a));
  cleaned.push(entry);
  // Re-add a trailing pending marker for non-closed tickets
  if (t.status !== "Closed") {
    cleaned.push({ id: uid("act"), at: "", kind: "status", text: "Resolution & close-out", state: "pending" });
  }
  return { ...t, activity: cleaned };
}

export const useTickets = create<TicketState>((set, get) => ({
  tickets: seedTickets,
  getTicket: (id) => get().tickets.find((t) => t.id === id),

  setStatus: (id, next) => {
    const t = get().tickets.find((x) => x.id === id);
    if (!t) return { ok: false, reason: "Ticket not found" };
    if (t.status === next) return { ok: true };
    if (!isValidTransition(t.status, next)) {
      return { ok: false, reason: `Can't move ${t.id} from ${t.status} to ${next}.` };
    }
    const label = transitionLabel(t.status, next);
    set({
      tickets: get().tickets.map((x) =>
        x.id === id
          ? pushActivity({ ...x, status: next }, "status", `Status changed: ${x.status} → ${next}${label === "Reopen" ? " (Reopened)" : ""}`)
          : x,
      ),
    });
    return { ok: true };
  },

  resolve: (id, note) => {
    set({
      tickets: get().tickets.map((x) =>
        x.id === id
          ? pushActivity({ ...x, status: "Resolved" }, "resolved", `Marked as Resolved${note ? ` — ${note}` : ""}`)
          : x,
      ),
    });
  },

  reassign: (id, agentName) => {
    set({
      tickets: get().tickets.map((x) =>
        x.id === id ? pushActivity({ ...x, assignee: agentName }, "assigned", `Reassigned to ${agentName}`) : x,
      ),
    });
  },

  addNote: (id, text, author = ME) => {
    const note: Note = { id: uid("n"), author, createdAt: new Date().toISOString(), text, pinned: false };
    set({
      tickets: get().tickets.map((x) =>
        x.id === id ? pushActivity({ ...x, notes: [note, ...x.notes] }, "note", `Internal note added by ${author}`) : x,
      ),
    });
  },

  togglePin: (ticketId, noteId) => {
    set({
      tickets: get().tickets.map((x) =>
        x.id === ticketId
          ? { ...x, notes: x.notes.map((n) => (n.id === noteId ? { ...n, pinned: !n.pinned } : n)) }
          : x,
      ),
    });
  },

  removeNote: (ticketId, noteId) => {
    set({
      tickets: get().tickets.map((x) =>
        x.id === ticketId ? { ...x, notes: x.notes.filter((n) => n.id !== noteId) } : x,
      ),
    });
  },

  addMessage: (id, text, author = ME) => {
    const msg: Message = { id: uid("m"), author, createdAt: new Date().toISOString(), text, direction: "out" };
    set({
      tickets: get().tickets.map((x) =>
        x.id === id ? pushActivity({ ...x, messages: [...x.messages, msg] }, "message", `Reply sent to requester`) : x,
      ),
    });
  },

  addAttachment: (id, file, dataUrl) => {
    const att: Attachment = {
      id: uid("att"),
      name: file.name,
      size: file.size,
      mime: file.type || "application/octet-stream",
      addedAt: new Date().toISOString(),
      addedBy: ME,
      dataUrl,
      thumbnailUrl: dataUrl,
    };
    set({
      tickets: get().tickets.map((x) =>
        x.id === id ? pushActivity({ ...x, attachments: [att, ...x.attachments] }, "attachment", `${file.name} attached`) : x,
      ),
    });
  },

  removeAttachment: (ticketId, attachmentId) => {
    set({
      tickets: get().tickets.map((x) =>
        x.id === ticketId ? { ...x, attachments: x.attachments.filter((a) => a.id !== attachmentId) } : x,
      ),
    });
  },

  createTicket: (input) => {
    const id = input.id ?? `TK-${2500 + get().tickets.length}`;
    const now = new Date().toISOString();
    const t: Ticket = {
      id,
      subject: input.subject,
      description: input.description ?? "",
      category: input.category ?? "General",
      team: input.team ?? "Customer Success",
      channel: input.channel ?? "Web",
      referenceId: input.referenceId ?? id,
      priority: input.priority ?? "Medium",
      status: input.status ?? "Open",
      openedAt: input.openedAt ?? now,
      slaDue: input.slaDue ?? now,
      assignee: input.assignee ?? "Kofi Suleiman",
      requester: input.requester ?? { name: "Unknown", email: "", phone: "" },
      notes: [],
      messages: [],
      attachments: [],
      activity: [{ id: uid("act"), at: now, kind: "created", text: "Ticket created", state: "done" }],
    };
    set({ tickets: [t, ...get().tickets] });
    return t;
  },
}));
