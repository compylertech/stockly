import { useQuery } from "@tanstack/react-query";

import {
  listBankBranches,
  listBanks,
  listTicketFieldDefinitions,
} from "../../../lib/api/tickets.functions";
import {
  listClientMembers,
  listOrganizations,
  type Member,
  type Organization,
} from "../../../lib/api/clients.functions";
import { listContacts, type Contact } from "../../../lib/api/contacts.functions";

export function useTicketFieldDefinitions(
  params: { categoryId: string; ticketType: string },
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["tickets", "field-definitions", params],
    queryFn: () => listTicketFieldDefinitions({ data: params }),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useBankOptions(params: { q?: string }, enabled: boolean) {
  return useQuery({
    queryKey: ["billing", "banks", params],
    queryFn: () => listBanks({ data: params }),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useBankBranchOptions(bankId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["billing", "bank-branches", bankId],
    queryFn: () => listBankBranches({ data: { bankId } }),
    enabled: enabled && Boolean(bankId),
    staleTime: 5 * 60 * 1000,
  });
}

/** Client members (CRM clients) for the ticket Client picker. */
export function useClientOptions(enabled: boolean): { items: Member[]; isLoading: boolean } {
  const q = useQuery({
    queryKey: ["crm", "clients", "options"],
    queryFn: () => listClientMembers(),
    enabled,
    staleTime: 60_000,
  });
  return { items: q.data ?? [], isLoading: q.isLoading };
}

/** CRM organizations for the ticket's owning-organization picker. */
export function useOrganizationOptions(enabled: boolean): {
  items: Organization[];
  isLoading: boolean;
} {
  const q = useQuery({
    queryKey: ["crm", "organizations", "options"],
    queryFn: () => listOrganizations({ data: { page: 0, size: 100 } }),
    enabled,
    staleTime: 60_000,
  });
  return { items: q.data?.content ?? [], isLoading: q.isLoading };
}

/** Contacts for the ticket Contact picker. */
export function useContactOptions(enabled: boolean): { items: Contact[]; isLoading: boolean } {
  const q = useQuery({
    queryKey: ["contacts", "options"],
    queryFn: () => listContacts(),
    enabled,
    staleTime: 60_000,
  });
  return { items: q.data ?? [], isLoading: q.isLoading };
}
