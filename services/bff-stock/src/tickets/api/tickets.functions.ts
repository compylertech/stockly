// Ported unchanged from Ticketly (ADTECH v2) src/lib/api; only the import paths differ. Runs in the BFF against the signed-in session.
import { createServerFn } from "../start.ts";
import { z } from "zod";

import { BackendError, backendData } from "./backend.server.ts";
import { readSession } from "./session.server.ts";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ]),
);

interface SpringPage<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface TicketDto {
  id: string;
  ticketNumber: string | null;
  title: string | null;
  description: string | null;
  type: string | null;
  status: string | null;
  priority: string | null;
  channel: string | null;
  requesterId: string | null;
  requesterName: string | null;
  requesterEmail: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  assigneeEmail: string | null;
  categoryId: string | null;
  categoryName: string | null;
  parentTicketId: string | null;
  parentTicketNumber: string | null;
  contactId?: string | null;
  contactFirstName?: string | null;
  contactLastName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  clientId?: string | null;
  clientFirstName?: string | null;
  clientLastName?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
  clientOrganizationId?: string | null;
  clientOrganizationName?: string | null;
  referenceType: string | null;
  referenceId: string | null;
  referenceLabel: string | null;
  tags: string[];
  metadata: Record<string, JsonValue> | null;
  customFields?: Record<string, JsonValue> | null;
  dueDate: string | null;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  linkedJobId: string | null;
  externalId: string | null;
  externalSource: string | null;
  version: number;
  commentCount: number;
  attachmentCount: number;
  subtaskCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface TicketsPageData {
  content: TicketDto[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface FieldChoice {
  value: string;
  label: string;
}

export interface TicketFieldDefinition {
  key: string;
  label: string;
  fieldType: "SELECT" | "TEXT" | "ENTITY_REF" | string;
  required: boolean;
  options?: {
    choices?: FieldChoice[];
  } | null;
}

export interface BankOption {
  id: string;
  name: string;
}

export interface BranchOption {
  id: string;
  name: string;
}

function normalizePage<T>(
  page: SpringPage<T>,
  fallbackPage: number,
  fallbackSize: number,
): TicketsPageData {
  return {
    content: (page.content as TicketDto[]) ?? [],
    page: page.number ?? fallbackPage,
    size: page.size ?? fallbackSize,
    totalElements: page.totalElements ?? 0,
    totalPages: page.totalPages ?? 0,
    first: page.first ?? true,
    last: page.last ?? true,
  };
}

function listFromPayload<T>(payload: T[] | SpringPage<T>): T[] {
  return Array.isArray(payload) ? payload : (payload.content ?? []);
}

export const listTickets = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      search: z.string().optional(),
      statuses: z.array(z.string()).optional(),
      assigneeId: z.string().optional(),
      unassigned: z.boolean().optional(),
      // ISO instants — the backend's TicketSearchCriteria filters on these directly.
      createdAfter: z.string().optional(),
      createdBefore: z.string().optional(),
      resolvedAfter: z.string().optional(),
      resolvedBefore: z.string().optional(),
      page: z.number().int().min(0).default(0),
      size: z.number().int().min(1).max(100).default(100),
      sort: z.string().default("DESC"),
    }),
  )
  .handler(async ({ data }): Promise<TicketsPageData> => {
    const body: Record<string, unknown> = {};
    // Free-text search maps to a case-insensitive title "contains" match.
    if (data.search) body.titleContains = data.search;
    if (data.statuses?.length) body.statuses = data.statuses;
    if (data.assigneeId) body.assigneeId = data.assigneeId;
    if (data.unassigned) body.unassigned = true;
    if (data.createdAfter) body.createdAfter = data.createdAfter;
    if (data.createdBefore) body.createdBefore = data.createdBefore;
    if (data.resolvedAfter) body.resolvedAfter = data.resolvedAfter;
    if (data.resolvedBefore) body.resolvedBefore = data.resolvedBefore;
    const page = await backendData<SpringPage<TicketDto>>("/api/v1/tickets/search", {
      method: "POST",
      query: {
        page: data.page,
        size: data.size,
        sort: data.sort,
      },
      body,
    });
    return normalizePage(page, data.page, data.size);
  });

export interface StatMetric {
  value: number | null;
  comparisonValue: number | null;
  delta: number | null;
  percentChange: number | null;
}

export interface StatusPulseEntry {
  status: string;
  count: number;
  comparisonCount: number;
  delta: number | null;
  percentChange: number | null;
}

export interface TicketsOverview {
  from: string;
  to: string;
  compareFrom: string;
  compareTo: string;
  openTickets: StatMetric;
  resolvedTickets: StatMetric;
  averageFirstResponseMinutes: StatMetric;
  statusPulse: StatusPulseEntry[];
}

const isoNoMillis = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");

// Current `days`-day window vs the preceding `days`-day window (UTC day boundaries).
function overviewWindow(days = 7) {
  const to = new Date();
  to.setUTCHours(0, 0, 0, 0);
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - days);
  const compareTo = new Date(from);
  const compareFrom = new Date(from);
  compareFrom.setUTCDate(compareFrom.getUTCDate() - days);
  return {
    from: isoNoMillis(from),
    to: isoNoMillis(to),
    compareFrom: isoNoMillis(compareFrom),
    compareTo: isoNoMillis(compareTo),
  };
}

/** Dashboard headline metrics + status pulse. Backend: GET /api/v1/tickets/stats/overview. */
export const getTicketsOverview = createServerFn({ method: "GET" }).handler(
  async (): Promise<TicketsOverview> => {
    return backendData<TicketsOverview>("/api/v1/tickets/stats/overview", {
      query: overviewWindow(),
    });
  },
);

// An explicit [from, to] window vs. an equal-length preceding period, for a
// caller-chosen date range (Reporting's preset or custom range picker).
function overviewWindowFromDates(fromDate: Date, toDate: Date) {
  const from = new Date(fromDate);
  from.setUTCHours(0, 0, 0, 0);
  // `to` is inclusive of the whole day the user picked, so the window's
  // exclusive upper bound is the start of the following day.
  const to = new Date(toDate);
  to.setUTCHours(0, 0, 0, 0);
  to.setUTCDate(to.getUTCDate() + 1);
  const spanMs = to.getTime() - from.getTime();
  const compareTo = new Date(from);
  const compareFrom = new Date(from.getTime() - spanMs);
  return {
    from: isoNoMillis(from),
    to: isoNoMillis(to),
    compareFrom: isoNoMillis(compareFrom),
    compareTo: isoNoMillis(compareTo),
  };
}

/** Same overview metrics as `getTicketsOverview`, over a caller-chosen [from, to] window. Used by Reporting. */
export const getTicketsOverviewRange = createServerFn({ method: "GET" })
  .inputValidator(z.object({ from: z.string(), to: z.string() }))
  .handler(async ({ data }): Promise<TicketsOverview> => {
    return backendData<TicketsOverview>("/api/v1/tickets/stats/overview", {
      query: overviewWindowFromDates(new Date(data.from), new Date(data.to)),
    });
  });

export interface TicketHistoryDto {
  id: string;
  ticketId: string | null;
  ticketNumber: string | null;
  changedById: string | null;
  changedByName: string | null;
  changedByEmail: string | null;
  fieldName: string | null;
  oldValue: string | null;
  newValue: string | null;
  message: string | null;
  changedAt: string | null;
  createdAt: string | null;
}

/** Audit/activity log for a ticket (newest first). Backend: GET /api/v1/ticket-history/by-ticket/{id}/newest. */
export const getTicketHistory = createServerFn({ method: "GET" })
  .inputValidator(z.object({ ticketId: z.string().min(1) }))
  .handler(async ({ data }): Promise<TicketHistoryDto[]> => {
    const rows = await backendData<TicketHistoryDto[]>(
      `/api/v1/ticket-history/by-ticket/${encodeURIComponent(data.ticketId)}/newest`,
    );
    return rows ?? [];
  });

/** Field-change history within [from, to] — used by Reporting to count status reopens. */
export const searchTicketHistoryByField = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      fieldName: z.string().min(1),
      changedAfter: z.string(), // ISO instant
      changedBefore: z.string(), // ISO instant
    }),
  )
  .handler(async ({ data }): Promise<TicketHistoryDto[]> => {
    const rows = await backendData<TicketHistoryDto[]>("/api/v1/ticket-history/search", {
      query: {
        fieldName: data.fieldName,
        changedAfter: data.changedAfter,
        changedBefore: data.changedBefore,
        size: 200,
      },
    });
    return rows ?? [];
  });

export const getTicketDetails = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<TicketDto> => {
    return backendData<TicketDto>(`/api/v1/tickets/${encodeURIComponent(data.id)}/details`);
  });

export const listTicketFieldDefinitions = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      categoryId: z.string().min(1),
      ticketType: z.string().default("SUPPORT"),
    }),
  )
  .handler(async ({ data }): Promise<TicketFieldDefinition[]> => {
    const definitions = await backendData<TicketFieldDefinition[]>(
      "/api/v1/ticket-field-definitions/applicable",
      {
        query: {
          categoryId: data.categoryId,
          ticketType: data.ticketType,
        },
      },
    );
    return definitions ?? [];
  });

export const listBanks = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      q: z.string().optional(),
      country: z.string().default("GH"),
      status: z.string().default("ACTIVE"),
    }),
  )
  .handler(async ({ data }): Promise<BankOption[]> => {
    const payload = await backendData<BankOption[] | SpringPage<BankOption>>(
      "/api/v1/billing/banks",
      {
        query: {
          country: data.country,
          status: data.status,
          q: data.q || undefined,
        },
      },
    );
    return listFromPayload(payload);
  });

export const listBankBranches = createServerFn({ method: "GET" })
  .inputValidator(z.object({ bankId: z.string().min(1) }))
  .handler(async ({ data }): Promise<BranchOption[]> => {
    const payload = await backendData<BranchOption[] | SpringPage<BranchOption>>(
      `/api/v1/billing/banks/${encodeURIComponent(data.bankId)}/branches`,
    );
    return listFromPayload(payload);
  });

export interface TicketFieldValueDto {
  ticketId: string;
  definitionKey: string;
  valueRefType: string | null;
  valueRefId: string | null;
}

/**
 * Batch-fetch raw custom-field values (e.g. the "bank"/"bank_branch" ATM-support
 * fields) across several tickets in one call. Backend: POST /api/v1/ticket-field-values/search.
 * ENTITY_REF fields come back as {valueRefType, valueRefId} — just the referenced
 * record's id, not its name; resolve names separately (e.g. against the banks/branches lists).
 */
export const listTicketFieldValuesBatch = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      ticketIds: z.array(z.string()).min(1),
      definitionKeys: z.array(z.string()).min(1),
    }),
  )
  .handler(async ({ data }): Promise<TicketFieldValueDto[]> => {
    const page = await backendData<SpringPage<TicketFieldValueDto>>(
      "/api/v1/ticket-field-values/search",
      {
        method: "POST",
        query: { size: Math.max(data.ticketIds.length * data.definitionKeys.length, 50) },
        body: { ticketIds: data.ticketIds, definitionKeys: data.definitionKeys },
      },
    );
    return page.content ?? [];
  });

export const createTicket = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      title: z.string().min(1),
      description: z.string().optional(),
      type: z.string().default("SUPPORT"),
      priority: z.string().default("MEDIUM"),
      channel: z.string().default("WEB"),
      assigneeId: z.string().optional(),
      categoryId: z.string().min(1),
      contactId: z.string().optional(),
      contactFirstName: z.string().optional(),
      contactLastName: z.string().optional(),
      contactEmail: z.string().optional(),
      contactPhone: z.string().optional(),
      clientId: z.string().optional(),
      clientFirstName: z.string().optional(),
      clientLastName: z.string().optional(),
      clientEmail: z.string().optional(),
      clientPhone: z.string().optional(),
      // Owning CRM organization. Ignored by the backend once clientId is set —
      // the client's own organization takes precedence.
      organizationId: z.string().optional(),
      tags: z.array(z.string()).optional(),
      customFields: z.record(jsonValueSchema).optional(),
    }),
  )
  .handler(async ({ data }): Promise<TicketDto> => {
    const session = await readSession();
    const requesterId = session.user?.id;
    if (!requesterId) {
      throw new BackendError("Cannot create ticket without a logged-in requester", {
        status: 401,
        code: "UNAUTHENTICATED",
      });
    }

    const body = {
      title: data.title,
      description: data.description || undefined,
      type: data.type,
      priority: data.priority,
      channel: data.channel,
      requesterId,
      assigneeId: data.assigneeId || undefined,
      categoryId: data.categoryId,
      contactId: data.contactId || undefined,
      contactFirstName: data.contactFirstName || undefined,
      contactLastName: data.contactLastName || undefined,
      contactEmail: data.contactEmail || undefined,
      contactPhone: data.contactPhone || undefined,
      clientId: data.clientId || undefined,
      clientFirstName: data.clientFirstName || undefined,
      clientLastName: data.clientLastName || undefined,
      clientEmail: data.clientEmail || undefined,
      clientPhone: data.clientPhone || undefined,
      organizationId: data.organizationId || undefined,
      tags: data.tags?.length ? data.tags : undefined,
      customFields: data.customFields ?? {},
    };

    return backendData<TicketDto>("/api/v1/tickets", {
      method: "POST",
      body,
    });
  });

export const changeTicketStatus = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      ticketId: z.string().min(1),
      status: z.string().min(1),
    }),
  )
  .handler(async ({ data }): Promise<TicketDto> => {
    return backendData<TicketDto>(`/api/v1/tickets/${encodeURIComponent(data.ticketId)}/status`, {
      method: "PATCH",
      query: {
        status: data.status,
      },
    });
  });

export const assignTicket = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      ticketId: z.string().min(1),
      assigneeId: z.string().min(1),
    }),
  )
  .handler(async ({ data }): Promise<TicketDto> => {
    return backendData<TicketDto>(
      `/api/v1/tickets/${encodeURIComponent(data.ticketId)}/assign/${encodeURIComponent(data.assigneeId)}`,
      { method: "POST" },
    );
  });
