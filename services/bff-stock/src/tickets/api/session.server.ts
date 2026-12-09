// What Ticketly's server functions read of "the session": who is signed in. The session itself is this BFF's (sealed cookie).
import { caller } from "./backend.server.ts";

export interface SessionUser {
  id: string;
}
export interface AppSessionData {
  accessToken: string;
  tenantId: string;
  user: SessionUser;
}

/** The signed-in person's session: token, organisation and, when asked for, who they are. */
export async function readSession(): Promise<Partial<AppSessionData>> {
  const context = caller.getStore();
  if (!context) return {};
  const user = await context.user();
  return { accessToken: context.token, tenantId: context.tenantId, ...(user && { user }) };
}

export interface AuthContext {
  token: string;
  tenantId: string;
}
export async function getAuthContext(): Promise<AuthContext | null> {
  const context = caller.getStore();
  return context ? { token: context.token, tenantId: context.tenantId } : null;
}
