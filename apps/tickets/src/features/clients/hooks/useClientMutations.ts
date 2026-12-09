import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createOrganization,
  updateOrganization,
  createMember,
  updateMember,
  createOrganizationGroup,
} from "../../../lib/api/clients.functions";
import type { OrgStatus, MemberStatus } from "../../../lib/api/clients.functions";

export interface CreateClientVars {
  name: string;
  code?: string;
  legalName?: string;
  registrationNumber?: string;
  taxId?: string;
  email?: string;
  phone?: string;
  website?: string;
  addressId?: string;
  // The bank/parent this client is a branch of. Omit for an ungrouped client.
  organizationGroupId?: string;
  status: OrgStatus;
  // Optional PARTNER link to an existing client, created in the same request.
  relatedOrganizationId?: string;
  notes?: string;
}

export function useCreateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: CreateClientVars) => createOrganization({ data: vars }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["clients"] }),
  });
}

export interface UpdateClientVars extends CreateClientVars {
  id: string;
}

export function useUpdateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: UpdateClientVars) => updateOrganization({ data: vars }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["clients"] }),
  });
}

export interface CreateOrganizationGroupVars {
  name: string;
  description?: string;
}

export function useCreateOrganizationGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: CreateOrganizationGroupVars) => createOrganizationGroup({ data: vars }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["clients", "groups"] }),
  });
}

export interface CreateMemberVars {
  organizationId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  status: MemberStatus;
  selfService: boolean;
}

export function useCreateMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: CreateMemberVars) => createMember({ data: vars }),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["clients", "members"] });
      qc.invalidateQueries({ queryKey: ["clients", "detail", vars.organizationId] });
      qc.invalidateQueries({ queryKey: ["clients", "list"] });
    },
  });
}

export interface UpdateMemberVars {
  id: string;
  organizationId: string; // for cache invalidation only
  contactId?: string | null;
  status: MemberStatus;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
}

export function useUpdateMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: UpdateMemberVars) =>
      updateMember({
        data: {
          id: vars.id,
          contactId: vars.contactId ?? undefined,
          status: vars.status,
          firstName: vars.firstName,
          lastName: vars.lastName,
          email: vars.email,
          phone: vars.phone,
        },
      }),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["clients", "members"] });
      qc.invalidateQueries({ queryKey: ["clients", "detail", vars.organizationId] });
    },
  });
}
