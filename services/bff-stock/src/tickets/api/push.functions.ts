// Ported unchanged from Ticketly (ADTECH v2) src/lib/api; only the import paths differ. Runs in the BFF against the signed-in session.
import { createServerFn } from "../start.ts";
import { z } from "zod";

import { backendData } from "./backend.server.ts";

// BFF for Web Push subscriptions (/api/v1/push). The VAPID public key is used client-side
// to create a PushManager subscription; the resulting subscription is then handed back here
// so the backend can send to it later (see TicketAlertPublisher / WebPushDispatchService).

export const getVapidPublicKey = createServerFn({ method: "GET" }).handler(
  async (): Promise<string> => {
    const result = await backendData<{ publicKey: string }>("/api/v1/push/vapid-public-key");
    return result.publicKey;
  },
);

export const subscribeToPush = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      endpoint: z.string().min(1),
      p256dh: z.string().min(1),
      auth: z.string().min(1),
      userAgent: z.string().max(500).optional(),
    }),
  )
  .handler(async ({ data }): Promise<void> => {
    await backendData("/api/v1/push/subscriptions", { method: "POST", body: data });
  });

export const unsubscribeFromPush = createServerFn({ method: "POST" })
  .inputValidator(z.object({ endpoint: z.string().min(1) }))
  .handler(async ({ data }): Promise<void> => {
    await backendData("/api/v1/push/subscriptions", {
      method: "DELETE",
      query: { endpoint: data.endpoint },
    });
  });
