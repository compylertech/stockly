import { randomBytes } from "node:crypto";
// The Stockly screens' own server. It signs people in against the core API and fetches what a screen needs.
// It holds no rules: what someone may see or do is decided by the core API on every call.
import type { IncomingMessage, ServerResponse } from "node:http";
import { cookie, open, readCookie, seal, type Session, type Workspace } from "./session.ts";
import { roleLabelsOf, roleTitle } from "./roles.ts";
import { frontdeskRoutes } from "./frontdesk.ts";
import { shoplyTarget } from "./shoply.ts";
import { BackendError, attachFile, caller, reportFile, ticketFunctions } from "./tickets/index.ts";

export interface Config {
  backendUrl: string;
  /** Where to sign in someone the core API's directory doesn't list. */
  tenant: string;
  secret: string;
  secureCookie: boolean;
  sessionHours: number;
  /** Take the caller's address from X-Forwarded-For. Only behind a proxy that sets it. */
  trustProxy: boolean;
  /** The address Paystack should post webhooks to, when it is not the one this server reaches the core API by. */
  publicApiUrl?: string;
}

const FAILURES_ALLOWED = 10;
/** How long "Keep me signed in" keeps someone signed in. */
const REMEMBER_DAYS = 30;
/** The largest file attached to a ticket. */
const UPLOAD_LIMIT = 12 * 1024 * 1024;
/** The largest request Shoply sends through: a product picture, which the core API itself limits to 60 MB. */
const SHOPLY_LIMIT = 62 * 1024 * 1024;
const FAILURE_WINDOW_MS = 15 * 60_000;
/** Refusals of something sent whose wording is meant for the person. */
const CHANGE_REFUSALS = [
  // The staff roster.
  "BAD_SHIFT",
  "NO_SUCH_PERSON",
  "NO_SUCH_SHIFT",
  "DUPLICATE_SHIFT",
  // A booking's changes at the front desk: moving a stay, cancelling, emailing the guest. Their messages are written for the person at the desk.
  "UNIT_NOT_AVAILABLE",
  "CANNOT_MOVE",
  "DIFFERENT_PROPERTY",
  "UNIT_NOT_BOOKABLE",
  "ALREADY_CANCELLED",
  "CANNOT_CANCEL",
  "NO_EMAIL",
  "NOT_UPCOMING",
  "NOT_CANCELLED",
  "EMAIL_FAILED",
  // Taking a room out of service between two dates, and booking over one.
  "UNIT_BLOCKED",
  "MIN_STAY",
  "STAY_IN_THE_WAY",
  "ALREADY_BLOCKED",
  "BAD_DATES",
  "NOT_A_ROOM",
  // The hotel's loyalty programme and spending points at the desk.
  "NO_EARNING_RATE",
  "DUPLICATE_TIER_POINTS",
  "DUPLICATE_TIER",
  "NO_REWARD_COST",
  "NOT_A_MEMBER",
  "CANNOT_REDEEM",
  "NO_SUCH_REWARD",
  // Clocking in and out.
  "ALREADY_CLOCKED_IN",
  "NOT_CLOCKED_IN",
  "RANGE_TOO_LONG",
  "BAD_RANGE",
  // Taking money for a booking.
  "MORE_THAN_OWED",
  "BOOKING_CANCELLED",
  "PAYSTACK_NOT_SET_UP",
  "PAYSTACK_REFUSED",
  "NO_GUEST_EMAIL",
  "NOT_A_CHECKOUT",
  "AMOUNT_MISMATCH",
  "DUPLICATE_CODE",
  "INSUFFICIENT_STOCK",
  "OTHER_DEPARTMENT",
  "ACCESS_DENIED",
  "INVALID_QUANTITY",
  "ALREADY_SUBMITTED",
  "OWN_REQUEST",
  "ALREADY_DECIDED",
  "REASON_REQUIRED",
  "ALREADY_SET_UP",
  "ALREADY_EXISTS",
  // Staff and hotel roles, set by an administrator.
  "USER_INACTIVE",
  "CANNOT_SWITCH_OFF_SELF",
  "LAST_ADMIN",
  "ROLE_NOT_ASSIGNABLE",
  "ROLE_NOT_EDITABLE",
  "LEVEL_NOT_ALLOWED",
  "UNKNOWN_AREA",
  "UNKNOWN_LEVEL",
  "ROLE_EXISTS",
  "NO_PRICE",
  "WHOLE_LINE_ONLY",
  "IN_USE",
  "HAS_HISTORY",
  "DEPARTMENT_NOT_FOUND",
  "STORE_NOT_FOUND",
  "DUPLICATE_RESOURCE",
  "VALIDATION_ERROR",
  "PRICE_REQUIRED",
  "TAX_GROUP_NOT_FOUND",
  "TAX_GROUP_EMPTY",
  "BAD_RANGE",
  "NOT_YOUR_SALE",
  "SHIFT_CLOSED",
  "METHOD_REQUIRED",
  "ALREADY_ASKED",
  "NOT_A_SALE",
  "ALREADY_UNDONE",
  "PART_REFUNDED",
  "NOT_ON_SALE",
  "LINE_TWICE",
  "TOO_MANY",
  "NO_SHIFT",
  "TILL_EXISTS",
  "TILL_IN_USE",
  "NAME_REQUIRED",
  "TILL_NOT_FOUND",
  "SHIFT_OPEN",
  "TILL_BUSY",
  "FLOAT_MISMATCH",
  "HAND_TO_SELF",
  "HAND_TO_BUSY",
  "NOT_A_CASHIER",
  "NAME_TAKEN",
  "AREA_NOT_FOUND",
  "AREA_NOT_EMPTY",
  "TABLE_NOT_FOUND",
  "TABLE_TAKEN",
  "TABLE_IN_USE",
  "TAB_NOT_FOUND",
  "TAB_CLOSED",
  "TAB_HAS_ORDERS",
  "NO_TABLE",
  "LINE_SENT",
  "ASSIGN_LINES",
  "BAD_PAYER",
  "NO_SUCH_PAYER",
  "ALREADY_PAID",
  "NUMBER_REQUIRED",
  "NOT_WAITING",
  "PAYMENTS_STARTED",
  "PROVIDER_REFUSED",
  "PAYSTACK_REFUSED",
  "PAYSTACK_NOT_SET_UP",
  "NOT_PAID",
  "AMOUNT_MISMATCH",
  "ALREADY_USED",
  "NOT_A_CHECKOUT",
  "NOTE_REQUIRED",
  "MODULE_NOT_ENABLED",
  "BAD_RANGE",
  "BAD_FACTOR",
  "UNIT_IN_USE",
  "ALREADY_YOURS",
  "STORE_NOT_FOUND",
  "ROOM_REQUIRED",
  "NOT_CHECKED_IN",
  "WRONG_CODE",
  "TILL_NOT_FOUND_TAX",
  "CREDENTIAL_ACTIVE",
  "INVALID_PAYSTACK_KEY",
  "NOT_PROVIDER",
  "PAYMENT_NOT_FOUND",
  "LINE_NOT_SENT",
  "LINE_NOT_FOUND",
  "NOT_SENT",
  "NOTHING_TO_SEND",
  "NOTHING_TO_BILL",
  "ALREADY_VOID",
  "SAME_TAB",
  "DISCOUNT_TOO_BIG",
  "DISCOUNT_NEEDS_MANAGER",
  "BAD_COUNT",
  "BAD_DENOMINATION",
  "SHIFT_NOT_OPEN",
  "NOT_YOUR_SHIFT",
  "NOTE_REQUIRED",
  "PRICE_UNKNOWN",
  "SALE_TIME",
  "NOT_ON_MENU",
  "PAYMENT_SHORT",
  "OVERPAID",
  "RECIPE_INACTIVE",
  "REFERENCE_REQUIRED",
  "TRANSFER_APPROVAL",
  "INVALID_APPROVAL",
  "UNKNOWN_MOVEMENT",
  "ROLE_IN_USE",
  "OWN_ADMIN_ROLE",
  "UNKNOWN_ABILITY",
  "INVALID_ROLE_NAME",
  "DUPLICATE_ENTRY",
  "NOT_SET_UP",
  "GRANT_NOT_ALLOWED",
  "EMAIL_IN_USE",
  "ROLE_NOT_FOUND",
  "DEPARTMENT_NOT_FOUND",
  "ROLE_ASSIGNMENT_NOT_ALLOWED",
  "ALREADY_HAS_ACCESS",
  "EMPLOYMENT_ENDED",
  "ACCOUNT_NOT_FOUND",
  "OWN_ACCOUNT",
  "NO_ACCESS",
  "ALREADY_REVERSED",
  "NOT_REVERSIBLE",
  "SAME_STORE",
  "STOCK_CHANGED",
  "COUNT_WAITING",
  "COUNT_INCOMPLETE",
  "DRAFT_NOT_FOUND",
  "RECIPE_EXISTS",
  "RECIPE_LINES",
  "RECIPE_OUTPUT",
  "RECIPE_INACTIVE",
  "RECIPE_NOT_FOUND",
  "REFERENCE_REQUIRED",
  "REFERENCE_USED",
  "OWN_RECIPE",
  "SPACE_EXISTS",
  "SPACE_NOT_FOUND",
  "OPEN_ISSUES",
  "NOTE_REQUIRED",
  "OWN_ISSUE",
  "ALREADY_RESOLVED",
  "NOT_A_MANAGER",
  "ISSUE_NOT_FOUND",
  "CODE_USED",
  "SERIAL_USED",
  "NOTHING_CHANGED",
  "ALREADY_RETIRED",
  "RETIREMENT_WAITING",
  "ASSET_NOT_FOUND",
  "TYPE_EXISTS",
  "TYPE_NOT_FOUND",
  "SIZE_REPEATED",
  "SIZE_EXISTS",
  "STATE_UNKNOWN",
  "SAME_STATE",
  "WRITTEN_OFF",
  "NOT_SET_UP",
];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** What the page may be told about a refused sign-in. Anything else stays on the server. */
const SIGN_IN_REFUSALS: Record<string, string> = {
  BAD_CREDENTIALS: "Wrong email or password.",
  ACCOUNT_LOCKED: "Too many failed sign-ins. Try again later or reset your password.",
  ACCOUNT_NOT_ACTIVE: "This account is not active. Ask your administrator.",
};

class Refusal extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const signedOut = () => new Refusal(401, "SIGNED_OUT", "Sign in to continue.");
/** The core API answered, but hit a fault of its own (a 500): not the same as being unreachable, and worth telling apart. */
/** Where Paystack posts to, unless PUBLIC_API_URL says otherwise: the live core API, as it is the one Paystack can reach. */
const PUBLIC_API = "https://projectx-api-prod.compyler.io";
const failed = () => new Refusal(502, "SERVER_ERROR", "The server hit an error and couldn't finish that. Nothing was changed. If it keeps happening, tell your administrator.");
const unavailable = () => new Refusal(502, "SERVER_UNAVAILABLE", "The server couldn't be reached. Try again shortly.");

interface Reply {
  status: number;
  data: any;
  code?: string;
  message?: string;
}

export function createBff(config: Config, fetcher: typeof fetch = fetch, now: () => number = Date.now) {
  const failures = new Map<string, number[]>();

  async function core(method: string, path: string, options: { tenant?: string; token?: string; body?: unknown } = {}): Promise<Reply> {
    let response: Response;
    try {
      response = await fetcher(config.backendUrl + path, {
        method,
        headers: {
          // A file goes up as a form, and fetch sets that content type itself, with its boundary.
          ...(!(options.body instanceof FormData) && { "content-type": "application/json" }),
          // The directory lookup is the one call that belongs to no organisation.
          ...(options.tenant && { "x-tenant-id": options.tenant }),
          ...(options.token && { authorization: "Bearer " + options.token }),
        },
        body: options.body === undefined ? undefined : options.body instanceof FormData ? options.body : JSON.stringify(options.body),
        signal: AbortSignal.timeout(options.body instanceof FormData ? 60_000 : 15_000),
      });
    } catch {
      throw unavailable();
    }
    const body: any = await response.json().catch(() => null);
    // Most replies are wrapped as {success, data, error}; a few return the thing itself.
    const wrapped = body && typeof body === "object" && "success" in body;
    const data = wrapped ? body.data : body;
    // Wherever the signed-in person is described, their roles are in words: a role without a description is not shown as its code.
    if (response.status === 200 && path.endsWith("/workflows/auth/me") && data && Array.isArray(data.roles)) data.roleLabels = roleLabelsOf(data.roles, data.roleLabels);
    return { status: response.status, data, code: body?.error?.code, message: body?.error?.message };
  }

  const toSession = (data: any, ends: number, tenant: string): Session => ({
    tenant,
    access: data.accessToken,
    refresh: data.refreshToken,
    accessExpires: now() + Number(data.expiresIn) * 1000,
    ends,
  });

  /** A cookie holds about 4 KB. The active workspace always fits; the others are dropped, last first, until it all does. */
  const COOKIE_LIMIT = 3600;
  function fit(session: Session): Session {
    let next = session;
    const codes = Object.keys(next.others ?? {});
    while (seal(next, config.secret).length > COOKIE_LIMIT && codes.length) {
      const { [codes.pop()!]: _dropped, ...rest } = next.others!;
      next = { ...next, others: rest };
    }
    return next;
  }
  const setSession = (res: ServerResponse, session: Session) =>
    res.setHeader("set-cookie", cookie(seal(fit(session), config.secret), Math.max(0, Math.floor((session.ends - now()) / 1000)), config.secureCookie));
  const clearSession = (res: ServerResponse) => res.setHeader("set-cookie", cookie("", 0, config.secureCookie));

  async function refresh(res: ServerResponse, session: Session): Promise<Session> {
    const reply = await core("POST", "/api/v1/auth/refresh", { tenant: session.tenant, body: { refreshToken: session.refresh } });
    if (reply.status >= 500) throw unavailable();
    if (reply.status !== 200 || !reply.data?.accessToken) {
      clearSession(res);
      throw signedOut();
    }
    const next = {
      ...toSession({ ...reply.data, refreshToken: reply.data.refreshToken ?? session.refresh }, session.ends, session.tenant),
      workspace: session.workspace,
      others: session.others,
    };
    setSession(res, next);
    return next;
  }

  /** A call made as the signed-in person, renewing their access when it has run out. */
  function sessionOf(req: IncomingMessage): Session {
    const session = open(readCookie(req.headers.cookie), config.secret, now());
    if (!session?.tenant) throw signedOut();
    return session;
  }

  async function asUser(req: IncomingMessage, res: ServerResponse, path: string, send?: unknown, method = send === undefined ? "GET" : "POST"): Promise<any> {
    let session = sessionOf(req);
    if (session.accessExpires - now() < 30_000) session = await refresh(res, session);
    let reply = await core(method, path, { tenant: session.tenant, token: session.access, body: send });
    // Sending again is safe: a 401 means nothing was done, and a recording carries its own request id.
    if (reply.status === 401) {
      session = await refresh(res, session);
      reply = await core(method, path, { tenant: session.tenant, token: session.access, body: send });
    }
    if (reply.status === 401) {
      clearSession(res);
      throw signedOut();
    }
    if (reply.status === 403) throw new Refusal(403, "NOT_ALLOWED", "Your role doesn't allow that.");
    if (send !== undefined && reply.code && CHANGE_REFUSALS.includes(reply.code)) throw new Refusal(409, reply.code, reply.message ?? "That couldn't be done.");
    if (reply.status === 500 || reply.status === 501) throw failed();
    if (reply.status < 200 || reply.status >= 300) throw unavailable();
    return reply.data;
  }

  /**
   * Runs something as the signed-in person against the core API, the way Ticketly's own server functions expect: with their token and
   * organisation, refreshed once if it has run out, and a refusal from the core API told in the person's terms.
   */
  async function asTickets<T>(req: IncomingMessage, res: ServerResponse, work: () => Promise<T>): Promise<T> {
    let session = sessionOf(req);
    if (session.accessExpires - now() < 30_000) session = await refresh(res, session);
    const as = (s: Session) => {
      let me: Promise<{ id: string } | undefined> | undefined;
      return {
        backendUrl: config.backendUrl,
        fetch: fetcher,
        token: s.access,
        tenantId: s.tenant,
        user: () =>
          (me ??= core("GET", "/api/v1/workflows/auth/me", { tenant: s.tenant, token: s.access }).then((r) => (r.status === 200 && r.data?.userId ? { id: String(r.data.userId) } : undefined))),
      };
    };
    const attempt = (s: Session) => caller.run(as(s), work);
    try {
      try {
        return await attempt(session);
      } catch (e) {
        // A 401 means nothing was done: try again as a refreshed session.
        if (!(e instanceof BackendError && e.status === 401)) throw e;
        session = await refresh(res, session);
        return await attempt(session);
      }
    } catch (e) {
      if (e instanceof Refusal) throw e;
      if (e instanceof BackendError) {
        if (e.status === 401) {
          clearSession(res);
          throw signedOut();
        }
        if (e.status === 403) throw new Refusal(403, e.code === "MODULE_NOT_ENABLED" ? "MODULE_NOT_ENABLED" : "NOT_ALLOWED", e.code === "MODULE_NOT_ENABLED" ? e.message : "Your role doesn't allow that.");
        if (e.status === 502 || e.status === 503 || e.status === 504) throw unavailable();
        if (e.status >= 500) throw failed();
        // The core API's own words for a refusal (a missing field, a ticket that has moved on) are meant for the person.
        throw new Refusal(e.status === 404 ? 404 : 409, e.code, e.message);
      }
      // A request the function's own checks refused.
      if (e instanceof Error && e.name === "ZodError") throw new Refusal(400, "BAD_REQUEST", "That request couldn't be read.");
      throw e;
    }
  }

  /** Ticketly's server functions, run for the signed-in person: `{ name, data }` in, what the function returns out. */
  async function ticketsRpc(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { name, data } = (await body(req, 262_144)) ?? {};
    const fn = typeof name === "string" ? ticketFunctions.get(name) : undefined;
    if (!fn) throw new Refusal(404, "NOT_FOUND", "There is no such request.");
    const result = await asTickets(req, res, () => fn.serverFn.run(data));
    return result === undefined ? null : result;
  }

  /** A file for a ticket, sent as multipart: kept by the media service and attached to the ticket. */
  async function ticketsUpload(req: IncomingMessage, res: ServerResponse) {
    requireSameOrigin(req);
    const type = String(req.headers["content-type"] ?? "");
    if (!type.startsWith("multipart/form-data")) throw new Refusal(415, "BAD_REQUEST", "Send the file as a form.");
    if (Number(req.headers["content-length"] ?? 0) > UPLOAD_LIMIT) throw new Refusal(413, "TOO_LARGE", "That file is too large.");
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > UPLOAD_LIMIT) throw new Refusal(413, "TOO_LARGE", "That file is too large.");
      chunks.push(Buffer.from(chunk));
    }
    let form: FormData;
    try {
      form = await new Response(Buffer.concat(chunks), { headers: { "content-type": type } }).formData();
    } catch {
      throw new Refusal(400, "BAD_REQUEST", "That upload couldn't be read.");
    }
    return asTickets(req, res, async () => ({ success: true, data: await attachFile(form) }));
  }

  /**
   * Shoply's calls to the core API, made as the signed-in person for their organisation (see shoply.ts for what is open). The answer is
   * passed back as it came, so the store admin reads it exactly as it read the core API's own. The page's own Authorization and
   * tenant headers are never forwarded.
   */
  async function shoplyProxy(req: IncomingMessage, res: ServerResponse): Promise<undefined> {
    const method = (req.method ?? "GET").toUpperCase();
    const target = shoplyTarget(req.url ?? "", method);
    if (!target) throw new Refusal(404, "NOT_FOUND", "No such address.");
    const changes = method !== "GET" && method !== "HEAD";
    // A change must come from our own page.
    if (changes) requireSameOrigin(req);

    let payload: Buffer | undefined;
    if (changes) {
      if (Number(req.headers["content-length"] ?? 0) > SHOPLY_LIMIT) throw new Refusal(413, "TOO_LARGE", "That is too large.");
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > SHOPLY_LIMIT) throw new Refusal(413, "TOO_LARGE", "That is too large.");
        chunks.push(Buffer.from(chunk));
      }
      payload = Buffer.concat(chunks);
    }
    const type = String(req.headers["content-type"] ?? "");

    let session = sessionOf(req);
    if (session.accessExpires - now() < 30_000) session = await refresh(res, session);
    const send = async (s: Session): Promise<Response> => {
      try {
        return await fetcher(config.backendUrl + target, {
          method,
          headers: {
            accept: "application/json",
            "x-tenant-id": s.tenant,
            authorization: "Bearer " + s.access,
            ...(payload?.length && type && { "content-type": type }),
          },
          body: payload?.length ? new Uint8Array(payload) : undefined,
          signal: AbortSignal.timeout(60_000),
        });
      } catch {
        throw unavailable();
      }
    };
    let reply = await send(session);
    // A 401 means nothing was done: try again as a refreshed session.
    if (reply.status === 401) {
      session = await refresh(res, session);
      reply = await send(session);
    }
    if (reply.status === 401) {
      clearSession(res);
      throw signedOut();
    }
    const bytes = Buffer.from(await reply.arrayBuffer());
    res.writeHead(reply.status, {
      "content-type": reply.headers.get("content-type") ?? "application/json",
      ...(reply.headers.get("content-disposition") && { "content-disposition": reply.headers.get("content-disposition")! }),
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    });
    res.end(bytes);
    return undefined;
  }

  /** The team's or one member's performance report as a spreadsheet, passed on from the core API as it is. */
  const ticketsReport = (kind: "team" | "member") => async (req: IncomingMessage, res: ServerResponse): Promise<unknown> => {
    const query = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
    const [start, end, member] = [query.get("start") ?? "", query.get("end") ?? "", query.get("memberId") ?? ""];
    const date = /^\d{4}-\d{2}-\d{2}$/;
    if (!date.test(start) || !date.test(end) || (kind === "member" && !/^[0-9a-f-]{36}$/i.test(member))) throw new Refusal(400, "BAD_REQUEST", "Choose the dates (and the person) for the report.");
    const reply = await asTickets(req, res, () => reportFile(kind, { start, end, member }));
    res.writeHead(200, {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": reply.disposition ?? `attachment; filename="${kind}-report.xlsx"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    });
    res.end(reply.bytes);
    return undefined;
  };

  const address = (req: IncomingMessage) =>
    (config.trustProxy &&
      String(req.headers["x-forwarded-for"] ?? "")
        .split(",")
        .at(-1)
        ?.trim()) ||
    req.socket.remoteAddress ||
    "";

  /** Slows guessing across many accounts from one place; the core API locks the single account. */
  const recentFailures = (key: string) => (failures.get(key) ?? []).filter((at) => now() - at < FAILURE_WINDOW_MS);

  /** What was sent, as it came (a photo), up to a limit. */
  async function raw(req: IncomingMessage, limit: number): Promise<Buffer> {
    const parts: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) throw new Refusal(413, "TOO_LARGE", "That file is too large.");
      parts.push(chunk);
    }
    return Buffer.concat(parts);
  }

  async function body(req: IncomingMessage, limit = 4096): Promise<any> {
    let text = "";
    for await (const chunk of req) {
      text += chunk;
      if (text.length > limit) throw new Refusal(413, "TOO_LARGE", "That request is too large.");
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new Refusal(400, "BAD_REQUEST", "That request couldn't be read.");
    }
  }

  /** A change must come from our own page: same origin, and sent as JSON, which a plain form cannot do. */
  function requireOwnPage(req: IncomingMessage) {
    requireSameOrigin(req);
    if (!req.headers["content-type"]?.startsWith("application/json")) throw new Refusal(415, "BAD_REQUEST", "Send JSON.");
  }
  /** From our own page: the same origin as this server. */
  function requireSameOrigin(req: IncomingMessage) {
    const origin = req.headers.origin;
    const host = req.headers["x-forwarded-host"] ?? req.headers.host;
    let same = false;
    try {
      same = !!origin && new URL(origin).host === host;
    } catch {
      same = false;
    }
    if (!same && req.headers["sec-fetch-site"] !== "same-origin") throw new Refusal(403, "BAD_ORIGIN", "That request didn't come from this app.");
  }

  /** The organisations this email has an account with, as the core API's directory lists them. */
  async function organisations(email: string): Promise<{ code: string; name: string }[]> {
    const reply = await core("POST", "/api/v1/platform/auth/lookup", { body: { email } });
    if (reply.status >= 500) throw unavailable();
    return ((reply.status === 200 && reply.data?.tenants) || []).map((t: any) => ({ code: String(t.tenantCode), name: String(t.tenantName) }));
  }

  /** Whether the organisation has one of these parts of the suite. None named (the core says null) means it has not been set up, and has all. */
  const hasModule = (me: any, ...wanted: string[]) => !Array.isArray(me.modules) || wanted.some((w) => me.modules.includes(w));

  /** The workspaces a person belongs to: where they hold a Stockly role or administer the organisation, or where the organisation has Tickets. */
  const belongs = (me: any) =>
    // An organisation that has been given Tickets or Frontdesk by name is the suite's for everyone in it; Stockly and POS are for those with a role there.
    (Array.isArray(me.modules) && (me.modules.includes("TICKETING") || me.modules.includes("FRONTDESK"))) ||
    // An organisation that has Shoply by name is offered it to its administrators: the store's admin needs one.
    (Array.isArray(me.modules) && me.modules.includes("SHOPLY") && (me.roles ?? []).includes("ADMIN")) ||
    (hasModule(me, "STOCKLY", "POS") && (me.roles ?? []).some((r: string) => r.startsWith("STOCKLY_") || r === "ADMIN"));
  const roleName = (me: any): string => {
    const names: string[] = me.roles ?? [];
    const labels: string[] = roleLabelsOf(names, me.roleLabels);
    const at = names.findIndex((r) => r.startsWith("STOCKLY_"));
    if (at >= 0) return labels[at] ?? roleTitle(names[at]);
    return names.includes("ADMIN") ? "Administrator" : (labels[0] ?? "");
  };

  /**
   * Signing in. The password is tried in every organisation the email is registered in, and what comes back is only the workspaces
   * the person belongs to, with their role in each. With one, they are signed in to it. With more, they say which (a second call
   * with `organisation`) and every other one is kept in the cookie so they can switch without signing in again.
   */
  async function signIn(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const key = address(req);
    if (recentFailures(key).length >= FAILURES_ALLOWED) throw new Refusal(429, "TOO_MANY_ATTEMPTS", "Too many attempts. Try again in a few minutes.");
    const { email, password, organisation, remember = false } = (await body(req)) ?? {};
    if (typeof email !== "string" || typeof password !== "string" || !email || !password || typeof remember !== "boolean")
      throw new Refusal(400, "BAD_REQUEST", "Enter your email and password.");

    const listed = await organisations(email.trim());
    const known = listed.length ? listed : [{ code: config.tenant, name: config.tenant }];
    if (organisation !== undefined && !known.some((o) => o.code === organisation)) throw new Refusal(401, "BAD_CREDENTIALS", SIGN_IN_REFUSALS.BAD_CREDENTIALS);

    const tries = await Promise.all(
      known.map(async (o) => ({ o, reply: await core("POST", "/api/v1/auth/login", { tenant: o.code, body: { email: email.trim(), password, ...(remember && { rememberMe: true }) } }) })),
    );
    const worked = tries.filter((t) => t.reply.status === 200 && t.reply.data?.accessToken);
    if (!worked.length) {
      // Locked says more than wrong; anything the core could not answer is unavailable rather than a wrong password.
      const refused = tries.map((t) => t.reply.code ?? "").filter((code) => SIGN_IN_REFUSALS[code]);
      if (!refused.length) throw unavailable();
      const code = refused.find((c) => c !== "BAD_CREDENTIALS") ?? "BAD_CREDENTIALS";
      failures.set(key, [...recentFailures(key), now()]);
      throw new Refusal(401, code, SIGN_IN_REFUSALS[code]);
    }
    failures.delete(key);

    // Who they are in each, and what that workspace is called.
    const found = await Promise.all(
      worked.map(async ({ o, reply }) => {
        const access = reply.data.accessToken;
        const [me, settings] = await Promise.all([
          core("GET", "/api/v1/workflows/auth/me", { tenant: o.code, token: access }),
          core("GET", "/api/v1/workflows/workspace/stockly", { tenant: o.code, token: access }),
        ]);
        return { o, data: reply.data, me: me.status === 200 ? me.data : null, settings: settings.status === 200 ? (settings.data ?? {}) : {} };
      }),
    );
    const mine = found.filter((f) => f.me && belongs(f.me));
    const describe = (f: (typeof found)[number]): Workspace => ({
      code: f.o.code,
      name: f.settings.name || f.o.name,
      template: f.settings.template ?? null,
      role: roleName(f.me),
      ...(Array.isArray(f.me.modules) && { modules: f.me.modules as string[] }),
    });
    if (!mine.length) return { choose: [] };
    const chosen = organisation === undefined ? (mine.length === 1 ? mine[0] : null) : mine.find((f) => f.o.code === organisation);
    if (!chosen) {
      if (organisation !== undefined) return { choose: mine.map(describe) };
      return { choose: mine.map(describe) };
    }
    // "Keep me signed in": the person asked for the longer stay, on this device.
    const ends = now() + (remember ? REMEMBER_DAYS * 24 : config.sessionHours) * 3600_000;
    const session: Session = {
      ...toSession(chosen.data, ends, chosen.o.code),
      workspace: describe(chosen),
      others: Object.fromEntries(mine.filter((f) => f !== chosen).map((f) => [f.o.code, { ...describe(f), refresh: f.data.refreshToken }])),
    };
    setSession(res, session);
    return { ...chosen.me, workspaces: workspacesOf(session) };
  }

  /** The active workspace and the others the person can switch to. */
  // A role kept in the cookie by an earlier sign-in may still be a code (STOCKLY_RECV): it is shown in words whenever it is read out.
  const inWords = <W extends { role?: string }>(w: W): W => (w.role ? { ...w, role: roleTitle(w.role, w.role) } : w);
  const workspacesOf = (session: Session) => [
    ...(session.workspace ? [{ ...inWords(session.workspace), active: true }] : []),
    ...Object.values(session.others ?? {}).map(({ refresh: _refresh, ...w }) => ({ ...inWords(w), active: false })),
  ];

  async function workspaces(req: IncomingMessage) {
    const session = sessionOf(req);
    return { active: session.tenant, workspaces: workspacesOf(session) };
  }

  /** Moving to another of the person's workspaces without signing out: the one left becomes one of the others. */
  async function switchTo(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { organisation } = (await body(req)) ?? {};
    if (typeof organisation !== "string" || !organisation) throw unreadable();
    const session = sessionOf(req);
    // Choosing the workspace that is already open is not a move: it is simply opened again.
    if (organisation === session.tenant) {
      const me = await asUser(req, res, "/api/v1/workflows/auth/me");
      return { ...me, workspaces: workspacesOf(session) };
    }
    const target = session.others?.[organisation];
    if (!target) throw new Refusal(409, "NOT_YOUR_WORKSPACE", "That isn't one of your workspaces here. Sign in again to open it.");
    const reply = await core("POST", "/api/v1/auth/refresh", { tenant: organisation, body: { refreshToken: target.refresh } });
    if (reply.status >= 500) throw unavailable();
    const { [organisation]: opened, ...rest } = session.others!;
    if (reply.status !== 200 || !reply.data?.accessToken) {
      // Its access has lapsed: it is dropped, and the person signs in again to get it back.
      setSession(res, { ...session, others: rest });
      throw new Refusal(409, "SIGN_IN_AGAIN", "Your access to that workspace has run out. Sign in again to open it.");
    }
    const me = await core("GET", "/api/v1/workflows/auth/me", { tenant: organisation, token: reply.data.accessToken });
    if (me.status !== 200) throw unavailable();
    const { refresh: _kept, ...describe } = opened;
    const leaving = session.workspace ? { [session.tenant]: { ...session.workspace, refresh: session.refresh } } : {};
    const next: Session = {
      ...toSession({ ...reply.data, refreshToken: reply.data.refreshToken ?? target.refresh }, session.ends, organisation),
      workspace: describe,
      others: { ...rest, ...leaving },
    };
    setSession(res, next);
    return { ...me.data, workspaces: workspacesOf(next) };
  }

  async function signOut(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const session = open(readCookie(req.headers.cookie), config.secret, now());
    clearSession(res);
    // The cookie is gone either way; telling the core API is best effort.
    if (session)
      await core("POST", "/api/v1/auth/logout", { tenant: session.tenant, token: session.access, body: { refreshToken: session.refresh } }).catch(() => {});
    return { signedOut: true };
  }

  /** What the person may not see comes back empty rather than failing the whole screen. */
  async function allowed<T>(req: IncomingMessage, res: ServerResponse, path: string, otherwise: T): Promise<T> {
    try {
      return (await asUser(req, res, path)) as T;
    } catch (error) {
      if (error instanceof Refusal && error.status === 403) return otherwise;
      throw error;
    }
  }

  /**
   * A stretch of history, when a screen asks for one: `from` and `to` as ISO instants and `limit` movements at most. Anything else in
   * the address is ignored, so what reaches the core is only what was checked here.
   */
  function historyWindow(req: IncomingMessage) {
    const query = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
    const instant = (name: string) => {
      const value = query.get(name);
      if (value === null) return null;
      if (!/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value) || Number.isNaN(Date.parse(value))) throw unreadable();
      return new Date(value).toISOString();
    };
    const from = instant("from");
    const to = instant("to");
    const limitText = query.get("limit");
    const limit = limitText === null ? null : Number(limitText);
    if (limit !== null && !(Number.isInteger(limit) && limit >= 1 && limit <= 50_000)) throw unreadable();
    if (from && to && Date.parse(to) <= Date.parse(from)) throw new Refusal(400, "BAD_RANGE", "The end of the range must come after its start.");
    return { from, to, limit };
  }

  /** The period's figures, added up by the core. Only a range, a department name and a time zone name go through. */
  function report(req: IncomingMessage, res: ServerResponse) {
    const { from, to } = historyWindow(req);
    if (!from || !to) throw unreadable();
    const query = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
    const word = (name: string, pattern: RegExp) => {
      const value = query.get(name);
      if (value === null || value === "") return null;
      if (value.length > 80 || !pattern.test(value)) throw unreadable();
      return value;
    };
    const department = word("department", /^[^\u0000-\u001f]+$/);
    const zone = word("zone", /^[A-Za-z0-9_+\-/]+$/);
    const params = new URLSearchParams({ from, to });
    if (department) params.set("department", department);
    if (zone) params.set("zone", zone);
    return asUser(req, res, "/api/v1/workflows/stock/report?" + params.toString());
  }

  const AUDIT_PAGE = 200;
  const AUDIT_MOST = 5_000;

  /** The audit trail newest first: the newest page, or every page of a stretch of time up to a ceiling. */
  async function auditTrail(req: IncomingMessage, res: ServerResponse, window: { from: string | null; to: string | null }) {
    const range = (window.from ? `&from=${encodeURIComponent(window.from)}` : "") + (window.to ? `&to=${encodeURIComponent(window.to)}` : "");
    const entries: any[] = [];
    let total = 0;
    for (let page = 0; entries.length < AUDIT_MOST; page++) {
      const reply = await allowed(req, res, `/api/v1/audit?size=${AUDIT_PAGE}&page=${page}${range}`, { content: [], totalElements: 0 });
      entries.push(...(reply?.content ?? []));
      total = reply?.totalElements ?? entries.length;
      // Without a range, the newest page is all a screen opens with.
      if (!range || (reply?.content?.length ?? 0) < AUDIT_PAGE || entries.length >= total) break;
    }
    return { entries: entries.slice(0, AUDIT_MOST), total };
  }

  /** Everything the screens open on: who the person is, their stores' records and the write-off requests they may see. */
  async function workspace(req: IncomingMessage, res: ServerResponse) {
    const window = historyWindow(req);
    // First on its own: if access needs renewing, it happens once here rather than in parallel.
    const me = await asUser(req, res, "/api/v1/workflows/auth/me");
    const held = new Set<string>(me.permissions ?? []);
    const noRooms = { spaces: [], inspections: [], issues: [], managers: [] };
    const roomRights = ["STOCKLY_CHECKLIST_VIEW", "STOCKLY_ISSUE_REPORT", "STOCKLY_ROOM_SUPPLY"].some((right) => held.has(right));
    const hasAny = (...rights: string[]) => rights.some((right) => held.has(right));
    const noEquipment = { assets: [], counts: [] };
    const noLinen = { states: [], types: [], items: [], events: [] };
    const [settings, snapshot, waiting, mine, counts, audit, recipes, rooms, equipment, linen] = await Promise.all([
      asUser(req, res, "/api/v1/workflows/workspace/stockly"),
      allowed(
        req,
        res,
        "/api/v1/workflows/stock/snapshot" +
          [
            window.from && `from=${encodeURIComponent(window.from)}`,
            window.to && `to=${encodeURIComponent(window.to)}`,
            window.limit && `limit=${window.limit}`,
          ]
            .filter(Boolean)
            .join("&")
            .replace(/^(.)/, "?$1"),
        { departments: [], locations: [], stocks: [], items: [], movements: [] },
      ),
      held.has("APPROVAL_REQUEST_READ") ? allowed(req, res, "/api/v1/workflows/stock/write-offs/waiting", []) : [],
      allowed(req, res, "/api/v1/workflows/stock/write-offs/mine", []),
      allowed(req, res, "/api/v1/workflows/stock/counts", []),
      held.has("AUDIT_EVENT_READ") ? auditTrail(req, res, window) : { entries: [], total: 0 },
      allowed(req, res, "/api/v1/workflows/stock/recipes", []),
      roomRights ? allowed(req, res, "/api/v1/workflows/rooms", noRooms) : noRooms,
      hasAny("STOCKLY_EQUIPMENT_MANAGE", "APPROVAL_REQUEST_READ") ? allowed(req, res, "/api/v1/workflows/equipment", noEquipment) : noEquipment,
      hasAny("STOCKLY_LINEN_MOVE", "STOCKLY_LINEN_RECEIVE", "APPROVAL_REQUEST_READ") ? allowed(req, res, "/api/v1/workflows/linen", noLinen) : noLinen,
    ]);
    return {
      organisation: sessionOf(req).tenant,
      workspaces: workspacesOf(sessionOf(req)),
      settings,
      me,
      ...snapshot,
      waiting,
      mine,
      counts,
      audit: audit?.entries ?? [],
      auditTotal: audit?.total ?? 0,
      recipes,
      rooms,
      equipment,
      linen,
    };
  }

  /** Setting the organisation's workspace up, once. The core API checks who may and what each role can be given. */
  async function setUp(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { name, shortName, template, currency, timezone, departments, stores, roles, linenStates } = (await body(req, 16_384)) ?? {};
    if (typeof name !== "string" || !name.trim() || ![departments, stores, roles].every((list) => Array.isArray(list) && list.length))
      throw new Refusal(400, "BAD_REQUEST", "That request couldn't be read.");
    const states = Array.isArray(linenStates)
      ? linenStates.filter((s) => s && text(s.key, 60)).map((s) => ({ key: s.key, home: !!s.home, writeOff: !!s.writeOff, issued: !!s.issued }))
      : [];
    const wanted = { name, shortName, template, currency, timezone, departments, stores, roles, linenStates: states };
    await asUser(req, res, "/api/v1/workflows/workspace/stockly", wanted);
    return { setUp: true };
  }

  const text = (value: unknown, max: number): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= max;
  const unreadable = () => new Refusal(400, "BAD_REQUEST", "That request couldn't be read.");
  const STAFF = "/api/v1/workflows/workspace/stockly/staff";

  /** Adding someone: the core API makes the account, gives it the role and stores, and emails the invitation. */
  async function invite(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const {
      firstName,
      lastName,
      email,
      roleKey,
      departmentId = null,
      jobTitle = null,
      hireDate = null,
      managerUserId = null,
      storeIds = [],
    } = (await body(req)) ?? {};
    if (!text(firstName, 100) || !text(lastName, 100) || !text(email, 255) || !text(roleKey, 30)) throw unreadable();
    if ((departmentId !== null && !UUID.test(departmentId)) || !Array.isArray(storeIds) || !storeIds.every((id) => UUID.test(id))) throw unreadable();
    if (jobTitle !== null && !text(jobTitle, 150)) throw unreadable();
    if (hireDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(hireDate)) throw unreadable();
    if (managerUserId !== null && !UUID.test(managerUserId)) throw unreadable();
    await asUser(req, res, STAFF, { firstName, lastName, email, roleKey, departmentId, jobTitle, hireDate, managerUserId, storeIds });
    return { invited: true };
  }

  /** A Stockly role for someone who already has an account. */
  async function giveAccess(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { email, roleKey, departmentId = null, storeIds = [], rehire = false } = (await body(req)) ?? {};
    if (!text(email, 255) || !text(roleKey, 30) || typeof rehire !== "boolean") throw unreadable();
    if ((departmentId !== null && !UUID.test(departmentId)) || !Array.isArray(storeIds) || !storeIds.every((id) => UUID.test(id))) throw unreadable();
    await asUser(req, res, STAFF + "/access", { email, roleKey, departmentId, storeIds, rehire });
    return { given: true };
  }

  /** Ending someone's employment is HR's change. The core API then takes their Stockly access away. */
  async function endEmployment(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { profileId, reason = "" } = (await body(req)) ?? {};
    if (!UUID.test(profileId) || typeof reason !== "string" || reason.length > 500) throw unreadable();
    const change = { employmentStatus: "TERMINATED", terminationDate: new Date(now()).toISOString().slice(0, 10), terminationReason: reason.trim() || null };
    await asUser(req, res, "/api/v1/hr/employment-profiles/" + profileId, change, "PUT");
    return { ended: true };
  }

  /** Someone's role, department and stores from now on. */
  async function changeStaff(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { userId, roleKey, departmentId = null, storeIds } = (await body(req)) ?? {};
    if (!UUID.test(userId) || !text(roleKey, 30) || (departmentId !== null && !UUID.test(departmentId))) throw unreadable();
    if (!Array.isArray(storeIds) || !storeIds.every((id) => UUID.test(id))) throw unreadable();
    await asUser(req, res, `${STAFF}/${userId}`, { roleKey, departmentId, storeIds });
    return { changed: true };
  }

  /** Suspending someone, or lifting it. Their role and stores stay; the core API keeps them out meanwhile. */
  async function suspend(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { profileId, suspended } = (await body(req)) ?? {};
    if (!UUID.test(profileId) || typeof suspended !== "boolean") throw unreadable();
    await asUser(req, res, "/api/v1/hr/employment-profiles/" + profileId, { employmentStatus: suspended ? "SUSPENDED" : "ACTIVE" }, "PUT");
    return { suspended };
  }

  /** A fresh set-password link, for an invitation that ran out. */
  async function resend(req: IncomingMessage) {
    requireOwnPage(req);
    const session = sessionOf(req);
    const { email } = (await body(req)) ?? {};
    if (!text(email, 255)) throw unreadable();
    const reply = await core("POST", "/api/v1/credentials/forgot-password?email=" + encodeURIComponent(email), { tenant: session.tenant });
    if (reply.status !== 200) throw unavailable();
    return { sent: true };
  }

  /** Choosing a password from an emailed link. No session: the token is what proves who this is. */
  async function setPassword(req: IncomingMessage) {
    requireOwnPage(req);
    const key = address(req);
    if (recentFailures(key).length >= FAILURES_ALLOWED) throw new Refusal(429, "TOO_MANY_ATTEMPTS", "Too many attempts. Try again in a few minutes.");
    const { token, organisation, password } = (await body(req)) ?? {};
    if (!text(token, 200) || typeof organisation !== "string" || !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(organisation)) throw unreadable();
    if (typeof password !== "string" || password.length < 8 || password.length > 100) throw new Refusal(400, "BAD_REQUEST", "Use at least 8 characters.");
    const reply = await core("POST", "/api/v1/credentials/reset-password", {
      tenant: organisation,
      body: { resetToken: token, newPassword: password, confirmPassword: password },
    });
    if (reply.status >= 500) throw unavailable();
    if (reply.status !== 200) {
      failures.set(key, [...recentFailures(key), now()]);
      throw new Refusal(400, "LINK_EXPIRED", "This link has run out or was already used. Ask your administrator for a new one.");
    }
    return { set: true };
  }

  /** Requests for a reset link: counted apart from failed sign-ins, per address and per email, in the last hour. */
  const asks = new Map<string, number[]>();
  const ASK_WINDOW_MS = 60 * 60_000;
  const recentAsks = (key: string) => (asks.get(key) ?? []).filter((at) => now() - at < ASK_WINDOW_MS);
  const countAsk = (key: string) => asks.set(key, [...recentAsks(key), now()]);

  /**
   * Asking for a link to choose a new password. The answer is the same whether or not an account exists, so this can't be used to find
   * out who has one; the core API emails the link, to the address of the organisation's own site. Asked often, nothing more is sent.
   */
  async function forgot(req: IncomingMessage) {
    requireOwnPage(req);
    const { email } = (await body(req)) ?? {};
    if (typeof email !== "string" || email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) throw new Refusal(400, "BAD_REQUEST", "Enter a valid email address.");
    const mail = email.trim().toLowerCase();
    const place = `a:${address(req)}`;
    if (recentAsks(place).length >= 6) throw new Refusal(429, "TOO_MANY_ATTEMPTS", "Too many requests. Try again in a while.");
    countAsk(place);
    if (recentAsks(`e:${mail}`).length < 3) {
      countAsk(`e:${mail}`);
      const listed = await organisations(mail).catch(() => []);
      await Promise.all(listed.map((o) => core("POST", `/api/v1/credentials/forgot-password?email=${encodeURIComponent(mail)}`, { tenant: o.code }).catch(() => null)));
    }
    return { sent: true };
  }

  /**
   * Confirming an email address from the emailed link: `success`, `expired` (the core API says false for a link that has run out and for
   * one it never knew, so both read the same), or `error` when it could not be asked. No session: the token is what proves it.
   */
  async function verifyEmail(req: IncomingMessage) {
    requireOwnPage(req);
    const key = address(req);
    if (recentFailures(key).length >= FAILURES_ALLOWED) throw new Refusal(429, "TOO_MANY_ATTEMPTS", "Too many attempts. Try again in a few minutes.");
    const { token, organisation } = (await body(req)) ?? {};
    if (!text(token, 200) || typeof organisation !== "string" || !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(organisation)) throw unreadable();
    const reply = await core("POST", `/api/v1/credentials/verify-email?token=${encodeURIComponent(token)}&tenant=${encodeURIComponent(organisation)}`, { tenant: organisation });
    if (reply.status >= 500) throw unavailable();
    if (reply.status !== 200) {
      failures.set(key, [...recentFailures(key), now()]);
      return { status: "error" };
    }
    if (reply.data?.verified !== true) failures.set(key, [...recentFailures(key), now()]);
    return { status: reply.data?.verified === true ? "success" : "expired" };
  }

  /** Whether an emailed link can still be used, so a dead one is said so before a password is typed. */
  async function passwordLink(req: IncomingMessage) {
    const query = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
    const [token, organisation] = [query.get("token") ?? "", query.get("organisation") ?? ""];
    if (!text(token, 200) || !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(organisation)) throw unreadable();
    const key = address(req);
    if (recentFailures(key).length >= FAILURES_ALLOWED) throw new Refusal(429, "TOO_MANY_ATTEMPTS", "Too many attempts. Try again in a few minutes.");
    const reply = await core("GET", `/api/v1/credentials/reset-password?token=${encodeURIComponent(token)}`, { tenant: organisation });
    if (reply.status >= 500) throw unavailable();
    const valid = reply.status === 200 && reply.data?.valid === true;
    if (!valid) failures.set(key, [...recentFailures(key), now()]);
    return { valid };
  }

  /** A catalogue item's fields, and nothing else, in the shape the core API keeps them. */
  function itemFields(sent: any) {
    const { name, departmentId = null, unit, factor, reorder, cost, home, track = false, size = "" } = sent;
    const amount = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1_000_000_000;
    if (!text(name, 200) || !text(unit, 20) || ![1, 1000].includes(factor) || !amount(reorder) || !amount(cost) || !UUID.test(home)) throw unreadable();
    if (departmentId !== null && !UUID.test(departmentId)) throw unreadable();
    // Whether the item is followed state by state, and its size. The details are saved whole, so `track` is always sent: leaving it out would switch it off.
    if (typeof track !== "boolean" || typeof size !== "string" || size.length > 60) throw unreadable();
    return { name: name.trim(), departmentId, metadata: { unit, factor, reorder, cost, home, track, ...(track && size.trim() && { size: size.trim() }) } };
  }

  async function addItem(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const sent = (await body(req)) ?? {};
    if (!text(sent.sku, 100)) throw unreadable();
    await asUser(req, res, "/api/v1/inventory/items", { sku: sent.sku.trim(), active: true, ...itemFields(sent) });
    return { saved: true };
  }

  async function changeItem(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const sent = (await body(req)) ?? {};
    if (!UUID.test(sent.id)) throw unreadable();
    await asUser(req, res, "/api/v1/inventory/items/" + sent.id, itemFields(sent), "PUT");
    return { saved: true };
  }

  /** The fields every change to one stock line carries, checked before they go on. */
  function stockLine(sent: any) {
    const { requestId, itemId, locationId, quantity, reason = "" } = sent;
    if (![requestId, itemId, locationId].every((id) => typeof id === "string" && UUID.test(id)))
      throw new Refusal(400, "BAD_REQUEST", "That request couldn't be read.");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100_000_000) throw new Refusal(400, "BAD_REQUEST", "Enter a whole number of at least 1.");
    if (typeof reason !== "string" || reason.length > 200) throw new Refusal(400, "BAD_REQUEST", "Keep the note under 200 characters.");
    return { requestId, itemId, locationId, quantity, reason };
  }

  /** Asking for stock to be written off. Nothing changes until someone else approves. */
  async function writeOff(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const line = stockLine((await body(req)) ?? {});
    if (!line.reason.trim()) throw new Refusal(400, "BAD_REQUEST", "Say what happened.");
    await asUser(req, res, "/api/v1/workflows/stock/write-offs", line);
    return { waiting: true };
  }

  /** Approve or reject. The core API refuses your own request and anything already decided. */
  async function decide(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id, approve, note = "" } = (await body(req)) ?? {};
    if (typeof id !== "string" || !UUID.test(id) || typeof approve !== "boolean") throw new Refusal(400, "BAD_REQUEST", "That request couldn't be read.");
    if (typeof note !== "string" || note.length > 200) throw new Refusal(400, "BAD_REQUEST", "Keep the note under 200 characters.");
    if (!approve && !note.trim()) throw new Refusal(400, "BAD_REQUEST", "Say why you're rejecting it.");
    await asUser(req, res, `/api/v1/approvals/${id}/${approve ? "approve" : "reject"}`, { note: note.trim() || null });
    return { decided: true };
  }

  const ROOMS = "/api/v1/workflows/rooms";
  const optionalId = (value: unknown) => value === null || UUID.test(value as string);
  const list = (value: unknown, max: number): value is any[] => Array.isArray(value) && value.length > 0 && value.length <= max;
  const whole = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 100_000_000;

  /**
   * A change to rooms or issues. Each route names the fields that go on, so nothing else does; the core API decides who
   * may do it.
   */
  const changeAt =
    (base: string, method: "POST" | "PUT" | "DELETE" = "POST") =>
    (read: (sent: any) => { path: string; send: unknown } | null) =>
    async (req: IncomingMessage, res: ServerResponse) => {
      requireOwnPage(req);
      const wanted = read((await body(req, 32_768)) ?? {});
      if (!wanted) throw unreadable();
      await asUser(req, res, base + wanted.path, wanted.send, method);
      return { done: true };
    };
  const change = changeAt(ROOMS);
  const equipment = changeAt("/api/v1/workflows/equipment");
  const linen = changeAt("/api/v1/workflows/linen");
  const linenRename = changeAt("/api/v1/workflows/linen", "PUT");
  const linenStates = changeAt("/api/v1/workflows/linen", "PUT");
  const linenDelete = changeAt("/api/v1/workflows/linen", "DELETE");
  const equipmentEdit = changeAt("/api/v1/workflows/equipment", "PUT");
  const optionalText = (value: unknown, max: number) => value === undefined || value === null || (typeof value === "string" && value.length <= max);

  const settingsChange = changeAt("/api/v1/workflows/workspace/stockly", "PUT");
  const strings = (value: unknown, maxKeys: number, valid: (v: unknown) => boolean) =>
    !!value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length <= maxKeys && Object.values(value).every(valid);

  const settingsAdd = changeAt("/api/v1/workflows/workspace/stockly");
  const LISTS = ["units", "spaceKinds", "assetCategories", "assetPlaces", "issueAreas"];

  const rolesAt = "/api/v1/workflows/workspace/stockly/roles";
  const settingsRemove = changeAt("/api/v1/workflows/workspace/stockly", "DELETE");
  const entry = (v: unknown) => text(v, 60);
  /** The lists as they will stand afterwards, sent with a rename or a removal so the two are saved together. */
  const wholeLists = (lists: any) =>
    !!lists && typeof lists === "object" && LISTS.every((k) => Array.isArray(lists[k]) && lists[k].length <= 100 && lists[k].every(entry));
  const pickLists = (lists: any) => Object.fromEntries(LISTS.map((k) => [k, lists[k]]));
  const roleChange = changeAt(rolesAt);
  const roleEdit = changeAt(rolesAt, "PUT");
  const roleRemove = changeAt(rolesAt, "DELETE");
  const roleKey = /^[a-z0-9-]{1,40}$/;

  const POS = "/api/v1/workflows/pos";
  const money = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 10_000_000 && Math.round(v * 100) === v * 100;
  /**
   * A sale, as the till sends it. A price is passed on only for a sale made offline, where it is what the customer was
   * shown; the server accepts it only if the dish has really had that price.
   */
  async function sell(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { requestId, lines, payments, offline = false, soldAt = null, localReceipt = null, discount = null, customer = null } = (await body(req, 16_384)) ?? {};
    if (!UUID.test(requestId) || !list(lines, 50) || !list(payments, 4) || typeof offline !== "boolean") throw unreadable();
    if (!lines.every((l: any) => l && UUID.test(l.recipeId) && Number.isInteger(l.count) && l.count >= 1 && l.count <= 1000)) throw unreadable();
    if (!payments.every((p: any) => p && ["CASH", "CARD", "MOBILE_MONEY"].includes(p.method) && money(p.amount) && (p.reference === undefined || p.reference === null || text(p.reference, 40))))
      throw unreadable();
    // Money off the whole sale, with the reason; and who it was for, to send the receipt to.
    if (
      discount !== null &&
      !(discount && ["AMOUNT", "PERCENT"].includes(discount.kind) && money(discount.value) && discount.value > 0 && typeof discount.reason === "string" && discount.reason.trim() && discount.reason.length <= 200)
    )
      throw unreadable();
    if (
      customer !== null &&
      !(customer && (customer.name === undefined || customer.name === null || text(customer.name, 80)) && (customer.phone === undefined || customer.phone === null || (text(customer.phone, 30) && /^[0-9+() -]*$/.test(customer.phone))))
    )
      throw unreadable();
    if (offline) {
      if (typeof soldAt !== "string" || Number.isNaN(Date.parse(soldAt)) || !(localReceipt === null || text(localReceipt, 40))) throw unreadable();
      if (!lines.every((l: any) => typeof l.price === "number" && Number.isFinite(l.price) && l.price >= 0 && l.price <= 10_000_000)) throw unreadable();
    }
    return asUser(req, res, POS + "/sales", {
      requestId,
      lines: lines.map((l: any) => ({ recipeId: l.recipeId, count: l.count, ...(offline && { price: l.price }) })),
      payments: payments.map((p: any) => ({ method: p.method, amount: p.amount, ...(p.reference && { reference: p.reference }) })),
      ...(discount && { discount: { kind: discount.kind, value: discount.value, reason: discount.reason.trim() } }),
      ...(customer && { customer: { name: customer.name ?? null, phone: customer.phone ?? null } }),
      ...(offline && { offline: true, soldAt: new Date(soldAt).toISOString(), localReceipt }),
    });
  }
  const cash = (v: unknown, max: number) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max && Math.round(v * 100) === v * 100;
  /** Asks to void or refund a sale. Nothing changes until someone else approves. */
  async function undo(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { requestId, orderId, kind, reason, method = null, lines = null, restock = false } = (await body(req)) ?? {};
    if (!UUID.test(requestId) || !UUID.test(orderId) || !["VOID", "REFUND"].includes(kind)) throw unreadable();
    if (typeof reason !== "string" || reason.trim().length < 3 || reason.length > 200) throw unreadable();
    if (!(method === null || ["CASH", "CARD", "MOBILE_MONEY"].includes(method))) throw unreadable();
    if (typeof restock !== "boolean" || (restock && kind !== "REFUND")) throw unreadable();
    // Only a refund can cover part of a sale: which lines, and how many of each.
    if (
      lines !== null &&
      !(
        kind === "REFUND" &&
        Array.isArray(lines) &&
        lines.length <= 50 &&
        lines.every((l: any) => l && UUID.test(l.itemId) && Number.isInteger(l.count) && l.count >= 1 && l.count <= 1000)
      )
    )
      throw unreadable();
    await asUser(req, res, POS + "/undo", {
      requestId,
      orderId,
      kind,
      reason: reason.trim(),
      ...(kind === "REFUND" && { method }),
      ...(restock && { restock: true }),
      ...(lines && lines.length && { lines: lines.map((l: any) => ({ itemId: l.itemId, count: l.count })) }),
    });
    return { asked: true };
  }
  async function setTax(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { group = null } = (await body(req)) ?? {};
    if (!(group === null || (typeof group === "string" && group.length <= 50))) throw unreadable();
    await asUser(req, res, POS + "/tax", { group }, "PUT");
    return { done: true };
  }
  /** Taxes in the sales between two dates, for those who may see every sale. */
  async function taxReport(req: IncomingMessage, res: ServerResponse) {
    const query = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
    const day = /^\d{4}-\d{2}-\d{2}$/;
    const from = query.get("from") ?? "";
    const to = query.get("to") ?? "";
    if (!day.test(from) || !day.test(to) || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to))) throw unreadable();
    // The same range the core accepts, said here so a wrong one is a plain refusal and not a failed read.
    if (Date.parse(to) < Date.parse(from) || Date.parse(to) - Date.parse(from) > 400 * 86_400_000)
      throw new Refusal(400, "BAD_RANGE", "Choose a start date, and an end date no more than a year and a bit after it.");
    return asUser(req, res, `${POS}/tax/report?from=${from}&to=${to}`);
  }
  /** Puts a stock item on sale at the till at a price, or takes it off. */
  async function setRetail(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { itemId, selling, price = null } = (await body(req)) ?? {};
    if (!UUID.test(itemId) || typeof selling !== "boolean") throw unreadable();
    if (
      !(price === null || (typeof price === "number" && Number.isFinite(price) && price >= 0 && price <= 10_000_000 && Math.round(price * 100) === price * 100))
    )
      throw unreadable();
    await asUser(req, res, `${POS}/retail/${itemId}`, { selling, price }, "PUT");
    return { done: true };
  }
  // --- Tax rates and groups: the tax module's own endpoints, with only the fields named here sent on. ---
  const TAX = "/api/v1/tax-configurations";
  const GROUPS = "/api/v1/tax-groups";
  const day = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
  const percent = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100 && Math.round(v * 1000) === v * 1000;
  const TAX_TYPES = ["VAT", "SALES_TAX", "SERVICE_TAX", "CUSTOM"];

  async function taxRates(req: IncomingMessage, res: ServerResponse) {
    const page = await asUser(req, res, `${TAX}?size=200&sort=priority,asc`);
    return (page?.content ?? []).map((r: any) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      taxType: r.taxType,
      country: r.country,
      rate: r.rate,
      compound: !!r.compound,
      priority: r.priority ?? 0,
      effectiveFrom: r.effectiveFrom,
      effectiveTo: r.effectiveTo ?? null,
      status: r.status,
    }));
  }

  /** A new tax rate, or a change to one (with its id). A rate keeps its code and type once made. */
  async function saveRate(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const {
      id = null,
      name,
      code,
      rate,
      compound = false,
      priority = 0,
      effectiveFrom,
      effectiveTo = null,
      status = "ACTIVE",
      taxType = "SALES_TAX",
      country = "GH",
    } = (await body(req)) ?? {};
    if (!optionalId(id) || !text(name, 100) || !percent(rate) || typeof compound !== "boolean" || !Number.isInteger(priority) || priority < 0 || priority > 99)
      throw unreadable();
    if (!day(effectiveFrom) || !(effectiveTo === null || (day(effectiveTo) && effectiveTo >= effectiveFrom)) || !["ACTIVE", "INACTIVE"].includes(status))
      throw unreadable();
    if (id === null && (!TAX_TYPES.includes(taxType) || !text(country, 3) || !(code === undefined || text(code, 50)))) throw unreadable();
    const shared = { name: name.trim(), rate, calculationMethod: "EXCLUSIVE", compound, priority, effectiveFrom, effectiveTo, status };
    if (id) await asUser(req, res, `${TAX}/${id}`, shared, "PUT");
    else {
      // The code is for the system: made from the name unless one is given.
      const made =
        (code ?? name)
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40) || "TAX";
      await asUser(req, res, TAX, {
        ...shared,
        code: code ? made : `${made}-${randomBytes(2).toString("hex").toUpperCase()}`,
        taxType,
        country: country.trim().toUpperCase(),
      });
    }
    await noteTaxes(req, res);
    return { done: true };
  }

  /** Tells the core to note the taxes now in force, so a sale made offline just before a change is taxed as it was. A failure here is not the person's. */
  async function noteTaxes(req: IncomingMessage, res: ServerResponse) {
    await asUser(req, res, POS + "/tax/snapshot", {}).catch(() => {});
  }

  async function taxGroups(req: IncomingMessage, res: ServerResponse) {
    const page = await asUser(req, res, `${GROUPS}?size=100`);
    return (page?.content ?? []).map((g: any) => ({
      id: g.id,
      code: g.code,
      name: g.name,
      active: !!g.active,
      rates: (g.taxConfigurations ?? []).map((r: any) => ({ id: r.id, name: r.name })),
    }));
  }

  /** A new group of rates, or the rates of one that exists. */
  async function saveGroup(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id = null, name, rateIds, country = "GH" } = (await body(req)) ?? {};
    if (!optionalId(id) || !Array.isArray(rateIds) || rateIds.length > 20 || !rateIds.every((r: unknown) => typeof r === "string" && UUID.test(r)))
      throw unreadable();
    if (id === null && (!text(name, 100) || !text(country, 3))) throw unreadable();
    if (id) await asUser(req, res, `${GROUPS}/${id}/configurations`, [...new Set(rateIds)], "PUT");
    else {
      const made =
        name
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40) || "GROUP";
      await asUser(req, res, GROUPS, {
        code: `${made}-${randomBytes(2).toString("hex").toUpperCase()}`,
        name: name.trim(),
        country: country.trim().toUpperCase(),
        taxConfigurationIds: [...new Set(rateIds)],
      });
    }
    await noteTaxes(req, res);
    return { done: true };
  }

  async function currentShift(req: IncomingMessage, res: ServerResponse) {
    const shift = await asUser(req, res, POS + "/shifts/current");
    return { shift: shift ?? null };
  }
  /** A drawer counted by note and coin: a number of each of the cedi's own denominations, nothing else. */
  function drawerCount(counts: unknown): Record<string, number> | null {
    if (counts === null || counts === undefined) return null;
    const DENOMINATIONS = ["200", "100", "50", "20", "10", "5", "2", "1", "0.5", "0.2", "0.1", "0.50", "0.20", "0.10"];
    if (typeof counts !== "object" || Array.isArray(counts)) throw unreadable();
    for (const [key, count] of Object.entries(counts))
      if (!DENOMINATIONS.includes(key) || !Number.isInteger(count) || (count as number) < 0 || (count as number) > 100_000) throw unreadable();
    return counts as Record<string, number>;
  }
  async function openShift(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { tillId, openingFloat, counts = null, note = null } = (await body(req)) ?? {};
    if (!UUID.test(tillId) || !cash(openingFloat, 1_000_000)) throw unreadable();
    if (!(note === null || (typeof note === "string" && note.length <= 300))) throw unreadable();
    // The drawer counted by note and coin: a number of each of the cedi's own denominations, nothing else.
    return { shift: await asUser(req, res, POS + "/shifts", { tillId, openingFloat, counts: drawerCount(counts), note }) };
  }
  /** A manager continues someone else's open shift as their own, without a count. */
  async function takeOver(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id } = (await body(req)) ?? {};
    if (!UUID.test(id)) throw unreadable();
    return { shift: await asUser(req, res, `${POS}/shifts/${id}/take-over`, {}) };
  }
  async function closeShift(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id, countedCash, note = null, counts = null, leaveFloat = true, handTo = null } = (await body(req)) ?? {};
    if (!UUID.test(id) || !cash(countedCash, 100_000_000) || !(note === null || (typeof note === "string" && note.length <= 300))) throw unreadable();
    if (typeof leaveFloat !== "boolean" || !(handTo === null || UUID.test(handTo))) throw unreadable();
    return { shift: await asUser(req, res, `${POS}/shifts/${id}/close`, { countedCash, note, counts: drawerCount(counts), leaveFloat, ...(handTo && { handTo }) }) };
  }
  /** The floor of the till: areas, tables and seating. Each action names what it sends; nothing else is passed on. */
  const between = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
  const FLOOR: Record<string, (b: any) => { method: string; path: string; send: unknown } | null> = {
    area: (b) => (text(b.name, 60) ? { method: "POST", path: "/floor/areas", send: { name: b.name } } : null),
    "area-rename": (b) => (UUID.test(b.id) && text(b.name, 60) ? { method: "PUT", path: `/floor/areas/${b.id}`, send: { name: b.name } } : null),
    "area-remove": (b) => (UUID.test(b.id) ? { method: "DELETE", path: `/floor/areas/${b.id}`, send: {} } : null),
    table: (b) => (UUID.test(b.areaId) && text(b.label, 20) && between(b.seats, 1, 100) ? { method: "POST", path: "/floor/tables", send: { areaId: b.areaId, label: b.label, seats: b.seats } } : null),
    "table-change": (b) =>
      UUID.test(b.id) && (b.label !== undefined || b.seats !== undefined) && (b.label === undefined || text(b.label, 20)) && (b.seats === undefined || between(b.seats, 1, 100))
        ? { method: "PUT", path: `/floor/tables/${b.id}`, send: { ...(b.label !== undefined && { label: b.label }), ...(b.seats !== undefined && { seats: b.seats }) } }
        : null,
    "table-move": (b) => (UUID.test(b.id) && ["up", "down"].includes(b.direction) ? { method: "POST", path: `/floor/tables/${b.id}/move`, send: { direction: b.direction } } : null),
    "table-remove": (b) => (UUID.test(b.id) ? { method: "DELETE", path: `/floor/tables/${b.id}`, send: {} } : null),
    "table-free": (b) => (UUID.test(b.id) ? { method: "POST", path: `/floor/tables/${b.id}/free`, send: {} } : null),
    seat: (b) => (UUID.test(b.tableId) && between(b.guests, 1, 200) ? { method: "POST", path: "/tabs", send: { tableId: b.tableId, guests: b.guests } } : null),
    "walk-in": (b) => (between(b.guests, 1, 200) ? { method: "POST", path: "/tabs/walk-in", send: { guests: b.guests } } : null),
    "tab-cancel": (b) => (UUID.test(b.id) ? { method: "POST", path: `/tabs/${b.id}/cancel`, send: {} } : null),
  };
  const floorAction = (name: string) => async (req: IncomingMessage, res: ServerResponse) => {
    requireOwnPage(req);
    const asked = FLOOR[name]((await body(req)) ?? {});
    if (!asked) throw unreadable();
    const reply = await asUser(req, res, POS + asked.path, asked.send, asked.method);
    return name === "seat" || name === "walk-in" ? { tab: reply } : { done: true };
  };
  /** What is on a tab. Each action names what it sends; nothing else is passed on. */
  const TABS: Record<string, (b: any) => { method: string; path: string; send: unknown } | null> = {
    add: (b) =>
      UUID.test(b.id) && UUID.test(b.itemId) && (b.qty === undefined || between(b.qty, 1, 100)) && (b.note === undefined || b.note === null || text(b.note, 200))
        ? { method: "POST", path: `/tabs/${b.id}/lines`, send: { itemId: b.itemId, ...(b.qty !== undefined && { qty: b.qty }), ...(b.note && { note: b.note }) } }
        : null,
    change: (b) =>
      UUID.test(b.id) && UUID.test(b.lineId) && (b.qty !== undefined || b.note !== undefined) && (b.qty === undefined || between(b.qty, 0, 100)) && (b.note === undefined || b.note === null || typeof b.note === "string" && b.note.length <= 200)
        ? { method: "PUT", path: `/tabs/${b.id}/lines/${b.lineId}`, send: { ...(b.qty !== undefined && { qty: b.qty }), ...(b.note !== undefined && { note: b.note ?? "" }) } }
        : null,
    send: (b) => (UUID.test(b.id) ? { method: "POST", path: `/tabs/${b.id}/send`, send: {} } : null),
    serve: (b) => (UUID.test(b.id) && UUID.test(b.lineId) ? { method: "POST", path: `/tabs/${b.id}/lines/${b.lineId}/serve`, send: {} } : null),
    void: (b) =>
      UUID.test(b.id) && UUID.test(b.lineId) && typeof b.reason === "string" && b.reason.trim().length >= 3 && b.reason.length <= 200
        ? { method: "POST", path: `/tabs/${b.id}/lines/${b.lineId}/void`, send: { reason: b.reason.trim() } }
        : null,
    guests: (b) => (UUID.test(b.id) && between(b.guests, 1, 200) ? { method: "POST", path: `/tabs/${b.id}/guests`, send: { guests: b.guests } } : null),
    type: (b) => (UUID.test(b.id) && ["DINE_IN", "TAKEAWAY", "ROOM_SERVICE"].includes(b.orderType) ? { method: "POST", path: `/tabs/${b.id}/type`, send: { orderType: b.orderType } } : null),
    bill: (b) => (UUID.test(b.id) ? { method: "POST", path: `/tabs/${b.id}/bill`, send: {} } : null),
    move: (b) => (UUID.test(b.id) && UUID.test(b.tableId) ? { method: "POST", path: `/tabs/${b.id}/move`, send: { tableId: b.tableId } } : null),
    merge: (b) => (UUID.test(b.id) && UUID.test(b.intoTabId) ? { method: "POST", path: `/tabs/${b.id}/merge`, send: { intoTabId: b.intoTabId } } : null),
    hold: (b) =>
      Array.isArray(b.lines) && b.lines.length >= 1 && b.lines.length <= 50 && b.lines.every((l: any) => l && UUID.test(l.itemId) && between(l.qty, 1, 100) && (l.note === undefined || l.note === null || text(l.note, 200)))
        ? { method: "POST", path: "/tabs/hold", send: { lines: b.lines.map((l: any) => ({ itemId: l.itemId, qty: l.qty, ...(l.note && { note: l.note }) })) } }
        : null,
  };
  const tabAction = (name: string) => async (req: IncomingMessage, res: ServerResponse) => {
    requireOwnPage(req);
    const asked = TABS[name]((await body(req)) ?? {});
    if (!asked) throw unreadable();
    const reply = await asUser(req, res, POS + asked.path, asked.send, asked.method);
    return reply && typeof reply === "object" ? reply : { done: true };
  };
  /** Where this app is served from, which Paystack sends the customer back to: never taken from the request body. */
  function ownOrigin(req: IncomingMessage) {
    const host = req.headers["x-forwarded-host"] ?? req.headers.host;
    const proto = req.headers["x-forwarded-proto"] ?? (/^(localhost|127\.0\.0\.1)(:|$)/.test(String(host)) ? "http" : "https");
    return `${String(proto).split(",")[0]}://${String(host).split(",")[0]}`;
  }
  /** Card or mobile money through Paystack's checkout: the amount and method go on; where the customer returns to is this app's own page. */
  async function onlineStart(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { amount, method, tabId = null } = (await body(req)) ?? {};
    if (!money(amount) || !["CARD", "MOBILE_MONEY"].includes(method) || !(tabId === null || UUID.test(tabId))) throw unreadable();
    return asUser(req, res, POS + "/online-payments", { amount, method, returnUrl: `${ownOrigin(req)}/paid.html`, ...(tabId && { tabId }) });
  }
  /** Checkouts paid and on no sale, and the reconciliation of a stretch of days. */
  async function onlineReport(req: IncomingMessage, res: ServerResponse) {
    const query = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
    const [from, to] = [query.get("from"), query.get("to")];
    if (!from || !to || ![from, to].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)))) throw unreadable();
    return asUser(req, res, `${POS}/online-payments/report?from=${from}&to=${to}`);
  }
  /** Refunding a paid checkout on Paystack, or marking it handled by hand with a note. */
  const onlineSettle = (action: "refund" | "handled") => async (req: IncomingMessage, res: ServerResponse) => {
    requireOwnPage(req);
    const { reference, note = null } = (await body(req)) ?? {};
    if (typeof reference !== "string" || !/^POS-C[0-9a-f]{32}$/.test(reference) || !(note === null || text(note, 200))) throw unreadable();
    if (action === "handled" && !text(note, 200)) throw unreadable();
    await asUser(req, res, `${POS}/online-payments/${reference}/${action}`, { note });
    return { done: true };
  };
  async function onlineStatus(req: IncomingMessage, res: ServerResponse) {
    const reference = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("reference");
    if (!reference || !/^POS-C[0-9a-f]{32}$/.test(reference)) throw unreadable();
    return asUser(req, res, `${POS}/online-payments/${reference}`);
  }
  async function tabDetail(req: IncomingMessage, res: ServerResponse) {
    const id = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("id");
    if (!id || !UUID.test(id)) throw unreadable();
    return asUser(req, res, `${POS}/tabs/${id}`);
  }
  /** Paying a tab. Each action names what it sends; nothing else is passed on. */
  const BILL: Record<string, (b: any) => { path: string; send: unknown } | null> = {
    split: (b) =>
      UUID.test(b.id) && ["ONE", "EVEN", "ITEM"].includes(b.mode) && (b.count === undefined || b.count === null || between(b.count, 2, 30)) &&
      (b.assignments === undefined || b.assignments === null || (Array.isArray(b.assignments) && b.assignments.length <= 100 && b.assignments.every((a: any) => a && UUID.test(a.lineId) && between(a.payer, 1, 30))))
        ? { path: `/tabs/${b.id}/split`, send: { mode: b.mode, ...(b.count && { count: b.count }), ...(b.assignments && { assignments: b.assignments.map((a: any) => ({ lineId: a.lineId, payer: a.payer })) }) } }
        : null,
    discount: (b) =>
      UUID.test(b.id) && ["AMOUNT", "PERCENT"].includes(b.kind) && money(b.value) && typeof b.reason === "string" && b.reason.trim().length >= 3 && b.reason.length <= 200
        ? { path: `/tabs/${b.id}/discount`, send: { kind: b.kind, value: b.value, reason: b.reason.trim() } }
        : null,
    "discount-clear": (b) => (UUID.test(b.id) ? { path: `/tabs/${b.id}/discount/clear`, send: {} } : null),
    pay: (b) =>
      UUID.test(b.id) && between(b.payer, 1, 30) && ["CASH", "CARD", "MOBILE_MONEY", "ROOM"].includes(b.method) && (b.tendered === undefined || b.tendered === null || money(b.tendered)) &&
      (b.method !== "ROOM" || (UUID.test(b.bookingId) && ["SIGNATURE", "CODE"].includes(b.confirmBy) && (b.confirmBy !== "CODE" || text(b.code, 50)) && (b.tip === undefined || b.tip === null || b.tip === 0 || money(b.tip)))) &&
      (b.reference === undefined || b.reference === null || text(b.reference, 40)) && (b.network === undefined || b.network === null || ["MTN", "VODAFONE", "AIRTELTIGO"].includes(b.network))
        ? { path: `/tabs/${b.id}/pay`, send: { payer: b.payer, method: b.method, ...(b.tendered && { tendered: b.tendered }), ...(b.reference && { reference: b.reference }), ...(b.network && { network: b.network }),
            ...(b.method === "ROOM" && { bookingId: b.bookingId, confirmBy: b.confirmBy, ...(b.code && { code: b.code }), ...(b.tip && { tip: b.tip }) }) } }
        : null,
    check: (b) => (UUID.test(b.id) && UUID.test(b.paymentId) ? { path: `/tabs/${b.id}/payments/${b.paymentId}/check`, send: {} } : null),
    otp: (b) => (UUID.test(b.id) && UUID.test(b.paymentId) && typeof b.otp === "string" && /^[0-9A-Za-z]{1,12}$/.test(b.otp) ? { path: `/tabs/${b.id}/payments/${b.paymentId}/otp`, send: { otp: b.otp } } : null),
    complete: (b) => (UUID.test(b.id) ? { path: `/tabs/${b.id}/complete`, send: {} } : null),
    confirm: (b) => (UUID.test(b.id) && UUID.test(b.paymentId) ? { path: `/tabs/${b.id}/payments/${b.paymentId}/confirm`, send: {} } : null),
    fail: (b) => (UUID.test(b.id) && UUID.test(b.paymentId) ? { path: `/tabs/${b.id}/payments/${b.paymentId}/fail`, send: {} } : null),
  };
  const billAction = (name: string) => async (req: IncomingMessage, res: ServerResponse) => {
    requireOwnPage(req);
    const asked = BILL[name]((await body(req)) ?? {});
    if (!asked) throw unreadable();
    return asUser(req, res, POS + asked.path, asked.send);
  };
  async function billView(req: IncomingMessage, res: ServerResponse) {
    const id = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("id");
    if (!id || !UUID.test(id)) throw unreadable();
    return asUser(req, res, `${POS}/tabs/${id}/bill`);
  }
  /**
   * The workspace's own Paystack keys. The secret key goes to the core API and is never sent back: all that returns is a hint of it.
   * Keys must match their mode (test keys for TEST, live keys for LIVE), and nothing else is passed on.
   */
  const PAYSTACK = "/api/v1/admin/payment-providers/paystack";
  const MODES = ["TEST", "LIVE"];
  const keyOf = (value: unknown, kind: "pk" | "sk", mode: string) =>
    typeof value === "string" && new RegExp(`^${kind}_${mode.toLowerCase()}_[A-Za-z0-9]{8,200}$`).test(value);
  async function payments(req: IncomingMessage, res: ServerResponse) {
    const settings = await asUser(req, res, PAYSTACK);
    // Where Paystack must post, for both the test and the live keys: one address, set in Paystack's own settings.
    return { ...settings, webhookUrl: `${(config.publicApiUrl ?? PUBLIC_API).replace(/\/$/, "")}/api/v1/webhooks/paystack` };
  }
  const paymentsAction = (name: "save" | "activate" | "test" | "deactivate" | "remove") => async (req: IncomingMessage, res: ServerResponse) => {
    requireOwnPage(req);
    const { mode, publicKey, secretKey, activate = false } = (await body(req)) ?? {};
    if (name !== "deactivate" && !MODES.includes(mode)) throw unreadable();
    if (name === "save" && (!keyOf(publicKey, "pk", mode) || !keyOf(secretKey, "sk", mode) || typeof activate !== "boolean")) throw unreadable();
    const path = name === "deactivate" ? `${PAYSTACK}/deactivate` : name === "save" || name === "remove" ? `${PAYSTACK}/credentials/${mode}` : `${PAYSTACK}/credentials/${mode}/${name}`;
    const method = name === "save" ? "PUT" : name === "remove" ? "DELETE" : "POST";
    const send = name === "save" ? { publicKey, secretKey, activate } : {};
    return asUser(req, res, path, send, method);
  };
  /** The sales list: a day, a till, how they were paid and a search, a page at a time. Only those fields go on. */
  async function salesSearch(req: IncomingMessage, res: ServerResponse) {
    const query = new URLSearchParams((req.url ?? "").split("?")[1] ?? "");
    const out = new URLSearchParams();
    const day = query.get("day");
    if (day !== null) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw unreadable();
      out.set("day", day);
    }
    const zone = query.get("zone");
    if (zone !== null && zone !== "") {
      if (!/^[A-Za-z0-9_+\-/]{1,60}$/.test(zone)) throw unreadable();
      out.set("zone", zone);
    }
    const till = query.get("till");
    if (till) {
      if (!UUID.test(till)) throw unreadable();
      out.set("till", till);
    }
    const method = query.get("method");
    if (method) {
      if (!["CASH", "CARD", "MOBILE_MONEY", "ROOM"].includes(method)) throw unreadable();
      out.set("method", method);
    }
    const q = query.get("q");
    if (q) {
      if (q.length > 60) throw unreadable();
      out.set("q", q);
    }
    const page = query.get("page");
    if (page !== null) {
      if (!/^\d{1,4}$/.test(page)) throw unreadable();
      out.set("page", page);
    }
    return asUser(req, res, POS + "/sales/search?" + out.toString());
  }
  async function saleOne(req: IncomingMessage, res: ServerResponse) {
    const id = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("id");
    if (!id || !UUID.test(id)) throw unreadable();
    return asUser(req, res, `${POS}/sales/${id}`);
  }
  async function receiptText(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id, phone } = (await body(req)) ?? {};
    if (!UUID.test(id) || typeof phone !== "string" || !/^[0-9+() -]{9,20}$/.test(phone)) throw unreadable();
    return asUser(req, res, `${POS}/sales/${id}/receipt-text`, { phone });
  }
  async function tillStore(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id, storeId = null } = (await body(req)) ?? {};
    if (!UUID.test(id) || !(storeId === null || UUID.test(storeId))) throw unreadable();
    await asUser(req, res, `${POS}/tills/${id}/store`, { storeId }, "PUT");
    return { done: true };
  }
  /** A till's own details: its name, and whether it is in use. */
  async function tillChange(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id, name, active } = (await body(req)) ?? {};
    if (!UUID.test(id) || (name === undefined && active === undefined)) throw unreadable();
    if (name !== undefined && !text(name, 60)) throw unreadable();
    if (active !== undefined && typeof active !== "boolean") throw unreadable();
    await asUser(req, res, `${POS}/tills/${id}`, { ...(name !== undefined && { name: name.trim() }), ...(active !== undefined && { active }) }, "PUT");
    return { done: true };
  }
  async function tillTax(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id, group = null } = (await body(req)) ?? {};
    if (!UUID.test(id) || !(group === null || text(group, 50))) throw unreadable();
    await asUser(req, res, `${POS}/tax/tills/${id}`, { group }, "PUT");
    return { done: true };
  }
  async function addTill(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { name, storeId = null } = (await body(req)) ?? {};
    if (!text(name, 60) || !(storeId === null || UUID.test(storeId))) throw unreadable();
    await asUser(req, res, POS + "/tills", { name, storeId });
    return { done: true };
  }
  async function setPrice(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id, price } = (await body(req)) ?? {};
    if (!UUID.test(id) || typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 10_000_000) throw unreadable();
    await asUser(req, res, `${POS}/prices/${id}`, { price }, "PUT");
    return { done: true };
  }
  const KINDS = ["receive", "use", "transfer", "return"];
  const ruleOk = (r: any) =>
    !!r &&
    typeof r === "object" &&
    optionalText(r.label, 60) &&
    typeof r.reason === "boolean" &&
    (r.approval === null ||
      r.approval === "always" ||
      (!!r.approval && typeof r.approval === "object" && Number.isFinite(r.approval.above) && r.approval.above >= 1));

  const roomRoutes = {
    "POST /api/bff/settings/rules": settingsChange(({ rules }) =>
      rules && typeof rules === "object" && Object.keys(rules).length <= 4 && Object.entries(rules).every(([k, r]) => KINDS.includes(k) && ruleOk(r))
        ? {
            path: "/rules",
            send: Object.fromEntries(
              Object.entries(rules as Record<string, any>).map(([k, r]) => [
                k,
                { label: r.label ?? null, reason: r.reason, approval: r.approval && r.approval !== "always" ? { above: r.approval.above } : r.approval },
              ]),
            ),
          }
        : null,
    ),
    "GET /api/bff/roles": (req: IncomingMessage, res: ServerResponse) => asUser(req, res, rolesAt),
    "POST /api/bff/roles/add": roleChange(({ label, copyFrom = null }) =>
      text(label, 60) && (copyFrom === null || (typeof copyFrom === "string" && roleKey.test(copyFrom))) ? { path: "", send: { label, copyFrom } } : null,
    ),
    "POST /api/bff/roles/abilities": roleEdit(({ key, abilities }) =>
      typeof key === "string" && roleKey.test(key) && Array.isArray(abilities) && abilities.length <= 40 && abilities.every((a: unknown) => text(a, 40))
        ? { path: "/" + key, send: { abilities } }
        : null,
    ),
    "POST /api/bff/roles/remove": roleRemove(({ key }) => (typeof key === "string" && roleKey.test(key) ? { path: "/" + key, send: {} } : null)),
    "POST /api/bff/settings/department-rename": settingsChange(({ id, name }) =>
      UUID.test(id) && text(name, 120) ? { path: `/departments/${id}`, send: { name } } : null,
    ),
    "POST /api/bff/settings/department-remove": settingsRemove(({ id }) => (UUID.test(id) ? { path: `/departments/${id}`, send: {} } : null)),
    "POST /api/bff/settings/store-rename": settingsChange(({ id, name }) =>
      UUID.test(id) && text(name, 120) ? { path: `/stores/${id}`, send: { name } } : null,
    ),
    "POST /api/bff/settings/store-remove": settingsRemove(({ id }) => (UUID.test(id) ? { path: `/stores/${id}`, send: {} } : null)),
    "POST /api/bff/settings/list-rename": settingsAdd(({ list, from, to, lists }) =>
      LISTS.includes(list) && entry(from) && entry(to) && wholeLists(lists)
        ? { path: "/lists/rename", send: { list, from, to, lists: pickLists(lists) } }
        : null,
    ),
    "POST /api/bff/settings/list-remove": settingsAdd(({ list, value, lists }) =>
      LISTS.includes(list) && entry(value) && wholeLists(lists) ? { path: "/lists/remove", send: { list, value, lists: pickLists(lists) } } : null,
    ),
    "POST /api/bff/settings/lists": settingsChange(({ lists }) =>
      lists && typeof lists === "object" && LISTS.every((k) => Array.isArray(lists[k]) && lists[k].length <= 100 && lists[k].every((v: unknown) => text(v, 60)))
        ? { path: "/lists", send: Object.fromEntries(LISTS.map((k) => [k, lists[k]])) }
        : null,
    ),
    "POST /api/bff/settings/department": settingsAdd(({ name }) => (text(name, 120) ? { path: "/departments", send: { name } } : null)),
    "POST /api/bff/settings/store": settingsAdd(({ name }) => (text(name, 120) ? { path: "/stores", send: { name } } : null)),
    "POST /api/bff/settings/profile": settingsChange(({ name, short, tagline, currency, timezone, locale, labels, modules }) =>
      text(name, 120) &&
      text(short, 3) &&
      typeof tagline === "string" &&
      tagline.length <= 200 &&
      text(currency, 8) &&
      text(timezone, 60) &&
      text(locale, 20) &&
      strings(labels, 30, (v) => text(v, 60)) &&
      strings(modules, 10, (v) => typeof v === "boolean")
        ? { path: "/profile", send: { name, short, tagline, currency, timezone, locale, labels, modules } }
        : null,
    ),
    "POST /api/bff/rooms/space": change(({ id = null, name, kind, template }) =>
      optionalId(id) && text(name, 150) && text(kind, 60) && text(template, 80) ? { path: "/spaces", send: { id, name, kind, template } } : null,
    ),
    "POST /api/bff/rooms/archive": change(({ id, archived }) =>
      UUID.test(id) && typeof archived === "boolean" ? { path: `/spaces/${id}/archived?value=${archived}`, send: {} } : null,
    ),
    "POST /api/bff/rooms/check": change(({ requestId, spaceId, type, lines }) => {
      if (!UUID.test(requestId) || !UUID.test(spaceId) || !text(type, 60) || !list(lines, 100)) return null;
      const good = lines.every((l) => l && text(l.name, 120) && whole(l.expected) && whole(l.found) && typeof (l.note ?? "") === "string");
      if (!good) return null;
      const named = lines.map(({ name, expected, found, working, installed, intact, note }) => ({
        name,
        expected,
        found,
        working: !!working,
        installed: !!installed,
        intact: intact !== false,
        note: note ?? "",
      }));
      return { path: "/checks", send: { requestId, spaceId, type, lines: named } };
    }),
    "POST /api/bff/rooms/issue": change(({ requestId, area, item, kind, detail = "" }) =>
      UUID.test(requestId) && text(area, 150) && text(item, 120) && text(kind, 60) && typeof detail === "string"
        ? { path: "/issues", send: { requestId, area, item, kind, detail } }
        : null,
    ),
    "POST /api/bff/rooms/issue-progress": change(({ id, status, note = "" }) =>
      UUID.test(id) && ["In repair", "Resolved"].includes(status) && typeof note === "string"
        ? { path: `/issues/${id}/progress`, send: { status, note } }
        : null,
    ),
    "POST /api/bff/rooms/issue-assign": change(({ id, userId = null }) =>
      UUID.test(id) && optionalId(userId) ? { path: `/issues/${id}/assignee`, send: { userId } } : null,
    ),
    "POST /api/bff/rooms/checklists": change(({ checklistTemplates, checklistTypes }) =>
      Array.isArray(checklistTemplates) && list(checklistTypes, 20) ? { path: "/checklists", send: { checklistTemplates, checklistTypes } } : null,
    ),
    "POST /api/bff/rooms/supply": change(({ requestId, spaceId, lines, note = "" }) => {
      if (!UUID.test(requestId) || !UUID.test(spaceId) || !list(lines, 50) || typeof note !== "string") return null;
      if (!lines.every((l) => l && UUID.test(l.itemId) && whole(l.quantity) && l.quantity > 0)) return null;
      return { path: "/supplies", send: { requestId, spaceId, note, lines: lines.map(({ itemId, quantity }) => ({ itemId, quantity })) } };
    }),
  };

  const equipmentRoutes = {
    "POST /api/bff/equipment/register": equipment(
      ({ code, name, place, serial = "", condition, installed, category = "", cost = null, model = "", purchased = "" }) =>
        text(code, 50) &&
        text(name, 150) &&
        text(place, 150) &&
        text(condition, 40) &&
        typeof installed === "boolean" &&
        optionalText(serial, 100) &&
        optionalText(category, 80) &&
        optionalText(model, 100) &&
        optionalText(purchased, 20) &&
        (cost === null || (typeof cost === "number" && cost >= 0))
          ? { path: "/assets", send: { code, name, place, serial, condition, installed, category, cost, model, purchased } }
          : null,
    ),
    "POST /api/bff/equipment/status": equipment(({ id, condition, installed, place, note = "" }) =>
      UUID.test(id) && text(condition, 40) && typeof installed === "boolean" && text(place, 150) && optionalText(note, 300)
        ? { path: `/assets/${id}/status`, send: { condition, installed, place, note } }
        : null,
    ),
    "POST /api/bff/equipment/details": equipmentEdit(({ id, name, serial = "", category = "", cost = null, model = "", purchased = "" }) =>
      UUID.test(id) &&
      text(name, 150) &&
      optionalText(serial, 100) &&
      optionalText(category, 80) &&
      optionalText(model, 100) &&
      optionalText(purchased, 20) &&
      (cost === null || (typeof cost === "number" && cost >= 0))
        ? { path: `/assets/${id}`, send: { name, serial, category, cost, model, purchased } }
        : null,
    ),
    "POST /api/bff/equipment/retire": equipment(({ id, requestId, reason }) =>
      UUID.test(id) && UUID.test(requestId) && text(reason, 300) ? { path: `/assets/${id}/retirement`, send: { requestId, reason } } : null,
    ),
    "POST /api/bff/equipment/count": equipment(({ requestId, place, lines }) => {
      if (!UUID.test(requestId) || !text(place, 150) || !list(lines, 300)) return null;
      if (!lines.every((l) => l && UUID.test(l.assetId) && typeof l.found === "boolean" && optionalText(l.condition, 40) && optionalText(l.note, 200)))
        return null;
      return {
        path: "/counts",
        send: { requestId, place, lines: lines.map(({ assetId, found, condition = null, note = "" }) => ({ assetId, found, condition, note })) },
      };
    }),
  };

  const linenRoutes = {
    "POST /api/bff/linen/type": linen(({ name, sizes }) =>
      text(name, 120) && list(sizes, 30) && sizes.every((s) => s && text(s.size, 60) && whole(s.opening))
        ? { path: "/types", send: { name, sizes: sizes.map(({ size, opening }) => ({ size, opening })) } }
        : null,
    ),
    "POST /api/bff/linen/size": linen(({ typeId, size, opening = 0 }) =>
      UUID.test(typeId) && text(size, 60) && whole(opening) ? { path: `/types/${typeId}/sizes`, send: { size, opening } } : null,
    ),
    "POST /api/bff/linen/rename": linenRename(({ typeId, name }) =>
      UUID.test(typeId) && text(name, 120) ? { path: `/types/${typeId}`, send: { name } } : null,
    ),
    /** Where each state is kept: a store for every state, or none. The core API checks the stores and that no item is tracked yet. */
    "POST /api/bff/linen/states": linenStates(({ states }) =>
      list(states, 12) && states.every((s) => s && text(s.key, 60) && (s.locationId === null || UUID.test(s.locationId)))
        ? { path: "/states", send: { states: states.map(({ key, locationId }) => ({ key, locationId })) } }
        : null,
    ),
    "POST /api/bff/linen/receive": linen(({ requestId, itemId, quantity }) =>
      UUID.test(requestId) && UUID.test(itemId) && whole(quantity) && quantity > 0 ? { path: "/receipts", send: { requestId, itemId, quantity } } : null,
    ),
    "POST /api/bff/linen/count": linen(({ requestId, draftId = null, state, blind, submit, lines }) => {
      if (!UUID.test(requestId) || !optionalId(draftId) || !text(state, 60) || typeof blind !== "boolean" || typeof submit !== "boolean" || !list(lines, 200))
        return null;
      if (!lines.every((l) => l && UUID.test(l.itemId) && whole(l.expected) && (l.counted === null || whole(l.counted)))) return null;
      return {
        path: "/counts",
        send: { requestId, draftId, state, blind, submit, lines: lines.map(({ itemId, expected, counted }) => ({ itemId, expected, counted })) },
      };
    }),
    "POST /api/bff/linen/count-discard": linenDelete(({ id }) => (UUID.test(id) ? { path: `/counts/${id}`, send: {} } : null)),
    "POST /api/bff/linen/move": linen(({ requestId, itemId, from, to, quantity, reference = "", reason = "" }) =>
      UUID.test(requestId) &&
      UUID.test(itemId) &&
      text(from, 60) &&
      text(to, 60) &&
      whole(quantity) &&
      quantity > 0 &&
      optionalText(reference, 60) &&
      optionalText(reason, 180)
        ? { path: "/moves", send: { requestId, itemId, from, to, quantity, reference, reason } }
        : null,
    ),
  };

  const RECIPES = "/api/v1/workflows/stock/recipes";

  /** A new recipe or a change to one. The core API decides who may, and keeps it off until someone else activates it. */
  async function saveRecipe(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id = null, name, kind, departmentId = null, outputItemId = null, lines } = (await body(req, 16_384)) ?? {};
    if (!text(name, 200) || !["menu", "kit"].includes(kind) || ![id, departmentId, outputItemId].every((v) => v === null || UUID.test(v))) throw unreadable();
    const amount = (n: unknown) => Number.isInteger(n) && (n as number) > 0 && (n as number) <= 1_000_000;
    if (!Array.isArray(lines) || !lines.length || lines.length > 50 || !lines.every((l) => l && UUID.test(l.itemId) && amount(l.quantity))) throw unreadable();
    const recipe = { name, kind, departmentId, outputItemId, lines: lines.map(({ itemId, quantity }) => ({ itemId, quantity })) };
    await asUser(req, res, id ? `${RECIPES}/${id}` : RECIPES, recipe, id ? "PUT" : "POST");
    return { saved: true };
  }

  async function activateRecipe(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id, active } = (await body(req)) ?? {};
    if (!UUID.test(id) || typeof active !== "boolean") throw unreadable();
    await asUser(req, res, `${RECIPES}/${id}/active?value=${active}`, {});
    return { active };
  }

  /** Sales of a dish, or kits assembled. */
  async function useRecipe(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id, requestId, count, fromLocationId = null, toLocationId = null, reference = "" } = (await body(req)) ?? {};
    if (!UUID.test(id) || !UUID.test(requestId) || !Number.isInteger(count) || count < 1 || count > 10_000) throw unreadable();
    if (![fromLocationId, toLocationId].every((v) => v === null || UUID.test(v)) || typeof reference !== "string" || reference.length > 60) throw unreadable();
    await asUser(req, res, `${RECIPES}/${id}/use`, { requestId, count, fromLocationId, toLocationId, reference });
    return { recorded: true };
  }

  /** A count of one store, kept as a draft or submitted. The core API compares it with its own figures. */
  async function count(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { requestId, draftId = null, locationId, blind, partial, submit, lines } = (await body(req, 65_536)) ?? {};
    const figure = (n: unknown) => Number.isInteger(n) && Math.abs(n as number) <= 100_000_000;
    if (!UUID.test(requestId) || !UUID.test(locationId) || (draftId !== null && !UUID.test(draftId))) throw unreadable();
    if (![blind, partial, submit].every((flag) => typeof flag === "boolean") || !Array.isArray(lines) || !lines.length || lines.length > 500)
      throw unreadable();
    if (!lines.every((l) => l && UUID.test(l.itemId) && figure(l.expected) && (l.counted === null || (figure(l.counted) && l.counted >= 0))))
      throw unreadable();
    const named = lines.map(({ itemId, expected, counted }) => ({ itemId, expected, counted }));
    await asUser(req, res, "/api/v1/workflows/stock/counts", { requestId, draftId, locationId, blind, partial, submit, lines: named });
    return { saved: true };
  }

  async function discardCount(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { id } = (await body(req)) ?? {};
    if (!UUID.test(id)) throw unreadable();
    await asUser(req, res, "/api/v1/workflows/stock/counts/" + id, {}, "DELETE");
    return { discarded: true };
  }

  /** Asking for a wrong entry to be cancelled. Nothing changes until someone else approves. */
  async function reverse(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const { requestId, movementId, reason } = (await body(req)) ?? {};
    if (!UUID.test(requestId) || !UUID.test(movementId) || !text(reason, 180)) throw unreadable();
    await asUser(req, res, "/api/v1/workflows/stock/reversals", { requestId, movementId, reason });
    return { waiting: true };
  }

  /** Stock used or received. The core API decides whether this person may, and records it once per request id. */
  async function record(req: IncomingMessage, res: ServerResponse) {
    requireOwnPage(req);
    const sent = (await body(req)) ?? {};
    const { kind } = sent;
    const { requestId, itemId, locationId, quantity, reason } = stockLine(sent);
    if (!["USE", "RECEIVE", "TRANSFER", "RETURN"].includes(kind)) throw new Refusal(400, "BAD_REQUEST", "Choose what happened.");
    if (kind === "TRANSFER" && !UUID.test(sent.toLocationId)) throw unreadable();
    const destination = kind === "TRANSFER" ? { toLocationId: sent.toLocationId } : {};
    // Only the named fields go on; anything else in the request is dropped.
    const result = await asUser(req, res, "/api/v1/workflows/stock/record", { requestId, itemId, locationId, kind, quantity, reason, ...destination });
    return { onHand: result.onHand, alreadyRecorded: result.alreadyRecorded, waiting: !!result.waiting };
  }

  const routes: Record<string, (req: IncomingMessage, res: ServerResponse) => Promise<unknown>> = {
    "GET /api/bff/health": async () => ({ ok: true }),
    "POST /api/bff/sign-in": signIn,
    "POST /api/bff/sign-out": signOut,
    "GET /api/bff/workspaces": workspaces,
    "POST /api/bff/switch": switchTo,
    "GET /api/bff/me": async (req, res) => ({
      ...(await asUser(req, res, "/api/v1/workflows/auth/me")),
      // The organisation the person is signed in to, for the top bar of each app.
      organisation: sessionOf(req).workspace?.name ?? sessionOf(req).tenant,
    }),
    "GET /api/bff/workspace": workspace,
    "GET /api/bff/report": report,
    "POST /api/bff/workspace-setup": setUp,
    "GET /api/bff/staff": (req, res) => asUser(req, res, STAFF),
    "POST /api/bff/staff": invite,
    "POST /api/bff/staff/resend": resend,
    "POST /api/bff/staff/access": giveAccess,
    "POST /api/bff/staff/end": endEmployment,
    "POST /api/bff/staff/suspend": suspend,
    "POST /api/bff/staff/change": changeStaff,
    "POST /api/bff/password": setPassword,
    ...frontdeskRoutes({ asUser, body, raw, requireOwnPage, refuse: (status, code, message) => new Refusal(status, code, message) }),
    "POST /api/bff/tickets/rpc": ticketsRpc,
    "POST /api/bff/tickets/upload": ticketsUpload,
    "GET /api/bff/tickets/report-team": ticketsReport("team"),
    "GET /api/bff/tickets/report-member": ticketsReport("member"),
    "POST /api/bff/forgot": forgot,
    "POST /api/bff/verify-email": verifyEmail,
    "GET /api/bff/password-link": passwordLink,
    "POST /api/bff/items": addItem,
    "POST /api/bff/item-update": changeItem,
    "GET /api/bff/pos/menu": (req, res) => asUser(req, res, POS + "/menu"),
    "GET /api/bff/pos/sales": (req, res) => asUser(req, res, POS + "/sales"),
    "POST /api/bff/pos/sales": sell,
    "GET /api/bff/payments": payments,
    "POST /api/bff/payments/save": paymentsAction("save"),
    "POST /api/bff/payments/activate": paymentsAction("activate"),
    "POST /api/bff/payments/test": paymentsAction("test"),
    "POST /api/bff/payments/deactivate": paymentsAction("deactivate"),
    "POST /api/bff/payments/remove": paymentsAction("remove"),
    "GET /api/bff/pos/floor": (req, res) => asUser(req, res, POS + "/floor"),
    "GET /api/bff/pos/tabs": (req, res) => asUser(req, res, POS + "/tabs"),
    "GET /api/bff/pos/tab": tabDetail,
    "GET /api/bff/pos/bill": billView,
    ...Object.fromEntries(Object.keys(BILL).map((name) => [`POST /api/bff/pos/bill/${name}`, billAction(name)])),
    ...Object.fromEntries(Object.keys(TABS).map((name) => [`POST /api/bff/pos/tab/${name}`, tabAction(name)])),
    ...Object.fromEntries(Object.keys(FLOOR).map((name) => [`POST /api/bff/pos/floor/${name}`, floorAction(name)])),
    "GET /api/bff/pos/online-payments": (req, res) => asUser(req, res, POS + "/online-payments"),
    "POST /api/bff/pos/online-payments": onlineStart,
    "GET /api/bff/pos/online-status": onlineStatus,
    "GET /api/bff/pos/online-unclaimed": (req, res) => asUser(req, res, POS + "/online-payments/unclaimed"),
    "GET /api/bff/pos/online-report": onlineReport,
    "POST /api/bff/pos/online-refund": onlineSettle("refund"),
    "POST /api/bff/pos/online-handled": onlineSettle("handled"),
    "GET /api/bff/pos/tills": (req, res) => asUser(req, res, POS + "/tills"),
    "GET /api/bff/pos/stores": (req, res) => asUser(req, res, POS + "/stores"),
    "POST /api/bff/pos/till-store": tillStore,
    "POST /api/bff/pos/till-change": tillChange,
    "GET /api/bff/pos/tax/tills": (req, res) => asUser(req, res, POS + "/tax/tills"),
    "POST /api/bff/pos/tax/till": tillTax,
    "GET /api/bff/pos/sales/search": salesSearch,
    "GET /api/bff/pos/sale": saleOne,
    "POST /api/bff/pos/sale/receipt-text": receiptText,
    "GET /api/bff/pos/rooms": (req, res) => asUser(req, res, POS + "/rooms"),
    "GET /api/bff/pos/cashiers": (req, res) => asUser(req, res, POS + "/cashiers"),
    "POST /api/bff/pos/tills": addTill,
    "GET /api/bff/pos/shift": currentShift,
    "POST /api/bff/pos/shift/open": openShift,
    "POST /api/bff/pos/shift/close": closeShift,
    "POST /api/bff/pos/shift/take-over": takeOver,
    "GET /api/bff/pos/tax": (req, res) => asUser(req, res, POS + "/tax"),
    "POST /api/bff/pos/tax": setTax,
    "GET /api/bff/pos/tax/report": taxReport,
    "GET /api/bff/pos/retail": (req, res) => asUser(req, res, POS + "/retail"),
    "POST /api/bff/pos/retail": setRetail,
    "GET /api/bff/pos/tax/rates": taxRates,
    "POST /api/bff/pos/tax/rate": saveRate,
    "GET /api/bff/pos/tax/groups": taxGroups,
    "POST /api/bff/pos/tax/group": saveGroup,
    "POST /api/bff/pos/undo": undo,
    "GET /api/bff/pos/undo/waiting": (req, res) => asUser(req, res, POS + "/undo/waiting"),
    "GET /api/bff/pos/undo/mine": (req, res) => asUser(req, res, POS + "/undo/mine"),
    "POST /api/bff/pos/decide": decide,
    "GET /api/bff/pos/shifts": (req, res) => asUser(req, res, POS + "/shifts"),
    "POST /api/bff/pos/price": setPrice,
    "POST /api/bff/movements": record,
    "POST /api/bff/reversals": reverse,
    "POST /api/bff/counts": count,
    ...roomRoutes,
    ...equipmentRoutes,
    ...linenRoutes,
    "POST /api/bff/recipes": saveRecipe,
    "POST /api/bff/recipes/active": activateRecipe,
    "POST /api/bff/recipes/use": useRecipe,
    "POST /api/bff/counts/discard": discardCount,
    "POST /api/bff/write-offs": writeOff,
    "POST /api/bff/decisions": decide,
  };

  return async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const reply = (status: number, data: unknown) => {
      res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" });
      res.end(JSON.stringify(data));
    };
    try {
      // Shoply's calls are a family of addresses, not a list of routes.
      if ((req.url ?? "").startsWith("/api/bff/shoply/")) return void (await shoplyProxy(req, res));
      const route = routes[`${req.method} ${(req.url ?? "").split("?")[0]}`];
      if (!route) return reply(404, { code: "NOT_FOUND", message: "No such address." });
      const out = await route(req, res);
      // A route that wrote its own reply (a file) has nothing more to say.
      if (!res.headersSent) reply(200, out);
    } catch (error) {
      if (error instanceof Refusal) return reply(error.status, { code: error.code, message: error.message });
      console.error(error);
      reply(500, { code: "ERROR", message: "Something went wrong." });
    }
  };
}
