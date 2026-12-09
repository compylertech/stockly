import { ticketsStore } from "../api";

export function useTicketMutations() {
  const setStatus = ticketsStore((s) => s.setStatus);
  const resolve = ticketsStore((s) => s.resolve);
  const reassign = ticketsStore((s) => s.reassign);
  const addNote = ticketsStore((s) => s.addNote);
  const togglePin = ticketsStore((s) => s.togglePin);
  const removeNote = ticketsStore((s) => s.removeNote);
  const addMessage = ticketsStore((s) => s.addMessage);
  const addAttachment = ticketsStore((s) => s.addAttachment);
  const removeAttachment = ticketsStore((s) => s.removeAttachment);
  const createTicket = ticketsStore((s) => s.createTicket);
  return {
    setStatus, resolve, reassign,
    addNote, togglePin, removeNote,
    addMessage, addAttachment, removeAttachment,
    createTicket,
  };
}
