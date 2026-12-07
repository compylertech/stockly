import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { backendUrl } from "./backendUrl.ts";
import { createBff } from "./bff.ts";

const env = process.env;
const production = env.NODE_ENV === "production";

if (!env.BACKEND_URL) throw new Error("Set BACKEND_URL to the core API, e.g. http://127.0.0.1:8083");
if (production && (env.SESSION_SECRET?.length ?? 0) < 32) throw new Error("Set SESSION_SECRET to at least 32 random characters");

const port = Number(env.PORT ?? 4500);
const host = env.HOST ?? "127.0.0.1";
const core = backendUrl(env.BACKEND_URL, env.ALLOW_HTTP_BACKEND === "true");

createServer(
  createBff({
    backendUrl: core,
    tenant: env.TENANT ?? "default",
    // In development a new key each start simply signs everyone out.
    secret: env.SESSION_SECRET || randomBytes(32).toString("hex"),
    secureCookie: production,
    sessionHours: Number(env.SESSION_HOURS ?? 12),
    trustProxy: env.TRUST_PROXY === "true",
    publicApiUrl: env.PUBLIC_API_URL || undefined,
  }),
).listen(port, host, () => console.log(`Stockly BFF on http://${host}:${port} → ${core}`));
