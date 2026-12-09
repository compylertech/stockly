// Ported unchanged from Ticketly (ADTECH v2) src/lib/api; only the import paths differ. Runs in the BFF against the signed-in session.
import { createServerFn } from "../start.ts";
import { z } from "zod";

import { backendData, BackendError } from "./backend.server.ts";
import { readSession } from "./session.server.ts";

// BFF for the "Clients" UI concept. Backend mapping:
//   - Organization (`/api/v1/crm/organizations`) ←→ UI "Client"
//   - Client       (`/api/v1/crm/clients`)       ←→ UI "Member"
// A Member is either a self-service User (register workflow) or a Contact.

export type OrgStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

export interface Organization {
  id: string;
  code: string | null;
  name: string;
  legalName: string | null;
  registrationNumber: string | null;
  taxId: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  status: OrgStatus;
  memberCount: number;
  addressId: string | null;
  address: string | null;
  organizationGroupId: string | null;
  organizationGroupName: string | null;
}

/** A bank/parent grouping several branch organizations. Backend: /api/v1/crm/organization-groups. */
export interface OrganizationGroup {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  branchCount: number;
}

interface OrganizationGroupDto {
  id: string;
  name: string;
  description?: string | null;
  active: boolean;
  branchCount?: number | null;
}

function normalizeOrgGroup(g: OrganizationGroupDto): OrganizationGroup {
  return {
    id: g.id,
    name: g.name,
    description: g.description ?? null,
    active: g.active,
    branchCount: g.branchCount ?? 0,
  };
}

export interface OrganizationsPage {
  content: Organization[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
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

interface OrganizationDto {
  id: string;
  code?: string | null;
  name: string;
  legalName?: string | null;
  registrationNumber?: string | null;
  taxId?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  addressId?: string | null;
  status?: OrgStatus;
  memberCount?: number | null;
  organizationGroupId?: string | null;
  organizationGroupName?: string | null;
}

function normalizeOrg(o: OrganizationDto): Organization {
  return {
    id: o.id,
    code: o.code ?? null,
    name: o.name,
    legalName: o.legalName ?? null,
    registrationNumber: o.registrationNumber ?? null,
    taxId: o.taxId ?? null,
    email: o.email ?? null,
    phone: o.phone ?? null,
    website: o.website ?? null,
    status: o.status ?? "ACTIVE",
    memberCount: o.memberCount ?? 0,
    addressId: o.addressId ?? null,
    address: null,
    organizationGroupId: o.organizationGroupId ?? null,
    organizationGroupName: o.organizationGroupName ?? null,
  };
}

function toPage<T, U>(
  page: SpringPage<T>,
  fallbackPage: number,
  fallbackSize: number,
  map: (t: T) => U,
) {
  return {
    content: (page.content ?? []).map(map),
    page: page.number ?? fallbackPage,
    size: page.size ?? fallbackSize,
    totalElements: page.totalElements ?? 0,
    totalPages: page.totalPages ?? 0,
    first: page.first ?? true,
    last: page.last ?? true,
  };
}

/** List organizations (UI "Clients"). Backend: POST /api/v1/crm/organizations/search (paged). */
export const listOrganizations = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      search: z.string().optional(),
      page: z.number().int().min(0).default(0),
      size: z.number().int().min(1).max(100).default(10),
      sort: z.string().default("name,asc"),
      // Scope to one bank's branches, or to the flat/ungrouped clients list.
      organizationGroupId: z.string().optional(),
      ungrouped: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }): Promise<OrganizationsPage> => {
    const page = await backendData<SpringPage<OrganizationDto>>(
      "/api/v1/crm/organizations/search",
      {
        method: "POST",
        query: { page: data.page, size: data.size, sort: data.sort },
        body: {
          query: data.search?.trim() || undefined,
          organizationGroupId: data.organizationGroupId,
          ungrouped: data.ungrouped,
        },
      },
    );
    return toPage(page, data.page, data.size, normalizeOrg);
  });

/** Fetch one organization. Backend: GET /api/v1/crm/organizations/{id}. */
export const getOrganization = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<Organization> => {
    const o = await backendData<OrganizationDto>(`/api/v1/crm/organizations/${data.id}`);
    return normalizeOrg(o);
  });

/** Create an organization. Backend: POST /api/v1/crm/organizations. */
export const createOrganization = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      code: z.string().max(50).optional(),
      name: z.string().min(1).max(200),
      legalName: z.string().max(200).optional(),
      registrationNumber: z.string().max(100).optional(),
      taxId: z.string().max(100).optional(),
      email: z.string().email().max(200).optional().or(z.literal("")),
      phone: z.string().max(50).optional(),
      website: z.string().max(200).optional(),
      addressId: z.string().optional(),
      // The bank/parent this new organization is a branch of. Omit for an ungrouped client.
      organizationGroupId: z.string().optional(),
      status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).default("ACTIVE"),
      metadata: z.record(z.string(), z.unknown()).optional(),
      // Optionally link the new org to an existing one as a PARTNER in the same call.
      relatedOrganizationId: z.string().optional(),
      relationshipType: z.string().default("PARTNER"),
      notes: z.string().max(500).optional(),
    }),
  )
  .handler(async ({ data }): Promise<{ id: string }> => {
    const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
    const relatedOrganizationId = clean(data.relatedOrganizationId);
    const created = await backendData<OrganizationDto>("/api/v1/crm/organizations", {
      method: "POST",
      body: {
        code: clean(data.code),
        name: data.name.trim(),
        legalName: clean(data.legalName),
        registrationNumber: clean(data.registrationNumber),
        taxId: clean(data.taxId),
        email: clean(data.email),
        phone: clean(data.phone),
        website: clean(data.website),
        addressId: clean(data.addressId),
        organizationGroupId: clean(data.organizationGroupId),
        status: data.status,
        metadata: data.metadata,
        // Relationship is created backend-side only when a related org is chosen.
        relatedOrganizationId,
        relationshipType: relatedOrganizationId ? data.relationshipType : undefined,
        notes: relatedOrganizationId ? clean(data.notes) : undefined,
      },
    });
    return { id: created.id };
  });

/** Update an organization. Backend: PUT /api/v1/crm/organizations/{id} (partial — null fields ignored). */
export const updateOrganization = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1),
      code: z.string().max(50).optional(),
      name: z.string().min(1).max(200),
      legalName: z.string().max(200).optional(),
      registrationNumber: z.string().max(100).optional(),
      taxId: z.string().max(100).optional(),
      email: z.string().email().max(200).optional().or(z.literal("")),
      phone: z.string().max(50).optional(),
      website: z.string().max(200).optional(),
      addressId: z.string().optional(),
      // The bank/parent this organization is a branch of. Omitted = leave unchanged.
      organizationGroupId: z.string().optional(),
      status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).default("ACTIVE"),
      metadata: z.record(z.string(), z.unknown()).optional(),
    }),
  )
  .handler(async ({ data }): Promise<{ id: string }> => {
    const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
    const updated = await backendData<OrganizationDto>(`/api/v1/crm/organizations/${data.id}`, {
      method: "PUT",
      body: {
        code: clean(data.code),
        name: data.name.trim(),
        legalName: clean(data.legalName),
        registrationNumber: clean(data.registrationNumber),
        taxId: clean(data.taxId),
        email: clean(data.email),
        phone: clean(data.phone),
        website: clean(data.website),
        addressId: clean(data.addressId),
        organizationGroupId: clean(data.organizationGroupId),
        status: data.status,
        metadata: data.metadata,
      },
    });
    return { id: updated.id };
  });

export type MemberStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";
export type MemberKind = "USER" | "CONTACT";

export interface Member {
  id: string;
  organizationId: string;
  kind: MemberKind;
  userId: string | null;
  contactId: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  status: MemberStatus;
}

export interface MembersPage {
  content: Member[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

// ClientDto flattens the user/contact identity (firstName/lastName/email/phone/displayName).
interface ClientDto {
  id: string;
  organizationId: string;
  userId?: string | null;
  contactId?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  status?: MemberStatus;
}

function normalizeMember(m: ClientDto): Member {
  const userId = m.userId ?? null;
  const contactId = m.contactId ?? null;
  return {
    id: m.id,
    organizationId: m.organizationId,
    kind: userId ? "USER" : "CONTACT",
    userId,
    contactId,
    firstName: m.firstName ?? null,
    lastName: m.lastName ?? null,
    email: m.email ?? null,
    phone: m.phone ?? null,
    status: m.status ?? "ACTIVE",
  };
}

/** List an organization's members. Backend: POST /api/v1/crm/clients/search (paged, filtered by org). */
export const listOrganizationMembers = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      organizationId: z.string().min(1),
      page: z.number().int().min(0).default(0),
      size: z.number().int().min(1).max(100).default(10),
    }),
  )
  .handler(async ({ data }): Promise<MembersPage> => {
    const page = await backendData<SpringPage<ClientDto>>("/api/v1/crm/clients/search", {
      method: "POST",
      query: { page: data.page, size: data.size, sort: "createdAt,desc" },
      body: { organizationId: data.organizationId },
    });
    return toPage(page, data.page, data.size, normalizeMember);
  });

/** All client members (across organizations), for pickers. Backend: POST /api/v1/crm/clients/search. */
export const listClientMembers = createServerFn({ method: "GET" }).handler(
  async (): Promise<Member[]> => {
    const page = await backendData<SpringPage<ClientDto>>("/api/v1/crm/clients/search", {
      method: "POST",
      query: { page: 0, size: 50, sort: "createdAt,desc" },
      body: {},
    });
    return (page.content ?? []).map(normalizeMember);
  },
);

async function findIdByEmail(path: string, email: string): Promise<string | null> {
  try {
    const dto = await backendData<{ id: string }>(path, { query: { email } });
    return dto?.id ?? null;
  } catch (err) {
    if (err instanceof BackendError && err.status === 404) return null;
    throw err;
  }
}

/** Resolve the tenant's "AUTH_REGULAR_USER" role id (for self-service member registration). */
async function regularUserRoleId(): Promise<string | null> {
  const roles = await backendData<Array<{ id: string; name: string }>>("/api/v1/roles/active", {
    method: "GET",
  });
  return roles?.find((r) => r.name === "AUTH_REGULAR_USER")?.id ?? null;
}

/**
 * Create a Member for an Organization.
 *  - selfService=true  → reuse/register a User (workflow), then POST /crm/clients with userId
 *  - selfService=false → reuse/create a Contact, then POST /crm/clients with contactId
 * Existing user/contact with the same email is reused (dedupe via /by-email).
 */
export const createMember = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      organizationId: z.string().min(1),
      firstName: z.string().min(1).max(100),
      lastName: z.string().min(1).max(100),
      email: z.string().email().max(200),
      phone: z.string().max(50).optional(),
      status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).default("ACTIVE"),
      selfService: z.boolean().default(false),
      metadata: z.record(z.string(), z.unknown()).optional(),
    }),
  )
  .handler(async ({ data }): Promise<{ id: string }> => {
    const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
    const email = data.email.trim();
    const identity = {
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      email,
      phoneNumber: clean(data.phone),
    };

    let userId: string | undefined;
    let contactId: string | undefined;

    if (data.selfService) {
      userId = (await findIdByEmail("/api/v1/users/by-email", email)) ?? undefined;
      if (!userId) {
        const roleId = await regularUserRoleId();
        const user = await backendData<{ id: string }>("/api/v1/workflows/users/register", {
          method: "POST",
          body: {
            ...identity,
            defaultRole: "AUTH_REGULAR_USER",
            roleIds: roleId ? [roleId] : [],
            groupIds: [],
          },
        });
        userId = user.id;
      }
    } else {
      contactId = (await findIdByEmail("/api/v1/contacts/by-email", email)) ?? undefined;
      if (!contactId) {
        // A Contact must be owned by a user — attribute it to the acting (session) user.
        const session = await readSession();
        const contact = await backendData<{ id: string }>("/api/v1/contacts", {
          method: "POST",
          body: { ...identity, userId: session.user?.id },
        });
        contactId = contact.id;
      }
    }

    const client = await backendData<{ id: string }>("/api/v1/crm/clients", {
      method: "POST",
      body: {
        organizationId: data.organizationId,
        userId,
        contactId,
        status: data.status,
        metadata: data.metadata,
      },
    });
    return { id: client.id };
  });

/**
 * Update a member. The membership record itself only carries `status`
 * (Backend: PUT /api/v1/crm/clients/{id}); the person's identity lives on the
 * linked Contact, so for CONTACT members we also patch the contact
 * (PUT /api/v1/contacts/{id}). Both updates are partial (null fields ignored).
 * USER (self-service) members manage their own identity, so only status applies.
 */
export const updateMember = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1), // the client (membership) id
      contactId: z.string().min(1).nullable().optional(),
      status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]),
      firstName: z.string().max(100).optional(),
      lastName: z.string().max(100).optional(),
      email: z.string().email().max(200).optional().or(z.literal("")),
      phone: z.string().max(50).optional(),
    }),
  )
  .handler(async ({ data }): Promise<{ id: string }> => {
    const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);

    if (data.contactId) {
      const contactBody = {
        firstName: clean(data.firstName),
        lastName: clean(data.lastName),
        email: clean(data.email),
        phoneNumber: clean(data.phone),
      };
      if (Object.values(contactBody).some((v) => v !== undefined)) {
        await backendData(`/api/v1/contacts/${data.contactId}`, {
          method: "PUT",
          body: contactBody,
        });
      }
    }

    const updated = await backendData<{ id: string }>(`/api/v1/crm/clients/${data.id}`, {
      method: "PUT",
      body: { status: data.status },
    });
    return { id: updated.id };
  });

/** List organization groups (banks). Backend: POST /api/v1/crm/organization-groups/search (paged). */
export const listOrganizationGroups = createServerFn({ method: "GET" }).handler(
  async (): Promise<OrganizationGroup[]> => {
    const page = await backendData<SpringPage<OrganizationGroupDto>>(
      "/api/v1/crm/organization-groups/search",
      { method: "POST", query: { page: 0, size: 100, sort: "name,asc" }, body: {} },
    );
    return (page.content ?? []).map(normalizeOrgGroup);
  },
);

/** Fetch one organization group. Backend: GET /api/v1/crm/organization-groups/{id}. */
export const getOrganizationGroup = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<OrganizationGroup> => {
    const g = await backendData<OrganizationGroupDto>(`/api/v1/crm/organization-groups/${data.id}`);
    return normalizeOrgGroup(g);
  });

/** Create an organization group (bank). Backend: POST /api/v1/crm/organization-groups. */
export const createOrganizationGroup = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().min(1).max(150),
      description: z.string().max(500).optional(),
    }),
  )
  .handler(async ({ data }): Promise<{ id: string }> => {
    const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
    const created = await backendData<OrganizationGroupDto>("/api/v1/crm/organization-groups", {
      method: "POST",
      body: { name: data.name.trim(), description: clean(data.description) },
    });
    return { id: created.id };
  });
