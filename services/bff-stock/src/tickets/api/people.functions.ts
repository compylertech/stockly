// Ported unchanged from Ticketly (ADTECH v2) src/lib/api; only the import paths differ. Runs in the BFF against the signed-in session.
import { createServerFn } from "../start.ts";
import { z } from "zod";

import { backendData, backendRequest } from "./backend.server.ts";

// BFF surface for the People Directory (composed identity + availability + open
// ticket load) and the identity actions it triggers. All run with the session's
// Bearer token + X-Tenant-Id (auth: "session" default).

export type AvailabilityStatus = "AVAILABLE" | "OFF_DUTY" | "BUSY" | "ON_BREAK";

export const AVAILABILITY_STATUSES: AvailabilityStatus[] = [
  "AVAILABLE",
  "OFF_DUTY",
  "BUSY",
  "ON_BREAK",
];

/** One People Directory row (mirrors the backend PersonDto). */
export interface Person {
  userId: string;
  userNumber: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phoneNumber: string | null;
  photoUrl: string | null;
  availabilityStatus: AvailabilityStatus;
  openTicketCount: number;
}

export interface PeoplePage {
  content: Person[];
  page: number; // 0-based
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

// Backend wraps the controller's `Page<PersonDto>` as ApiResponse.data, so `data`
// is a raw Spring Page object (not lifted into the envelope's `meta`).
interface SpringPage<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** List people. Backend: GET /api/v1/workflows/ticketing/people (USER_READ). */
export const listPeople = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      search: z.string().optional(),
      isActive: z.boolean().optional(),
      page: z.number().int().min(0).default(0),
      size: z.number().int().min(1).max(100).default(10),
      sort: z.string().default("firstName,asc"),
    }),
  )
  .handler(async ({ data }): Promise<PeoplePage> => {
    const page = await backendData<SpringPage<Person>>("/api/v1/workflows/ticketing/people", {
      query: {
        search: data.search || undefined,
        isActive: data.isActive,
        page: data.page,
        size: data.size,
        sort: data.sort,
      },
    });
    return {
      content: page.content ?? [],
      page: page.number ?? data.page,
      size: page.size ?? data.size,
      totalElements: page.totalElements ?? 0,
      totalPages: page.totalPages ?? 0,
      first: page.first ?? true,
      last: page.last ?? true,
    };
  });

/** Full identity for one user (detail page). Mirrors the backend UserDto subset we use. */
export interface UserDetail {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phoneNumber: string | null;
  photoUrl: string | null;
  userNumber: string | null;
  availabilityStatus: AvailabilityStatus;
  defaultRole: string | null;
  isActive: boolean;
  createdAt: string | null;
}

interface UserDto {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phoneNumber: string | null;
  photoUrl: string | null;
  userNumber: string | null;
  availabilityStatus: AvailabilityStatus | null;
  defaultRole: string | null;
  isActive: boolean;
  createdAt: string | null;
}

async function readUser(id: string): Promise<UserDetail> {
  const u = await backendData<UserDto>(`/api/v1/users/${id}`);
  return {
    id: u.id,
    firstName: u.firstName ?? null,
    lastName: u.lastName ?? null,
    email: u.email ?? null,
    phoneNumber: u.phoneNumber ?? null,
    photoUrl: u.photoUrl ?? null,
    userNumber: u.userNumber ?? null,
    availabilityStatus: u.availabilityStatus ?? "OFF_DUTY",
    defaultRole: u.defaultRole ?? null,
    isActive: u.isActive,
    createdAt: u.createdAt ?? null,
  };
}

/** Get one user by id. Backend: GET /api/v1/users/{id} (ApiResponse<UserDto>). */
export const getUser = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<UserDetail> => readUser(data.id));

interface FullUserDto {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phoneNumber: string | null;
  identificationNumber: string | null;
  userNumber: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  defaultRole: string | null;
  isActive: boolean;
  createdAt: string | null;
}

/** The signed-in user's full employee profile (identity + employment). */
export interface MyProfile {
  userId: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phoneNumber: string | null;
  identificationNumber: string | null;
  userNumber: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  defaultRole: string | null;
  isActive: boolean;
  createdAt: string | null;
  // employment (ids included so the form can prefill pickers + target the update)
  employmentProfileId: string | null;
  jobTitle: string | null;
  departmentId: string | null;
  departmentName: string | null;
  employmentType: string | null;
  hireDate: string | null;
  probationEndDate: string | null;
  workLocation: string | null;
  managerUserId: string | null;
  managerName: string | null;
}

/**
 * Composed "my profile" for the Settings page: full user identity + HR employment
 * profile + manager name. Leaner than getPersonDetail (no tickets/stats/reports).
 */
export const getMyProfile = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<MyProfile> => {
    const [user, profile] = await Promise.all([
      backendData<FullUserDto>(`/api/v1/users/${data.id}`),
      searchEmploymentProfile(data.id),
    ]);

    let managerName: string | null = null;
    if (profile?.managerUserId) {
      try {
        const m = await backendData<{ firstName: string | null; lastName: string | null }>(
          `/api/v1/users/${profile.managerUserId}`,
        );
        managerName = [m.firstName, m.lastName].filter(Boolean).join(" ") || null;
      } catch {
        managerName = null;
      }
    }

    return {
      userId: data.id,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
      email: user.email ?? null,
      phoneNumber: user.phoneNumber ?? null,
      identificationNumber: user.identificationNumber ?? null,
      userNumber: user.userNumber ?? null,
      gender: user.gender ?? null,
      dateOfBirth: user.dateOfBirth ?? null,
      defaultRole: user.defaultRole ?? null,
      isActive: user.isActive,
      createdAt: user.createdAt ?? null,
      employmentProfileId: profile?.id ?? null,
      jobTitle: profile?.jobTitle ?? null,
      departmentId: profile?.departmentId ?? null,
      departmentName: profile?.departmentName ?? null,
      employmentType: profile?.employmentType ?? null,
      hireDate: profile?.hireDate ?? null,
      probationEndDate: profile?.probationEndDate ?? null,
      workLocation: profile?.workLocation ?? null,
      managerUserId: profile?.managerUserId ?? null,
      managerName,
    };
  });

/**
 * Update the signed-in user's profile: identity via PUT /api/v1/users/{id}, and the
 * HR employment profile via PUT /api/v1/hr/employment-profiles/{id} (or POST to create
 * one when the user doesn't have one yet). All fields optional.
 */
export const updateMyProfile = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      userId: z.string().min(1),
      employmentProfileId: z.string().optional(),
      // identity
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      email: z.string().optional(),
      phoneNumber: z.string().optional(),
      identificationNumber: z.string().optional(),
      gender: z.string().optional(),
      dateOfBirth: z.string().optional(),
      // employment
      jobTitle: z.string().optional(),
      departmentId: z.string().optional(),
      employmentType: z.string().optional(),
      hireDate: z.string().optional(),
      probationEndDate: z.string().optional(),
      workLocation: z.string().optional(),
      managerUserId: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);

    await backendRequest(`/api/v1/users/${data.userId}`, {
      method: "PUT",
      body: {
        firstName: clean(data.firstName),
        lastName: clean(data.lastName),
        email: clean(data.email),
        phoneNumber: clean(data.phoneNumber),
        identificationNumber: clean(data.identificationNumber),
        gender: clean(data.gender),
        dateOfBirth: clean(data.dateOfBirth),
      },
    });

    const employment = {
      departmentId: clean(data.departmentId),
      jobTitle: clean(data.jobTitle),
      employmentType: clean(data.employmentType),
      hireDate: clean(data.hireDate),
      probationEndDate: clean(data.probationEndDate),
      workLocation: clean(data.workLocation),
      managerUserId: clean(data.managerUserId),
    };
    const hasEmployment = Object.values(employment).some((v) => v !== undefined);

    if (data.employmentProfileId) {
      await backendRequest(`/api/v1/hr/employment-profiles/${data.employmentProfileId}`, {
        method: "PUT",
        body: employment,
      });
    } else if (hasEmployment) {
      await backendRequest("/api/v1/hr/employment-profiles", {
        method: "POST",
        body: { userId: data.userId, ...employment },
      });
    }

    return { ok: true as const };
  });

export interface EmploymentProfile {
  id: string;
  userId: string;
  firstName: string | null;
  lastName: string | null;
  departmentId: string | null;
  departmentName: string | null;
  jobTitle: string | null;
  employmentType: string | null;
  employmentStatus: string | null;
  hireDate: string | null;
  probationEndDate: string | null;
  terminationDate: string | null;
  terminationReason: string | null;
  workLocation: string | null;
  managerUserId: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface DepartmentInfo {
  id: string;
  code: string | null;
  name: string | null;
  description: string | null;
  parentDepartmentId: string | null;
  parentDepartmentName: string | null;
  headUserId: string | null;
  memberCount: number;
  active: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface UserRelationship {
  id: string;
  ownerUserId: string;
  ownerUserName: string | null;
  memberUserId: string;
  memberUserName: string | null;
  relationshipType: string;
  active: boolean;
  notes: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface PersonTicketSummary {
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
  referenceType: string | null;
  referenceId: string | null;
  referenceLabel: string | null;
  tags: string[];
  metadata: Record<string, JsonValue> | null;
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

export interface AssigneeStatsBucket {
  from: string;
  to: string;
  activeTicketCount: number;
  resolvedTicketCount: number;
  averageResolveMinutes: number | null;
}

export interface AssigneeStats {
  assigneeId: string;
  from: string;
  to: string;
  bucket: "DAY" | "WEEK" | "MONTH";
  activeTicketCount: number;
  resolvedTicketCount: number;
  averageResolveMinutes: number | null;
  buckets: AssigneeStatsBucket[];
}

export interface PersonDetailData {
  user: UserDetail;
  employmentProfile: EmploymentProfile | null;
  department: DepartmentInfo | null;
  recentTickets: PersonTicketSummary[];
  supervisor: UserRelationship | null;
  directReports: UserRelationship[];
  directReportCount: number;
  stats: AssigneeStats | null;
}

async function searchEmploymentProfile(userId: string): Promise<EmploymentProfile | null> {
  const page = await backendData<SpringPage<EmploymentProfile>>(
    "/api/v1/hr/employment-profiles/search",
    {
      method: "POST",
      query: { page: 0, size: 10, sort: "ASC" },
      body: { userId },
    },
  );
  return page.content?.[0] ?? null;
}

async function readDepartment(id: string): Promise<DepartmentInfo> {
  return backendData<DepartmentInfo>(`/api/v1/hr/departments/${id}`);
}

async function searchRecentTickets(assigneeId: string): Promise<PersonTicketSummary[]> {
  const page = await backendData<SpringPage<PersonTicketSummary>>("/api/v1/tickets/search", {
    method: "POST",
    query: { page: 0, size: 20, sort: "DESC" },
    body: { assigneeId },
  });
  return page.content ?? [];
}

async function searchRelationships(
  body: { ownerUserId?: string; memberUserId?: string },
  size: number,
): Promise<SpringPage<UserRelationship>> {
  return backendData<SpringPage<UserRelationship>>("/api/v1/user-relationships/search", {
    method: "POST",
    query: { page: 0, size, sort: "DESC" },
    body: {
      ...body,
      relationshipType: "SUPERVISES",
      active: true,
    },
  });
}

function ticketStatsWindow() {
  const to = new Date();
  to.setUTCHours(0, 0, 0, 0);
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - 30);
  return {
    from: from.toISOString().replace(".000Z", "Z"),
    to: to.toISOString().replace(".000Z", "Z"),
  };
}

/** Per-assignee ticket stats (active/resolved counts, avg resolve time, day buckets) over a caller-chosen [from, to]. Used by Reporting's per-user drill-down. */
export const getAssigneeStats = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      assigneeId: z.string().min(1),
      from: z.string(), // YYYY-MM-DD
      to: z.string(), // YYYY-MM-DD
      bucket: z.enum(["DAY", "WEEK", "MONTH"]).default("DAY"),
    }),
  )
  .handler(async ({ data }): Promise<AssigneeStats | null> => {
    const from = new Date(data.from);
    from.setUTCHours(0, 0, 0, 0);
    const to = new Date(data.to);
    to.setUTCHours(0, 0, 0, 0);
    to.setUTCDate(to.getUTCDate() + 1); // inclusive of the whole "to" day
    const stats = await backendData<AssigneeStats>(
      `/api/v1/tickets/stats/by-assignee/${encodeURIComponent(data.assigneeId)}`,
      {
        query: {
          from: from.toISOString().replace(".000Z", "Z"),
          to: to.toISOString().replace(".000Z", "Z"),
          bucket: data.bucket,
        },
      },
    );
    return stats ?? null;
  });

async function readAssigneeStats(assigneeId: string): Promise<AssigneeStats | null> {
  const { from, to } = ticketStatsWindow();
  const stats = await backendData<AssigneeStats>(
    `/api/v1/tickets/stats/by-assignee/${encodeURIComponent(assigneeId)}`,
    {
      query: { from, to, bucket: "DAY" },
    },
  );
  return stats ?? null;
}

/** Composed backend payload for the People detail page. */
export const getPersonDetail = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<PersonDetailData> => {
    const [user, employmentProfile, recentTickets, supervisorPage, directReportsPage, stats] =
      await Promise.all([
        readUser(data.id),
        searchEmploymentProfile(data.id),
        searchRecentTickets(data.id),
        searchRelationships({ memberUserId: data.id }, 1),
        searchRelationships({ ownerUserId: data.id }, 20),
        readAssigneeStats(data.id),
      ]);

    const department = employmentProfile?.departmentId
      ? await readDepartment(employmentProfile.departmentId)
      : null;

    return {
      user,
      employmentProfile,
      department,
      recentTickets,
      supervisor: supervisorPage.content?.[0] ?? null,
      directReports: directReportsPage.content ?? [],
      directReportCount: directReportsPage.totalElements ?? directReportsPage.content?.length ?? 0,
      stats,
    };
  });

/** Set a person's availability. Backend: PATCH /api/v1/users/{userId}/availability. */
export const setAvailability = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      userId: z.string().min(1),
      availabilityStatus: z.enum(["AVAILABLE", "OFF_DUTY", "BUSY", "ON_BREAK"]),
    }),
  )
  .handler(async ({ data }) => {
    await backendRequest(`/api/v1/users/${data.userId}/availability`, {
      method: "PATCH",
      body: { availabilityStatus: data.availabilityStatus },
    });
    return { ok: true as const };
  });

/** Invite/create a person. Backend: POST /api/v1/workflows/users/register (USER_WRITE). */
/**
 * Onboard a new employee (creates the auth user + HR employment profile in one call).
 * Backend: POST /api/v1/workflows/hr/employees/onboard.
 * employmentType defaults to FULL_TIME and isActive to true (not surfaced in the UI).
 */
export const onboardEmployee = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      firstName: z.string().min(1),
      lastName: z.string().min(1),
      email: z.string().email(),
      phoneNumber: z.string().optional(),
      identificationNumber: z.string().optional(),
      gender: z.string().optional(),
      dateOfBirth: z.string().optional(), // yyyy-MM-dd
      roleIds: z.array(z.string().min(1)).optional(), // role ids from the dropdown
      departmentId: z.string().optional(),
      managerUserId: z.string().optional(),
      jobTitle: z.string().optional(),
      hireDate: z.string().optional(), // yyyy-MM-dd
      probationEndDate: z.string().optional(), // yyyy-MM-dd
      workLocation: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
    await backendRequest("/api/v1/workflows/hr/employees/onboard", {
      method: "POST",
      body: {
        user: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phoneNumber: clean(data.phoneNumber),
          identificationNumber: clean(data.identificationNumber),
          gender: clean(data.gender),
          dateOfBirth: clean(data.dateOfBirth),
          numberPrefix: "EMP",
          isActive: true,
          roleIds: data.roleIds?.length ? data.roleIds : undefined,
        },
        departmentId: clean(data.departmentId),
        jobTitle: clean(data.jobTitle),
        employmentType: "FULL_TIME",
        hireDate: clean(data.hireDate),
        probationEndDate: clean(data.probationEndDate),
        workLocation: clean(data.workLocation),
        managerUserId: clean(data.managerUserId),
      },
    });
    return { ok: true as const };
  });

export interface DepartmentOption {
  id: string;
  name: string;
}

/** Departments for the onboarding picker. Backend: GET /api/v1/hr/departments. */
export const listDepartments = createServerFn({ method: "GET" }).handler(
  async (): Promise<DepartmentOption[]> => {
    const data = await backendData<{ id: string; name: string | null }[]>("/api/v1/hr/departments");
    return (data ?? []).map((d) => ({ id: d.id, name: d.name ?? "—" }));
  },
);

export interface ManagerOption {
  id: string;
  firstName: string | null;
  lastName: string | null;
}

export interface AgentsOnDuty {
  onDuty: number;
  totalEmployees: number;
  delta: number;
}

const dateOnly = (d: Date) => d.toISOString().slice(0, 10);

/** "Agents on duty" headline. Backend: GET /api/v1/workflows/hr/employees/availability/stats. */
export const getAgentsOnDuty = createServerFn({ method: "GET" }).handler(
  async (): Promise<AgentsOnDuty> => {
    const to = new Date();
    const from = new Date(to);
    from.setUTCDate(from.getUTCDate() - 49); // ~7 weeks back
    const data = await backendData<Partial<AgentsOnDuty>>(
      "/api/v1/workflows/hr/employees/availability/stats",
      { query: { bucket: "WEEK", from: dateOnly(from), to: dateOnly(to) } },
    );
    return {
      onDuty: data?.onDuty ?? 0,
      totalEmployees: data?.totalEmployees ?? 0,
      delta: data?.delta ?? 0,
    };
  },
);

/** Users for the manager picker. Backend: GET /api/v1/users. */
export const listManagers = createServerFn({ method: "GET" }).handler(
  async (): Promise<ManagerOption[]> => {
    const data =
      await backendData<{ id: string; firstName: string | null; lastName: string | null }[]>(
        "/api/v1/users",
      );
    return (data ?? []).map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
    }));
  },
);

/**
 * Archive a person → moves them to the Archived tab (isActive=false).
 * Backend: PATCH /api/v1/users/{userId}/deactivate (NOT DELETE — a hard delete
 * removes them from the directory entirely, including the Archived tab).
 */
export const archivePerson = createServerFn({ method: "POST" })
  .inputValidator(z.object({ userId: z.string().min(1) }))
  .handler(async ({ data }) => {
    await backendRequest(`/api/v1/users/${data.userId}/deactivate`, { method: "PATCH" });
    return { ok: true as const };
  });
