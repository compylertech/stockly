import { useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";

import {
  listBankBranches,
  listBanks,
  listTicketFieldValuesBatch,
} from "../../../lib/api/tickets.functions";

export interface TicketBankInfo {
  bankId: string | null;
  bankName: string | null;
  branchId: string | null;
  branchName: string | null;
}

/**
 * Resolves the "bank"/"bank_branch" ATM-support custom fields for a batch of
 * tickets into display names. The field values themselves only carry raw ids
 * (ENTITY_REF), so this also loads the banks list and, per distinct bank seen,
 * its branches — then joins everything together client-side.
 */
export function useBankBranchLabels(
  ticketIds: string[],
  enabled: boolean,
): { byTicketId: Map<string, TicketBankInfo>; isLoading: boolean } {
  const fieldValuesQuery = useQuery({
    queryKey: ["tickets", "field-values", "bank-batch", ticketIds],
    queryFn: () =>
      listTicketFieldValuesBatch({
        data: { ticketIds, definitionKeys: ["bank", "bank_branch"] },
      }),
    enabled: enabled && ticketIds.length > 0,
    staleTime: 60_000,
  });

  const banksQuery = useQuery({
    queryKey: ["billing", "banks", "all"],
    queryFn: () => listBanks({ data: {} }),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
  const bankNameById = useMemo(
    () => new Map((banksQuery.data ?? []).map((b) => [b.id, b.name])),
    [banksQuery.data],
  );

  const bankIdByTicketId = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of fieldValuesQuery.data ?? []) {
      if (v.definitionKey === "bank" && v.valueRefId) m.set(v.ticketId, v.valueRefId);
    }
    return m;
  }, [fieldValuesQuery.data]);

  const branchIdByTicketId = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of fieldValuesQuery.data ?? []) {
      if (v.definitionKey === "bank_branch" && v.valueRefId) m.set(v.ticketId, v.valueRefId);
    }
    return m;
  }, [fieldValuesQuery.data]);

  const distinctBankIds = useMemo(
    () => [...new Set(bankIdByTicketId.values())],
    [bankIdByTicketId],
  );

  // One branches call per distinct bank seen on this page (not per ticket).
  const branchQueries = useQueries({
    queries: distinctBankIds.map((bankId) => ({
      queryKey: ["billing", "bank-branches", bankId],
      queryFn: () => listBankBranches({ data: { bankId } }),
      enabled,
      staleTime: 5 * 60 * 1000,
    })),
  });

  const branchNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const q of branchQueries) {
      for (const b of q.data ?? []) m.set(b.id, b.name);
    }
    return m;
  }, [branchQueries]);

  const byTicketId = useMemo(() => {
    const m = new Map<string, TicketBankInfo>();
    for (const id of ticketIds) {
      const bankId = bankIdByTicketId.get(id) ?? null;
      const branchId = branchIdByTicketId.get(id) ?? null;
      m.set(id, {
        bankId,
        bankName: bankId ? (bankNameById.get(bankId) ?? null) : null,
        branchId,
        branchName: branchId ? (branchNameById.get(branchId) ?? null) : null,
      });
    }
    return m;
  }, [ticketIds, bankIdByTicketId, branchIdByTicketId, bankNameById, branchNameById]);

  return {
    byTicketId,
    isLoading:
      fieldValuesQuery.isLoading || banksQuery.isLoading || branchQueries.some((q) => q.isLoading),
  };
}
