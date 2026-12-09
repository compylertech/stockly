// Ported unchanged from Ticketly (ADTECH v2) src/lib/api; only the import paths differ. Runs in the BFF against the signed-in session.
import { createServerFn } from "../start.ts";

import { backendData } from "./backend.server.ts";

// BFF surface for roles. Reads the current tenant's active roles (auth required —
// runs with the session's Bearer token + X-Tenant-Id). Used by role pickers.

export interface Role {
  id: string;
  name: string;
  alias: string | null;
}

interface RoleDto {
  id: string;
  name: string;
  alias: string | null;
  active?: boolean;
}

/** Active roles for the current tenant. Backend: GET /api/v1/roles/active. */
export const listRoles = createServerFn({ method: "GET" }).handler(async (): Promise<Role[]> => {
  const data = await backendData<RoleDto[]>("/api/v1/roles/active", { method: "GET" });
  return (data ?? []).map((r) => ({ id: r.id, name: r.name, alias: r.alias ?? null }));
});
