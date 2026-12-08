// One Worker serves the whole suite: the built shell and apps from ./dist, and the BFF at /api/bff.
// The BFF is the same code that runs under Node (services/bff-stock); Workers run it through their Node HTTP support.
import { env as bindings } from "cloudflare:workers";
import { httpServerHandler } from "cloudflare:node";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { backendUrl } from "../services/bff-stock/src/backendUrl.ts";
import { createBff } from "../services/bff-stock/src/bff.ts";

type Settings = Record<string, string | undefined> & {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  SIGNIN_LIMITER?: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
};
const settings = bindings as unknown as Settings;
type Handler = { fetch: (request: Request, env: unknown, ctx: ExecutionContext) => Promise<Response> };

let bff: Handler | undefined;
function start(): Handler {
  const production = (settings.NODE_ENV ?? "production") === "production";
  if (!settings.BACKEND_URL) throw new Error("Set BACKEND_URL to the core API");
  // A missing secret must not fall back to a random one: each request may land on a different instance, which would sign everyone out.
  if (production && (settings.SESSION_SECRET?.length ?? 0) < 32) throw new Error("Set the SESSION_SECRET secret to at least 32 random characters");
  createServer(
    createBff({
      backendUrl: backendUrl(settings.BACKEND_URL, settings.ALLOW_HTTP_BACKEND === "true"),
      tenant: settings.TENANT ?? "default",
      secret: settings.SESSION_SECRET || randomBytes(32).toString("hex"),
      secureCookie: production,
      sessionHours: Number(settings.SESSION_HOURS ?? 12),
      trustProxy: true,
      publicApiUrl: settings.PUBLIC_API_URL || undefined,
    }),
  ).listen(8080);
  return httpServerHandler({ port: 8080 }) as unknown as Handler;
}

const refusal = (message: string) => Response.json({ code: "SERVER_UNAVAILABLE", message }, { status: 502 });

export default {
  async fetch(request: Request, _env: unknown, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== "/api/bff" && !url.pathname.startsWith("/api/bff/")) return settings.ASSETS.fetch(request);
    // Anything that takes a password is slowed by caller, in every location at once, before it reaches the BFF.
    if (request.method === "POST" && (url.pathname === "/api/bff/sign-in" || url.pathname === "/api/bff/password") && settings.SIGNIN_LIMITER) {
      const { success } = await settings.SIGNIN_LIMITER.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
      if (!success) return Response.json({ code: "TOO_MANY_ATTEMPTS", message: "Too many attempts. Try again in a few minutes." }, { status: 429 });
    }
    try {
      bff ??= start();
    } catch (error) {
      console.error(error);
      return refusal("The server isn't set up yet. Tell your administrator.");
    }
    // The BFF rate-limits by caller and checks a change comes from its own page: say who and where, whatever the browser sent.
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", url.host);
    headers.set("x-forwarded-for", request.headers.get("cf-connecting-ip") ?? "");
    return bff.fetch(new Request(request, { headers }), settings, ctx);
  },
};
