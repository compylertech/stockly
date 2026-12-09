import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  deleteTicketAttachment,
  listTicketAttachments,
  type TicketAttachmentDto,
} from "../../../lib/api/ticket-attachments.functions";

interface UploadResponse {
  success: boolean;
  data?: TicketAttachmentDto;
  error?: {
    message?: string;
    code?: string;
  };
}

export function useTicketAttachments(ticketId: string, enabled = true) {
  return useQuery({
    queryKey: ["tickets", "attachments", ticketId],
    queryFn: () => listTicketAttachments({ data: { ticketId } }),
    enabled: enabled && Boolean(ticketId),
    retry: false,
    staleTime: 30_000,
  });
}

export function useUploadTicketAttachment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      ticketId,
      file,
      description,
      displayName,
      onProgress,
    }: {
      ticketId: string;
      file: File;
      description?: string;
      displayName?: string;
      onProgress?: (progress: number) => void;
    }) => {
      const form = new FormData();
      form.append("ticketId", ticketId);
      form.append("file", file);
      form.append("displayName", displayName || file.name);
      if (description) form.append("description", description);

      return new Promise<TicketAttachmentDto>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/bff/tickets/upload");

        xhr.upload.onprogress = (event) => {
          if (!event.lengthComputable) {
            onProgress?.(35);
            return;
          }
          onProgress?.(Math.min(90, Math.round((event.loaded / event.total) * 90)));
        };

        xhr.onload = () => {
          let payload: UploadResponse | null = null;
          try {
            payload = JSON.parse(xhr.responseText || "null") as UploadResponse | null;
          } catch {
            payload = null;
          }
          if (xhr.status < 200 || xhr.status >= 300 || !payload?.success || !payload.data) {
            reject(new Error(payload?.error?.message || (payload as { message?: string } | null)?.message || xhr.statusText || "File upload failed."));
            return;
          }
          onProgress?.(100);
          resolve(payload.data);
        };

        xhr.onerror = () => {
          reject(new Error("File upload failed."));
        };

        xhr.send(form);
      });
    },
    onSuccess: (attachment, vars) => {
      qc.invalidateQueries({ queryKey: ["tickets", "attachments", vars.ticketId] });
      qc.invalidateQueries({ queryKey: ["tickets", "detail", vars.ticketId] });
      qc.invalidateQueries({ queryKey: ["tickets", "list"] });
      if (attachment.ticketId && attachment.ticketId !== vars.ticketId) {
        qc.invalidateQueries({ queryKey: ["tickets", "attachments", attachment.ticketId] });
        qc.invalidateQueries({ queryKey: ["tickets", "detail", attachment.ticketId] });
      }
    },
  });
}

export function useDeleteTicketAttachment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { ticketId: string; attachmentId: string }) =>
      deleteTicketAttachment({ data: { attachmentId: data.attachmentId } }),
    onSuccess: (_void, vars) => {
      qc.invalidateQueries({ queryKey: ["tickets", "attachments", vars.ticketId] });
      qc.invalidateQueries({ queryKey: ["tickets", "detail", vars.ticketId] });
      qc.invalidateQueries({ queryKey: ["tickets", "list"] });
    },
  });
}
