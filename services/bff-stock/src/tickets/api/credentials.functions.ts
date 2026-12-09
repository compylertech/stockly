// Ported from Ticketly (ADTECH v2) src/lib/api; the request-a-reset-link function is left out (the suite has its own, /api/bff/forgot).
import { createServerFn } from "../start.ts";
import { z } from "zod";

import { backendData, BackendError } from "./backend.server.ts";
import { readSession } from "./session.server.ts";

// BFF surface for public credential actions (no session required).

/**
 * Change the signed-in user's own password.
 * Backend: POST /api/v1/credentials/user/{userId}/change-password (session auth required).
 */
export const changePassword = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        currentPassword: z.string().min(1, "Current password is required"),
        newPassword: z.string().min(8, "New password must be at least 8 characters"),
        confirmPassword: z.string().min(1, "Please confirm the new password"),
      })
      .refine((d) => d.newPassword === d.confirmPassword, {
        message: "Passwords don't match",
        path: ["confirmPassword"],
      }),
  )
  .handler(async ({ data }): Promise<void> => {
    const session = await readSession();
    const userId = session.user?.id;
    if (!userId) {
      throw new BackendError("Cannot change password without a logged-in user", {
        status: 401,
        code: "UNAUTHENTICATED",
      });
    }
    await backendData(`/api/v1/credentials/user/${userId}/change-password`, {
      method: "POST",
      body: {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
        confirmPassword: data.confirmPassword,
      },
    });
  });
