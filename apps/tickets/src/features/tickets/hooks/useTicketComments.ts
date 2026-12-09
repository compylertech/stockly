import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createTicketComment,
  deleteTicketComment,
  listTicketComments,
  updateTicketCommentPin,
  type TicketCommentsData,
} from "../../../lib/api/ticket-comments.functions";

export function useTicketComments(
  ticketId: string,
  visibility: "public" | "internal",
  enabled = true,
) {
  return useQuery<TicketCommentsData>({
    queryKey: ["tickets", "comments", ticketId, visibility],
    queryFn: () =>
      listTicketComments({
        data: {
          ticketId,
          internalNote: visibility === "internal",
        },
      }),
    enabled: enabled && Boolean(ticketId),
    retry: false,
    staleTime: 30_000,
  });
}

export function useCreateTicketComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { ticketId: string; content: string; internalNote: boolean }) =>
      createTicketComment({ data }),
    onSuccess: (_comment, vars) => {
      qc.invalidateQueries({
        queryKey: ["tickets", "comments", vars.ticketId, vars.internalNote ? "internal" : "public"],
      });
      qc.invalidateQueries({ queryKey: ["tickets", "detail", vars.ticketId] });
    },
  });
}

export function useUpdateTicketCommentPin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { ticketId: string; commentId: string; isPinned: boolean }) =>
      updateTicketCommentPin({
        data: {
          commentId: data.commentId,
          isPinned: data.isPinned,
        },
      }),
    onSuccess: (_comment, vars) => {
      qc.invalidateQueries({ queryKey: ["tickets", "comments", vars.ticketId, "internal"] });
      qc.invalidateQueries({ queryKey: ["tickets", "detail", vars.ticketId] });
    },
  });
}

export function useDeleteTicketComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { ticketId: string; commentId: string }) =>
      deleteTicketComment({
        data: {
          commentId: data.commentId,
        },
      }),
    onSuccess: (_void, vars) => {
      qc.invalidateQueries({ queryKey: ["tickets", "comments", vars.ticketId, "internal"] });
      qc.invalidateQueries({ queryKey: ["tickets", "detail", vars.ticketId] });
    },
  });
}
