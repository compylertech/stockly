// Ported unchanged from Ticketly (ADTECH v2) src/lib/api; only the import paths differ. Runs in the BFF against the signed-in session.
import { createServerFn } from "../start.ts";

import { backendData } from "./backend.server.ts";

// BFF for contacts (`/api/v1/contacts`) — used by the ticket form's Contact picker.

export interface Contact {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
}

interface ContactDto {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
}

interface SpringPage<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

function normalizeContact(c: ContactDto): Contact {
  return {
    id: c.id,
    firstName: c.firstName ?? null,
    lastName: c.lastName ?? null,
    email: c.email ?? null,
    phone: c.phoneNumber ?? null,
  };
}

/** Contacts for the ticket Contact picker. Backend: POST /api/v1/contacts/search. */
export const listContacts = createServerFn({ method: "GET" }).handler(
  async (): Promise<Contact[]> => {
    const page = await backendData<SpringPage<ContactDto>>("/api/v1/contacts/search", {
      method: "POST",
      query: { page: 0, size: 50, sort: "createdAt,desc" },
      body: {},
    });
    return (page.content ?? []).map(normalizeContact);
  },
);
