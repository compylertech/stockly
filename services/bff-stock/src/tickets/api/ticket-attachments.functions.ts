// Ported unchanged from Ticketly (ADTECH v2) src/lib/api; only the import paths differ. Runs in the BFF against the signed-in session.
import { createServerFn } from "../start.ts";
import { z } from "zod";

import { backendData } from "./backend.server.ts";

export interface TicketAttachmentDto {
  id: string;
  ticketId: string;
  ticketNumber: string | null;
  commentId: string | null;
  uploadedById: string | null;
  uploadedByName: string | null;
  uploadedByEmail: string | null;
  fileName: string;
  originalFileName: string;
  contentType: string;
  fileSize: number;
  storagePath: string;
  storageProvider: string | null;
  checksum: string | null;
  thumbnailPath: string | null;
  description: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export const listTicketAttachments = createServerFn({ method: "GET" })
  .inputValidator(z.object({ ticketId: z.string().min(1) }))
  .handler(async ({ data }): Promise<TicketAttachmentDto[]> => {
    const attachments = await backendData<TicketAttachmentDto[]>(
      `/api/v1/ticket-attachments/by-ticket/${encodeURIComponent(data.ticketId)}/ticket-level`,
    );
    return attachments ?? [];
  });

export const deleteTicketAttachment = createServerFn({ method: "POST" })
  .inputValidator(z.object({ attachmentId: z.string().min(1) }))
  .handler(async ({ data }): Promise<void> => {
    await backendData<void>(
      `/api/v1/ticket-attachments/${encodeURIComponent(data.attachmentId)}`,
      { method: "DELETE" },
    );
  });
