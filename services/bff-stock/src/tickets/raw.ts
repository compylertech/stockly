// The two things Ticketly does outside its server functions: attaching a file to a ticket, and downloading a performance report.
// Ported from Ticketly's own routes (api.ticket-attachments.upload, api.reporting.*) over this BFF's session.
import { BackendError, backendData, backendFormData, caller } from "./api/backend.server.ts";
import { readSession } from "./api/session.server.ts";
import type { TicketAttachmentDto } from "./api/ticket-attachments.functions.ts";

interface MediaUploadResponse {
  id: string;
  publicId: string | null;
  originalFileName: string | null;
  displayName: string | null;
  mediaType: string | null;
  status: string | null;
  url: string | null;
  secureUrl: string | null;
  thumbnailUrl: string | null;
  width: number | null;
  height: number | null;
  fileSize: number | null;
  message: string | null;
}

const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
};

/** Keeps the file with the media service, then records it against the ticket (and a comment, when it belongs to one). */
export async function attachFile(incoming: FormData): Promise<TicketAttachmentDto> {
  const uploadedById = (await readSession()).user?.id;
  if (!uploadedById) throw new BackendError("Cannot upload attachment without a logged-in user", { status: 401, code: "UNAUTHENTICATED" });
  const file = incoming.get("file");
  const ticketId = text(incoming, "ticketId");
  const commentId = text(incoming, "commentId");
  const displayName = text(incoming, "displayName");
  const description = text(incoming, "description");
  if (!(file instanceof File)) throw new BackendError("File is required", { status: 400, code: "VALIDATION_ERROR" });
  if (!ticketId) throw new BackendError("Ticket ID is required", { status: 400, code: "VALIDATION_ERROR" });

  const media = new FormData();
  media.append("file", file);
  media.append("displayName", displayName || file.name);
  media.append("referenceType", "TICKET");
  media.append("referenceId", ticketId);
  media.append("publicAccess", "false");
  if (description) media.append("description", description);
  const stored = await backendFormData<MediaUploadResponse>("/api/v1/media/upload", media, { method: "POST" });
  const storagePath = stored.secureUrl || stored.url;
  if (!storagePath) throw new BackendError("Media upload did not return a file URL", { status: 502, code: "MEDIA_UPLOAD_FAILED" });

  return backendData<TicketAttachmentDto>("/api/v1/ticket-attachments", {
    method: "POST",
    body: {
      ticketId,
      commentId: commentId || null,
      uploadedById,
      fileName: stored.publicId || stored.displayName || file.name,
      originalFileName: stored.originalFileName || file.name,
      contentType: file.type || "application/octet-stream",
      fileSize: stored.fileSize ?? file.size,
      storagePath,
      storageProvider: "CLOUDINARY",
      checksum: null,
      thumbnailPath: stored.thumbnailUrl || null,
      description: description || null,
    },
  });
}

/** The report's spreadsheet from the core API. Fetched plainly: the reply is a file, not the JSON envelope. */
export async function reportFile(kind: "team" | "member", range: { start: string; end: string; member: string }): Promise<{ bytes: Buffer; disposition: string | null }> {
  const context = caller.getStore();
  if (!context) throw new BackendError("Not authenticated", { status: 401, code: "UNAUTHENTICATED" });
  const path = kind === "team" ? "team/performance-report" : `members/${encodeURIComponent(range.member)}/performance-report`;
  const url = new URL(`/api/v1/workflows/ticketing/reporting/${path}`, context.backendUrl);
  url.searchParams.set("start", range.start);
  url.searchParams.set("end", range.end);
  let response: Response;
  try {
    response = await context.fetch(url, { headers: { authorization: `Bearer ${context.token}`, "x-tenant-id": context.tenantId }, signal: AbortSignal.timeout(60_000) });
  } catch {
    throw new BackendError("Cannot reach the backend", { status: 502, code: "BACKEND_UNREACHABLE" });
  }
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new BackendError(body.slice(0, 300) || response.statusText, { status: response.status });
  }
  return { bytes: Buffer.from(await response.arrayBuffer()), disposition: response.headers.get("content-disposition") };
}
