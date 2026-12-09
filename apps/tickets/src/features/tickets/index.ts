export { useTickets } from "./hooks/useTickets";
export { useTicket } from "./hooks/useTicket";
export { useTicketMutations } from "./hooks/useTicketMutations";
export { useTicketList } from "./hooks/useTicketList";
export { useRecentTickets } from "./hooks/useRecentTickets";
export { useInFlightTickets } from "./hooks/useInFlightTickets";
export { useTicketDetail } from "./hooks/useTicketDetail";
export { useTicketHistory } from "./hooks/useTicketHistory";
export { useCreateTicket } from "./hooks/useCreateTicket";
export { useChangeTicketStatus } from "./hooks/useChangeTicketStatus";
export { useAssignTicket } from "./hooks/useAssignTicket";
export {
  useTicketComments,
  useCreateTicketComment,
  useUpdateTicketCommentPin,
  useDeleteTicketComment,
} from "./hooks/useTicketComments";
export {
  useTicketAttachments,
  useUploadTicketAttachment,
  useDeleteTicketAttachment,
} from "./hooks/useTicketAttachments";
export {
  useTicketFieldDefinitions,
  useBankOptions,
  useBankBranchOptions,
} from "./hooks/useTicketFormOptions";
export { useBankBranchLabels } from "./hooks/useBankBranchLabels";

export { StatusDropdown } from "./components/StatusDropdown";
export { LogTicketDialog } from "./components/LogTicketDialog";
export { TicketsTable } from "./components/TicketsTable";
export { TicketsKanban } from "./components/TicketsKanban";
export { KanbanColumn } from "./components/KanbanColumn";
export { TicketCard } from "./components/TicketCard";
export { ReassignModal } from "./components/ReassignModal";
export { ResolveDialog, formatResolutionNote } from "./components/ResolveDialog";
export type { ResolutionDetails } from "./components/ResolveDialog";

export { TicketStatusPill, TicketPriorityPill, ChipBadge } from "./components/pills";

export { DetailHeader } from "./components/detail/DetailHeader";
export { DetailsTab } from "./components/detail/DetailsTab";
export { ConversationTab } from "./components/detail/ConversationTab";
export { HistoryTab } from "./components/detail/HistoryTab";
export { AttachmentsTab } from "./components/detail/AttachmentsTab";
export { ActivityTimeline } from "./components/detail/ActivityTimeline";

export {
  STATUSES,
  getValidTransitions,
  isValidTransition,
  transitionLabel,
  STATUS_TONE,
} from "./status-machine";

export type {
  Ticket,
  TicketStatus,
  Priority,
  Channel,
  Note,
  Message,
  Attachment,
  ActivityEntry,
} from "./types";
