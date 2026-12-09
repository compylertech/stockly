// Ported unchanged from Ticketly (ADTECH v2) src/lib/api; only the import paths differ. Runs in the BFF against the signed-in session.
import { createServerFn } from "../start.ts";
import { z } from "zod";

import { backendData } from "./backend.server.ts";

// BFF for the backend's real per-user "alerts" system (/api/v1/alerts) — the actual
// notification bell data source. A support-ticket event (assigned to you, someone
// commented on your ticket) raises an Alert with category "TICKET" and
// assignedToUserId = you; see TicketAlertPublisher on the backend.

export type AlertStatus =
  | "SCHEDULED"
  | "ACTIVE"
  | "ACKNOWLEDGED"
  | "SNOOZED"
  | "RESOLVED"
  | "DISMISSED"
  | "EXPIRED";

export interface AlertDto {
  id: string;
  fingerprint: string;
  ruleCode: string;
  sourceModule: string;
  sourceType: string;
  sourceId: string | null;
  category: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: AlertStatus;
  title: string;
  message: string | null;
  primaryReferenceType: string | null;
  primaryReferenceId: string | null;
  assignedToUserId: string | null;
  alertAt: string;
  actionLabel: string | null;
  actionUrl: string | null;
}

interface SpringPage<T> {
  content: T[];
  totalElements: number;
}

/** The signed-in user's alerts, newest first. */
export const listAlerts = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      assignedToMe: z.boolean().default(true),
      excludeResolved: z.boolean().default(true),
      size: z.number().int().min(1).max(100).default(30),
    }),
  )
  .handler(async ({ data }): Promise<AlertDto[]> => {
    const page = await backendData<SpringPage<AlertDto>>("/api/v1/alerts", {
      query: {
        assignedToMe: data.assignedToMe,
        excludeResolved: data.excludeResolved,
        page: 0,
        size: data.size,
        sort: "alertAt,desc",
      },
    });
    return page.content ?? [];
  });

export const acknowledgeAlert = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<void> => {
    await backendData(`/api/v1/alerts/${data.id}/acknowledge`, { method: "POST" });
  });

export const resolveAlert = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<void> => {
    await backendData(`/api/v1/alerts/${data.id}/resolve`, { method: "POST" });
  });
