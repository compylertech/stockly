// The backend client Ticketly's server functions call, over this BFF's session: same signatures as Ticketly's own
// (backendRequest / backendData / backendFormData / BackendError), so its functions run here unchanged.
import { AsyncLocalStorage } from "node:async_hooks";

/** What one call to a server function runs as: the signed-in person's token and organisation, and where the core API is. */
export interface Caller {
  backendUrl: string;
  /** How the core API is reached (the BFF's own, so a test can stand in for it). */
  fetch: typeof fetch;
  token: string;
  tenantId: string;
  /** Who the signed-in person is: asked of the core API only if a function wants it. */
  user: () => Promise<{ id: string } | undefined>;
}
export const caller = new AsyncLocalStorage<Caller>();

/** Pagination envelope returned by list endpoints (mirrors ApiResponse.PaginationMeta). */
export interface PaginationMeta {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: { code?: string; message?: string; details?: unknown };
  meta?: PaginationMeta;
}

/** Normalized error for any failed backend call. */
export class BackendError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, opts: { status: number; code?: string; details?: unknown }) {
    super(message);
    this.name = "BackendError";
    this.status = opts.status;
    this.code = opts.code ?? "BACKEND_ERROR";
    this.details = opts.details;
  }
}

export type QueryValue = string | number | boolean | undefined | null;

export interface BackendRequest {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** JSON request body (serialized automatically). */
  body?: unknown;
  /** Query-string params; undefined/null entries are skipped. */
  query?: Record<string, QueryValue>;
  /** "session" (default): the signed-in person's token and organisation. "none": no credentials unless passed. */
  auth?: "session" | "none";
  tenantId?: string;
  token?: string;
  signal?: AbortSignal;
}

export interface BackendResult<T> {
  data: T;
  meta?: PaginationMeta;
}

function buildUrl(base: string, path: string, query?: BackendRequest["query"]): string {
  const url = new URL(path.startsWith("/") ? base + path : `${base}/${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function credentials(req: { auth?: "session" | "none"; token?: string; tenantId?: string }) {
  const context = caller.getStore();
  if (!context) throw new BackendError("Not authenticated", { status: 401, code: "UNAUTHENTICATED" });
  let { token, tenantId } = req;
  if ((req.auth ?? "session") === "session") {
    token = token ?? context.token;
    tenantId = tenantId ?? context.tenantId;
  }
  return { backendUrl: context.backendUrl, fetch: context.fetch, token, tenantId };
}

/** Reads a reply: the envelope's data and meta, or the error it carries. */
async function read<T>(res: Response): Promise<BackendResult<T>> {
  const text = await res.text();
  let envelope: ApiEnvelope<T> | undefined;
  let rawData: T | undefined;
  if (text) {
    try {
      const parsed = JSON.parse(text) as ApiEnvelope<T> | T;
      if (parsed && typeof parsed === "object" && ("success" in parsed || "data" in parsed || "error" in parsed || "meta" in parsed)) envelope = parsed as ApiEnvelope<T>;
      else rawData = parsed as T;
    } catch {
      // Non-JSON body (a proxy's error page): shown on failure.
      if (!res.ok) throw new BackendError(text.slice(0, 500) || res.statusText, { status: res.status });
    }
  }
  if (!res.ok || envelope?.success === false) {
    throw new BackendError(envelope?.error?.message ?? res.statusText ?? "Backend request failed", {
      status: res.status,
      code: envelope?.error?.code,
      details: envelope?.error?.details,
    });
  }
  return { data: (envelope ? envelope.data : rawData) as T, meta: envelope?.meta };
}

async function send(path: string, req: BackendRequest, body: BodyInit | undefined, headers: Record<string, string>): Promise<Response> {
  const { backendUrl, fetch, token, tenantId } = credentials(req);
  if (token) headers.authorization = `Bearer ${token}`;
  if (tenantId) headers["x-tenant-id"] = tenantId;
  try {
    return await fetch(buildUrl(backendUrl, path, req.query), { method: req.method ?? "GET", headers, body, signal: req.signal ?? AbortSignal.timeout(20_000) });
  } catch (cause) {
    throw new BackendError("Cannot reach the backend", { status: 502, code: "BACKEND_UNREACHABLE", details: cause instanceof Error ? cause.message : String(cause) });
  }
}

/** Perform a backend call and return the unwrapped `data` plus any pagination `meta`. */
export async function backendRequest<T>(path: string, req: BackendRequest = {}): Promise<BackendResult<T>> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (req.body !== undefined) headers["content-type"] = "application/json";
  return read<T>(await send(path, req, req.body !== undefined ? JSON.stringify(req.body) : undefined, headers));
}

/** Convenience wrapper that returns only the unwrapped `data` payload. */
export async function backendData<T>(path: string, req?: BackendRequest): Promise<T> {
  return (await backendRequest<T>(path, req)).data;
}

/** Multipart variant for endpoints such as media upload. Content-Type is left to fetch, which adds the boundary. */
export async function backendFormData<T>(path: string, formData: FormData, req: Omit<BackendRequest, "body"> = {}): Promise<T> {
  return (await read<T>(await send(path, { ...req, method: req.method ?? "POST" }, formData, { accept: "application/json" }))).data;
}
