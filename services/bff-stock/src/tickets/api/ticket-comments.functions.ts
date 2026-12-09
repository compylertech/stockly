// Ported unchanged from Ticketly (ADTECH v2) src/lib/api; only the import paths differ. Runs in the BFF against the signed-in session.
import { createServerFn } from "../start.ts";
import { z } from "zod";

import { BackendError, backendData } from "./backend.server.ts";
import { readSession } from "./session.server.ts";

export interface TicketCommentDto {
  id: string;
  ticketId: string;
  ticketNumber: string | null;
  authorId: string;
  authorName: string | null;
  authorEmail: string | null;
  content: string;
  internalNote: boolean;
  isPinned?: boolean | null;
  attachmentIds: string[];
  createdAt: string | null;
  updatedAt: string | null;
}

export interface TicketCommentsData {
  comments: TicketCommentDto[];
  currentUserId: string | null;
}

export const listTicketComments = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      ticketId: z.string().min(1),
      internalNote: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }): Promise<TicketCommentsData> => {
    const session = await readSession();
    const visibility = data.internalNote ? "internal" : "public";
    const comments = await backendData<TicketCommentDto[]>(
      `/api/v1/ticket-comments/by-ticket/${encodeURIComponent(data.ticketId)}/${visibility}`,
    );
    return {
      comments: comments ?? [],
      currentUserId: session.user?.id ?? null,
    };
  });

export const createTicketComment = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      ticketId: z.string().min(1),
      content: z.string().min(1).max(10000),
      internalNote: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }): Promise<TicketCommentDto> => {
    const session = await readSession();
    const authorId = session.user?.id;
    if (!authorId) {
      throw new BackendError("Cannot create comment without a logged-in author", {
        status: 401,
        code: "UNAUTHENTICATED",
      });
    }

    return backendData<TicketCommentDto>("/api/v1/ticket-comments", {
      method: "POST",
      body: {
        ticketId: data.ticketId,
        authorId,
        content: data.content,
        internalNote: data.internalNote,
      },
    });
  });

export const updateTicketCommentPin = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      commentId: z.string().min(1),
      isPinned: z.boolean(),
    }),
  )
  .handler(async ({ data }): Promise<TicketCommentDto> => {
    return backendData<TicketCommentDto>(
      `/api/v1/ticket-comments/${encodeURIComponent(data.commentId)}`,
      {
        method: "PUT",
        body: {
          isPinned: data.isPinned,
        },
      },
    );
  });

export const deleteTicketComment = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      commentId: z.string().min(1),
    }),
  )
  .handler(async ({ data }): Promise<void> => {
    await backendData<void>(
      `/api/v1/ticket-comments/${encodeURIComponent(data.commentId)}`,
      { method: "DELETE" },
    );
  });
