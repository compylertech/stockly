// The sign-in tokens travel only inside an encrypted, HttpOnly cookie: scripts on the page never see them.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/** A workspace the person belongs to: what the picker shows. */
export interface Workspace {
  code: string;
  name: string;
  template: string | null;
  /** Their role there, as people say it. */
  role: string;
  /** The parts of the suite the organisation has, when it has been told which. */
  modules?: string[];
}

export interface Session {
  /** The active workspace, as the picker shows it. */
  workspace?: Workspace;
  /**
   * The person's other workspaces, with the means to open them without asking for the password again. Kept as small as can be: the
   * cookie has a size limit, so past a few the later ones are left out and are opened by signing in again.
   */
  others?: Record<string, Workspace & { refresh: string }>;
  access: string;
  refresh: string;
  /** When the access token needs replacing (ms). */
  accessExpires: number;
  /** When the person must sign in again, however active they are (ms). */
  ends: number;
  /** The organisation signed in to. The core API's tokens work only there. */
  tenant: string;
}

export const COOKIE = "stk_session";

const keyFrom = (secret: string) => createHash("sha256").update(secret).digest();

export function seal(session: Session, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(session), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** Null for anything missing, altered, sealed with another key or past its end. */
export function open(value: string | undefined, secret: string, now = Date.now()): Session | null {
  if (!value) return null;
  try {
    const raw = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const session = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8")) as Session;
    return session.ends > now ? session : null;
  } catch {
    return null;
  }
}

export function readCookie(header: string | undefined): string | undefined {
  return header
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(COOKIE + "="))
    ?.slice(COOKIE.length + 1);
}

export function cookie(value: string, maxAgeSeconds: number, secure: boolean): string {
  return `${COOKIE}=${value}; Path=/api/bff; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}${secure ? "; Secure" : ""}`;
}
