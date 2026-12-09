import { humanizeEnum, humanizeEnums } from "../../lib/format";
import type { TicketDto, TicketHistoryDto } from "../../lib/api/tickets.functions";
import type { TicketCommentDto } from "../../lib/api/ticket-comments.functions";
import type { TicketAttachmentDto } from "../../lib/api/ticket-attachments.functions";
import type {
  ActivityEntry,
  ActivityKind,
  Attachment,
  Channel,
  Message,
  Note,
  Priority,
  Ticket,
  TicketStatus,
} from "./types";

export function backendTicketStatus(status?: string | null): TicketStatus {
  switch ((status ?? "").toUpperCase()) {
    case "IN_PROGRESS":
    case "WORK_IN_PROGRESS":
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
    case "NEW":
    case "OPEN":
    default:
      return "Open";
  }
}

export function backendPriority(priority?: string | null): Priority {
  switch ((priority ?? "").toUpperCase()) {
    case "HIGH":
    case "URGENT":
      return "High";
    case "LOW":
      return "Low";
    case "MEDIUM":
    default:
      return "Medium";
  }
}

export function backendChannel(channel?: string | null): Channel {
  switch ((channel ?? "").toUpperCase()) {
    case "EMAIL":
      return "Email";
    case "PHONE":
      return "Phone";
    case "CHAT":
      return "Chat";
    case "WEB":
    case "API":
    default:
      return "Web";
  }
}

function activityFromTicket(dto: TicketDto): ActivityEntry[] {
  const entries: ActivityEntry[] = [];
  if (dto.createdAt) {
    entries.push({
      id: `${dto.id}-created`,
      at: dto.createdAt,
      kind: "created",
      text: "Ticket created",
      state: "done",
    });
  }
  if (dto.updatedAt && dto.updatedAt !== dto.createdAt) {
    entries.push({
      id: `${dto.id}-updated`,
      at: dto.updatedAt,
      kind: "status",
      text: `Status: ${backendTicketStatus(dto.status)}`,
      state: "current",
    });
  }
  return entries;
}

/** ENTITY_REF custom fields come back as {type, id} — just pull the id out. */
function entityRefId(value: unknown): string | null {
  if (value && typeof value === "object" && "id" in value) {
    const id = (value as { id?: unknown }).id;
    return typeof id === "string" ? id : null;
  }
  return null;
}

export function backendTicketToTicket(dto: TicketDto): Ticket {
  const ticketNumber = dto.ticketNumber ?? dto.id;
  return {
    id: dto.id,
    ticketNumber,
    subject: dto.title ?? "—",
    description: dto.description ?? "",
    category: dto.categoryName ?? humanizeEnum(dto.type ?? "—"),
    team: humanizeEnum(dto.type ?? "—"),
    channel: backendChannel(dto.channel),
    referenceId: dto.referenceLabel ?? dto.referenceId ?? ticketNumber,
    priority: backendPriority(dto.priority),
    status: backendTicketStatus(dto.status),
    openedAt: dto.createdAt ?? "",
    resolvedAt: dto.resolvedAt,
    closedAt: dto.closedAt,
    slaDue: dto.dueDate ?? "",
    assignee: dto.assigneeName ?? dto.assigneeEmail ?? "—",
    bankId: entityRefId(dto.customFields?.bank),
    bankBranchId: entityRefId(dto.customFields?.bank_branch),
    requester: {
      name: dto.requesterName ?? dto.requesterEmail ?? "—",
      email: dto.requesterEmail ?? "",
      phone: "",
      company: dto.clientOrganizationName ?? undefined,
    },
    notes: [],
    messages: [],
    attachments: [],
    activity: activityFromTicket(dto),
  };
}

function commentAuthor(comment: TicketCommentDto) {
  return comment.authorName ?? comment.authorEmail ?? "—";
}

export function backendCommentToMessage(
  comment: TicketCommentDto,
  currentUserId: string | null,
): Message {
  return {
    id: comment.id,
    author: commentAuthor(comment),
    createdAt: comment.createdAt ?? "",
    text: comment.content,
    direction: currentUserId && comment.authorId === currentUserId ? "out" : "in",
  };
}

export function backendCommentToNote(comment: TicketCommentDto): Note {
  return {
    id: comment.id,
    author: commentAuthor(comment),
    createdAt: comment.createdAt ?? "",
    text: comment.content,
    pinned: Boolean(comment.isPinned),
  };
}

export function backendAttachmentToAttachment(attachment: TicketAttachmentDto): Attachment {
  return {
    id: attachment.id,
    name: attachment.originalFileName || attachment.fileName,
    size: attachment.fileSize ?? 0,
    mime: attachment.contentType || "application/octet-stream",
    addedAt: attachment.createdAt ?? "",
    addedBy: attachment.uploadedByName ?? attachment.uploadedByEmail ?? "—",
    dataUrl: attachment.storagePath,
    thumbnailUrl: attachment.thumbnailPath || attachment.storagePath,
  };
}

function prettyField(field: string): string {
  const base = field
    .replace(/Id$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2");
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function historyKind(h: TicketHistoryDto): ActivityKind {
  const field = (h.fieldName ?? "").toLowerCase();
  const msg = (h.message ?? "").toLowerCase();
  if (msg.includes("created") || field === "created") return "created";
  if (field.includes("status")) {
    const next = (h.newValue ?? "").toUpperCase();
    if (next === "RESOLVED") return "resolved";
    if (next === "REOPENED") return "reopened";
    return "status";
  }
  if (field.includes("assignee") || field.includes("assigned")) return "assigned";
  if (field.includes("comment") || field.includes("note")) return "note";
  if (field.includes("attachment")) return "attachment";
  return "status";
}

function historyText(h: TicketHistoryDto): string {
  if (h.message) return humanizeEnums(h.message);
  const field = h.fieldName ? prettyField(h.fieldName) : "Ticket";
  const oldV = h.oldValue ? humanizeEnum(h.oldValue) : null;
  const newV = h.newValue ? humanizeEnum(h.newValue) : null;
  if (oldV && newV) return `${field}: ${oldV} → ${newV}`;
  if (newV) return `${field}: ${newV}`;
  return `${field} updated`;
}

export function backendHistoryToActivity(h: TicketHistoryDto): ActivityEntry {
  return {
    id: h.id,
    at: h.changedAt ?? h.createdAt ?? "",
    kind: historyKind(h),
    text: historyText(h),
    state: "done",
  };
}
