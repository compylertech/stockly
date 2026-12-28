// The BFF against a stand-in core API.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createBff, type Config } from "../src/bff.ts";
import { backendUrl } from "../src/backendUrl.ts";
import { cookie, open, seal } from "../src/session.ts";

const secret = "test-secret-test-secret-test-secret";
let server: Server;
let base: string;
let calls: { path: string; search: string; token?: string; tenant?: string }[];
let accessGood: string;
let recorded: Record<string, unknown>[];
let clock: number;
let coreFault = 0;
/** What each sign-in asked the core API for. */
let logins: { rememberMe?: boolean }[] = [];
let ticketsOnly = false;
let ticketsFault = 0;
let hotelModules: string[] | null = null;
/** What the store admin's calls looked like when they reached the stand-in core API. */
let seen: { method: string; path: string; search: string; tenant?: string; token?: string; type?: string; size: number; json: unknown }[] = [];

const core: typeof fetch = async (input, init) => {
  const path = new URL(String(input)).pathname;
  const search = new URL(String(input)).search;
  const headers = init?.headers as Record<string, string>;
  const token = headers.authorization?.slice(7);
  const sent = typeof init?.body === "string" ? JSON.parse(init.body) : {};
  calls.push({ path, search, token, tenant: headers["x-tenant-id"] });
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  const ok = (data: unknown) => json(200, { success: true, data });
  const fail = (status: number, code: string) => json(status, { success: false, error: { code, message: "internal detail" } });
  if (path.endsWith("/auth/lookup")) {
    const codes = sent.email.startsWith("ama") ? ["hotel", "depot"] : sent.email.startsWith("new") ? [] : ["hotel"];
    return ok({ tenants: codes.map((tenantCode) => ({ tenantCode, tenantName: tenantCode.toUpperCase(), tenantId: "t", firstName: "X" })) });
  }
  if (path.endsWith("/auth/login") && logins.push({ rememberMe: sent.rememberMe }))
    return sent.password === "right" || sent.password === "auditor" || (sent.password === "depotonly" && headers["x-tenant-id"] === "depot")
      ? ok({
          accessToken: sent.email.startsWith("plain") ? "AP" : sent.password === "auditor" ? "A9" : "A1",
          refreshToken: headers["x-tenant-id"] === "depot" ? "R-depot" : "R1",
          expiresIn: 3600,
        })
      : fail(401, sent.password === "locked" ? "ACCOUNT_LOCKED" : "BAD_CREDENTIALS");
  if (path.endsWith("/credentials/verify-email")) return search.includes("token=good") ? ok({ verified: true }) : search.includes("token=boom") ? fail(400, "BAD") : search.includes("token=down") ? json(503, {}) : ok({ verified: false });
  if (path.endsWith("/credentials/forgot-password")) return ok({ resetTokenSent: true });
  if (path.endsWith("/credentials/reset-password") && init?.method === "GET") return ok({ valid: search.includes("token=good") });
  if (path.endsWith("/credentials/reset-password")) return recorded.push(sent), sent.resetToken === "good" ? ok(null) : fail(400, "INVALID_TOKEN");
  if (path.endsWith("/auth/refresh"))
    return sent.refreshToken === "R1" || sent.refreshToken === "R-depot"
      ? ok({ accessToken: (accessGood = "A2"), expiresIn: 3600 })
      : fail(401, "TOKEN_REVOKED");
  if (path.endsWith("/auth/logout")) return ok(null);
  if (token !== accessGood && token !== "AP") return fail(401, "UNAUTHORIZED");
  if (path.startsWith("/api/v1/admin/storefront/") || path.startsWith("/api/v1/storefront/")) {
    const body = init?.body;
    seen.push({ method: init?.method ?? "GET", path, search, tenant: headers["x-tenant-id"], token, type: headers["content-type"], size: body instanceof Uint8Array ? body.length : 0, json: body instanceof Uint8Array && String(headers["content-type"]).includes("json") ? JSON.parse(new TextDecoder().decode(body)) : sent });
    if (path.endsWith("/boom")) return json(400, { success: false, error: { code: "BAD", message: "Say it as the core API does." } });
    if (path.endsWith("/export")) return new Response("sku\nA1\n", { status: 200, headers: { "content-type": "text/csv", "content-disposition": 'attachment; filename="stock.csv"' } });
    return ok({ seen: path });
  }
  if (coreFault && path.endsWith("/pos/rooms")) return json(coreFault, { success: false, error: { code: "INTERNAL_ERROR", message: "stack trace here" } });
  if (path.endsWith("/workspace/stockly")) {
    if (init?.method !== "POST")
      return ok({
        name: headers["x-tenant-id"] === "depot" ? "The Depot" : "The Hotel",
        template: headers["x-tenant-id"] === "depot" ? "warehouse" : "hospitality",
      });
    recorded.push(sent);
    return sent.name === "Taken" ? fail(400, "ALREADY_SET_UP") : new Response(null, { status: 204 });
  }
  if (path.includes("/stockly/staff/1111")) return recorded.push(sent), new Response(null, { status: 204 });
  if (path.endsWith("/stockly/staff/access")) return recorded.push(sent), ok({ userId: "u2" });
  if (path.includes("/employment-profiles/")) return recorded.push({ method: init?.method, ...sent }), ok({});
  if (path.endsWith("/stockly/staff")) {
    recorded.push(sent);
    return sent.email === "taken@example.invalid" ? fail(400, "EMAIL_IN_USE") : ok({ userId: "u2" });
  }
  if (path.includes("/inventory/items")) return recorded.push({ method: init?.method, ...sent }), ok({ id: "i" });
  if (path.endsWith("/auth/me"))
    return ok({
      userId: "u1",
      name: "Esi",
      roles: hotelModules?.includes("SHOPLY") && headers["x-tenant-id"] === "hotel" && token !== "AP" ? ["ADMIN"] : token === "AP" ? ["AUTH_REGULAR_USER"] : headers["x-tenant-id"] === "depot" ? ["STOCKLY_SUP"] : ["STOCKLY_KITCHEN"],
      roleLabels: token === "AP" ? ["Regular user"] : headers["x-tenant-id"] === "depot" ? ["Supervisor"] : ["Kitchen cook"],
      permissions: token === "A9" ? ["INVENTORY_WRITEOFF_REQUEST", "AUDIT_EVENT_READ"] : ["INVENTORY_WRITEOFF_REQUEST"],
      // The organisation's parts of the suite: the depot has only tickets here when asked to, as one not set up has none named.
      modules: headers["x-tenant-id"] === "depot" && ticketsOnly ? ["TICKETING"] : headers["x-tenant-id"] === "hotel" && hotelModules ? hotelModules : null,
    });
  if (path.endsWith("/stock/snapshot"))
    return token === "A1" || token === "A9" ? ok({ items: [{ sku: "R" }], movements: [], movementsTotal: 7 }) : fail(403, "ACCESS_DENIED");
  if (path === "/api/v1/audit") {
    // 450 entries in the range, served 200 at a time.
    const page = Number(new URLSearchParams(search).get("page") ?? 0);
    const left = Math.max(0, Math.min(200, 450 - page * 200));
    return json(200, { content: Array.from({ length: left }, (_, i) => ({ id: `e${page}-${i}` })), totalElements: 450 });
  }
  if (path.endsWith("/stock/write-offs")) return recorded.push(sent), ok({ approvalId: "a1" });
  if (path.endsWith("/write-offs/mine") || path.endsWith("/write-offs/waiting")) return ok([{ id: "a1" }]);
  if (path.endsWith("/approve")) return recorded.push(sent), fail(400, "OWN_REQUEST");
  if (path.endsWith("/reject")) return recorded.push(sent), ok({});
  if (path.includes("/workflows/equipment") || path.includes("/workflows/linen")) {
    if (init?.method === "GET") return ok({ assets: [], counts: [], states: [], types: [], items: [], events: [] });
    recorded.push({ method: init?.method, url: path, ...sent });
    return new Response(null, { status: 204 });
  }
  if (path === "/api/v1/tax-configurations" || path.startsWith("/api/v1/tax-configurations/")) {
    if (init?.method === "GET")
      return ok({
        content: [
          {
            id: "r1",
            code: "VAT",
            name: "VAT",
            taxType: "VAT",
            country: "GH",
            rate: 15,
            compound: true,
            priority: 4,
            effectiveFrom: "2026-01-01",
            effectiveTo: null,
            status: "ACTIVE",
            secret: "x",
          },
        ],
      });
    recorded.push({ method: init?.method, url: path, ...sent });
    return sent.name === "Taken" ? fail(409, "DUPLICATE_RESOURCE") : ok({ id: "r2" });
  }
  if (path === "/api/v1/tax-groups" || path.startsWith("/api/v1/tax-groups/")) {
    if (init?.method === "GET")
      return ok({ content: [{ id: "g1", code: "GH", name: "Ghana", active: true, taxConfigurations: [{ id: "r1", name: "VAT", code: "VAT" }] }] });
    recorded.push({ method: init?.method, url: path, ...(Array.isArray(sent) ? { ids: sent } : sent) });
    return ok({ id: "g2" });
  }
  if (path.endsWith("/media/upload")) return seen.push({ method: init?.method ?? "GET", path, search, tenant: headers["x-tenant-id"], token, type: headers["content-type"], size: init?.body instanceof Uint8Array ? init.body.length : 0, json: {} }), ok({ id: "med1", publicId: "pub1", originalFileName: "photo.png", displayName: "photo.png", secureUrl: "https://files.example/photo.png", thumbnailUrl: null, fileSize: 4 });
  if (path.endsWith("/api/v1/ticket-attachments")) return recorded.push(sent), ok({ id: "att1", ticketId: sent.ticketId, fileName: sent.fileName });
  if (path.endsWith("/performance-report")) return init?.method === "GET" && ticketsFault ? json(ticketsFault, { success: false, error: { code: "X", message: "No report." } }) : new Response(new Uint8Array([80, 75, 3, 4]), { status: 200, headers: { "content-disposition": 'attachment; filename="team.xlsx"' } });
  if (path.endsWith("/api/v1/roles/active")) return ticketsFault ? json(ticketsFault, { success: false, error: { code: ticketsFault === 403 ? "MODULE_NOT_ENABLED" : "X", message: ticketsFault === 403 ? "This organisation doesn't have that part of the suite." : "Ticket 7 has moved on." } }) : ok([{ id: "r1", name: "TICKET_AGENT", alias: "Agent", active: true }]);
  if (path.includes("/crm/organizations/")) return ok({ id: path.split("/").pop(), name: "Acme Bank" });
  if (path.includes("/workflows/pos/online-payments")) {
    if (init?.method === "GET" && path.endsWith("/unclaimed")) return ok([{ reference: "POS-C" + "a".repeat(32), amount: 20, state: "UNCLAIMED" }]);
    if (init?.method === "GET" && path.includes("/report")) return ok({ rows: [], totals: { started: 0 } });
    if (init?.method === "GET") return ok(path.endsWith("online-payments") ? { enabled: true } : { reference: path.split("/").pop(), status: "waiting", amount: null });
    recorded.push({ method: init?.method, url: path, ...sent });
    return ok({ reference: "POS-C" + "a".repeat(32), url: "https://checkout.paystack.com/abc" });
  }
  if (path.includes("/workflows/pos/retail")) {
    if (init?.method === "GET") return ok([{ itemId: "i1", name: "Bottled water", selling: false, price: null }]);
    recorded.push({ method: init?.method, url: path, ...sent });
    return sent.price === 0.5 ? fail(400, "PRICE_REQUIRED") : new Response(null, { status: 204 });
  }
  if (path.endsWith("/workflows/pos/tax/snapshot")) return new Response(null, { status: 204 });
  if (path.includes("/workflows/pos/tax")) {
    if (init?.method === "GET")
      return ok(path.includes("/report") ? { sales: 0, taxes: [] } : { group: "GH", groups: [{ code: "GH", name: "Ghana", taxes: [] }] });
    recorded.push({ method: init?.method, url: path, ...sent });
    return sent.group === "empty" ? fail(400, "TAX_GROUP_EMPTY") : new Response(null, { status: 204 });
  }
  if (path.includes("/admin/payment-providers/paystack")) {
    if (init?.method === "GET") return ok({ keysInUse: "PLATFORM", activeMode: null, credentials: [] });
    recorded.push({ method: init?.method, url: path, ...sent });
    return ok({ keysInUse: "TENANT", activeMode: "TEST", credentials: [] });
  }
  if (path.includes("/workflows/pos/floor") || path.endsWith("/workflows/pos/tabs") || path.includes("/workflows/pos/tabs/")) {
    if (init?.method === "GET") return ok(path.endsWith("/bill") ? { tabId: "tab1", shares: [] } : path.includes("/tabs") ? (path.endsWith("/tabs") ? [] : { id: "tab1", lines: [] }) : { areas: [], kpis: {} });
    recorded.push({ method: init?.method, url: path, ...sent });
    return path.includes("/tabs") && !path.includes("/cancel") ? ok({ id: "tab1", number: "T7-0001" }) : new Response(null, { status: 204 });
  }
  if (path.includes("/workflows/pos/undo")) {
    if (init?.method === "GET") return ok([{ id: "a1", number: "R1", kind: "VOID" }]);
    recorded.push({ method: init?.method, url: path, ...sent });
    return sent.reason === "taken" ? fail(400, "ALREADY_ASKED") : ok({ approvalId: "a1" });
  }
  if (path.includes("/workflows/pos/shifts") || path.includes("/workflows/pos/tills")) {
    if (init?.method === "GET") return path.endsWith("/current") ? new Response(null, { status: 204 }) : ok([{ id: "t1", name: "Bar" }]);
    recorded.push({ method: init?.method, url: path, ...sent });
    return sent.countedCash === 1 ? fail(400, "NOTE_REQUIRED") : path.includes("/tills") ? new Response(null, { status: 204 }) : ok({ id: "s1", till: "Bar" });
  }
  if (path.includes("/workflows/pos")) {
    if (init?.method === "GET") return ok(path.endsWith("/menu") ? [{ id: "d1", name: "Jollof", department: "Kitchen", price: 45 }] : []);
    recorded.push({ method: init?.method, url: path, ...sent });
    return path.includes("/prices/")
      ? new Response(null, { status: 204 })
      : sent.payments?.[0]?.amount === 1
        ? fail(400, "PAYMENT_SHORT")
        : ok({ number: "R1" });
  }
  if (path.endsWith("/workspace/stockly/rules")) return recorded.push({ method: init?.method, url: path, ...sent }), new Response(null, { status: 204 });
  if (path.includes("/workspace/stockly/roles")) {
    if (init?.method === "GET") return ok([{ key: "kitchen", label: "Kitchen", abilities: ["stock.use"], people: 1 }]);
    if (init?.method === "DELETE" && path.endsWith("/busy")) return fail(400, "ROLE_IN_USE");
    return recorded.push({ method: init?.method, url: path, ...sent }), ok({ key: "x" });
  }
  if (path.endsWith("/workspace/stockly/lists/remove") && sent.value === "kg") return fail(400, "IN_USE");
  if ((/\/workspace\/stockly\/(departments|stores|lists\/rename|lists\/remove)(\/|$)/.test(path) && init?.method !== "POST") || path.includes("/lists/"))
    return recorded.push({ method: init?.method, url: path, ...sent }), new Response(null, { status: 204 });
  if (path.endsWith("/workspace/stockly/departments") && sent.name === "Kitchen") return fail(400, "ALREADY_EXISTS");
  if (/\/workspace\/stockly\/(lists|departments|stores)$/.test(path))
    return recorded.push({ method: init?.method, url: path, ...sent }), new Response(null, { status: 204 });
  if (path.endsWith("/workspace/stockly/profile")) return recorded.push({ method: init?.method, url: path, ...sent }), new Response(null, { status: 204 });
  if (path.includes("/workflows/rooms")) {
    if (init?.method === "GET") return ok({ spaces: [], inspections: [], issues: [], managers: [] });
    recorded.push({ url: path, ...sent });
    return new Response(null, { status: 204 });
  }
  if (path.includes("/stock/recipes")) {
    if (init?.method === "GET") return ok([{ id: "r1" }]);
    recorded.push({ method: init?.method, url: path, ...sent });
    return ok({ recipeId: "r1" });
  }
  if (path.includes("/stock/counts")) {
    if (init?.method === "GET") return ok([{ id: "c1" }]);
    recorded.push({ method: init?.method, ...sent });
    return ok({ countId: "c1" });
  }
  if (path.endsWith("/stock/reversals")) return recorded.push(sent), ok({ approvalId: "a2" });
  if (path.endsWith("/stock/record")) {
    recorded.push(sent);
    return sent.quantity > 3 ? fail(400, "INSUFFICIENT_STOCK") : ok({ movementId: "m1", onHand: 3 - sent.quantity, alreadyRecorded: false });
  }
  return ok([{ itemId: "i", locationId: "l", itemSku: "R", itemName: "Rice", locationName: "Store", onHand: 3, available: 3, lotUnitCost: 9 }]);
  return fail(404, "NOT_FOUND");
};

const config: Config = { backendUrl: "http://core", tenant: "hotel", secret, secureCookie: true, sessionHours: 12, trustProxy: false };

beforeEach(async () => {
  calls = [];
  logins = [];
  recorded = [];
  accessGood = "A1";
  clock = Date.now();
  server = createServer(createBff(config, core, () => clock));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => new Promise((resolve) => server.close(resolve)));

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(base + path, { method: "POST", headers: { "content-type": "application/json", origin: base, ...headers }, body: JSON.stringify(body) });
const signIn = (password = "right") => post("/api/bff/sign-in", { email: "esi@example.invalid", password });
const cookieOf = (response: Response) => response.headers.get("set-cookie")!.split(";")[0];

describe("keep me signed in", () => {
  const maxAge = (response: Response) => Number(/Max-Age=(\d+)/.exec(response.headers.get("set-cookie") ?? "")?.[1]);

  it("keeps the session for the hours the server is set to, unless the person asks for longer", async () => {
    const usual = await signIn();
    expect(maxAge(usual)).toBe(12 * 3600);
    expect(logins.at(-1)).toEqual({ rememberMe: undefined });
    const kept = await post("/api/bff/sign-in", { email: "esi@example.invalid", password: "right", remember: true });
    expect(kept.status).toBe(200);
    // Thirty days, and the core API is told, so its own refresh token lasts as long.
    expect(maxAge(kept)).toBe(30 * 24 * 3600);
    expect(logins.at(-1)).toEqual({ rememberMe: true });
    // Only a true or false is taken.
    expect((await post("/api/bff/sign-in", { email: "esi@example.invalid", password: "right", remember: "yes" })).status).toBe(400);
  });
});

describe("sign-in", () => {
  it("keeps the tokens in a sealed, script-proof cookie", async () => {
    const response = await signIn();
    expect(response.status).toBe(200);
    const header = response.headers.get("set-cookie")!;
    expect(header).toMatch(/HttpOnly/);
    expect(header).toMatch(/SameSite=Strict/);
    expect(header).toMatch(/Secure/);
    // Sealed: neither the cookie nor its decoded bytes show what is inside.
    expect(Buffer.from(cookieOf(response).split("=")[1], "base64url").toString("latin1")).not.toMatch(/access|refresh|tenant/);
    expect(await response.text()).not.toMatch(/A1|R1/);
    expect(calls[0]).toMatchObject({ path: "/api/v1/platform/auth/lookup", tenant: undefined });
    expect(calls[1]).toMatchObject({ path: "/api/v1/auth/login", tenant: "hotel" });
  });

  it("verifies the password everywhere, offers only the workspaces the person belongs to with their role, and signs in to the one chosen", async () => {
    const asked = await post("/api/bff/sign-in", { email: "ama@example.invalid", password: "right" });
    expect(await asked.json()).toEqual({
      choose: [
        { code: "hotel", name: "The Hotel", template: "hospitality", role: "Kitchen cook" },
        { code: "depot", name: "The Depot", template: "warehouse", role: "Supervisor" },
      ],
    });
    // Nobody is signed in yet, but the password was tried in both, so a wrong one is refused before anything is shown.
    expect(asked.headers.get("set-cookie")).toBeNull();
    expect(
      calls
        .filter((c) => c.path === "/api/v1/auth/login")
        .map((c) => c.tenant)
        .sort(),
    ).toEqual(["depot", "hotel"]);

    const chosen = await post("/api/bff/sign-in", { email: "ama@example.invalid", password: "right", organisation: "depot" });
    const signedIn = await chosen.json();
    expect(signedIn.workspaces).toEqual([
      { code: "depot", name: "The Depot", template: "warehouse", role: "Supervisor", active: true },
      { code: "hotel", name: "The Hotel", template: "hospitality", role: "Kitchen cook", active: false },
    ]);
    // The other one's means of opening is in the sealed cookie, never in what the page is told.
    expect(JSON.stringify(signedIn)).not.toMatch(/R-hotel|R-depot|refresh/);
    const jar = cookieOf(chosen);
    const workspace = await (await fetch(base + "/api/bff/workspace", { headers: { cookie: jar } })).json();
    expect(workspace).toMatchObject({ organisation: "depot", settings: { name: "The Depot" } });

    const other = await post("/api/bff/sign-in", { email: "ama@example.invalid", password: "right", organisation: "default" });
    expect(other.status).toBe(401);
  });

  it("shows a wrong password nothing, and a person who belongs nowhere an empty list", async () => {
    const wrong = await post("/api/bff/sign-in", { email: "ama@example.invalid", password: "wrong" });
    expect([wrong.status, (await wrong.json()).code]).toEqual([401, "BAD_CREDENTIALS"]);
    expect(wrong.headers.get("set-cookie")).toBeNull();

    const nowhere = await post("/api/bff/sign-in", { email: "plain@example.invalid", password: "right" });
    expect(await nowhere.json()).toEqual({ choose: [] });
    expect(nowhere.headers.get("set-cookie")).toBeNull();
  });

  it("goes straight in when the password works in one workspace only, and so offers no other", async () => {
    const only = await post("/api/bff/sign-in", { email: "ama@example.invalid", password: "depotonly" });
    const body = await only.json();
    expect(body.workspaces).toEqual([{ code: "depot", name: "The Depot", template: "warehouse", role: "Supervisor", active: true }]);
    expect(only.headers.get("set-cookie")).not.toBeNull();
  });

  it("lists the person's workspaces and switches between them without asking for the password again", async () => {
    const signedIn = await post("/api/bff/sign-in", { email: "ama@example.invalid", password: "right", organisation: "depot" });
    const jar = cookieOf(signedIn);
    const listed = await (await fetch(base + "/api/bff/workspaces", { headers: { cookie: jar, origin: base } })).json();
    expect(listed.active).toBe("depot");
    expect(listed.workspaces.map((w: any) => [w.code, w.active])).toEqual([
      ["depot", true],
      ["hotel", false],
    ]);

    const before = calls.length;
    const moved = await post("/api/bff/switch", { organisation: "hotel" }, { cookie: jar });
    const body = await moved.json();
    expect(moved.status).toBe(200);
    expect(body.workspaces.map((w: any) => [w.code, w.active])).toEqual([
      ["hotel", true],
      ["depot", false],
    ]);
    // No password was sent: the other workspace's refresh token was used.
    expect(calls.slice(before).map((c) => c.path)).toContain("/api/v1/auth/refresh");
    expect(calls.slice(before).map((c) => c.path)).not.toContain("/api/v1/auth/login");
    const there = await (await fetch(base + "/api/bff/workspace", { headers: { cookie: cookieOf(moved) } })).json();
    expect(there).toMatchObject({ organisation: "hotel", settings: { name: "The Hotel" } });

    // Back again: what was left became one of the others.
    const back = await post("/api/bff/switch", { organisation: "depot" }, { cookie: cookieOf(moved) });
    expect(back.status).toBe(200);
    // Choosing the one already open just opens it again.
    const same = await post("/api/bff/switch", { organisation: "depot" }, { cookie: cookieOf(back) });
    expect(same.status).toBe(200);
    expect((await same.json()).workspaces.map((w: any) => [w.code, w.active])).toEqual([
      ["depot", true],
      ["hotel", false],
    ]);
    expect((await post("/api/bff/switch", { organisation: "nowhere" }, { cookie: cookieOf(back) })).status).toBe(409);
    expect((await post("/api/bff/switch", { organisation: "hotel" }, { cookie: "stk_session=forged" })).status).toBe(401);
    expect((await post("/api/bff/switch", { organisation: "hotel" }, { cookie: cookieOf(moved), origin: "http://evil.example" })).status).toBe(403);
  });

  it("uses the configured organisation for someone the directory doesn't list", async () => {
    await post("/api/bff/sign-in", { email: "new@example.invalid", password: "right" });
    expect(calls[1].tenant).toBe("hotel");
  });

  it("passes on why it was refused, and nothing more", async () => {
    const wrong = await signIn("nope");
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual({ code: "BAD_CREDENTIALS", message: "Wrong email or password." });
    expect(wrong.headers.get("set-cookie")).toBeNull();
    expect((await (await signIn("locked")).json()).code).toBe("ACCOUNT_LOCKED");
  });

  it("stops one address after ten failures", async () => {
    for (let i = 0; i < 10; i++) await signIn("nope");
    expect((await signIn()).status).toBe(429);
    clock += 16 * 60_000;
    expect((await signIn()).status).toBe(200);
  });

  it("refuses requests from another site or from a plain form", async () => {
    expect((await post("/api/bff/sign-in", {}, { origin: "http://evil.example" })).status).toBe(403);
    expect((await post("/api/bff/sign-in", {}, { "content-type": "text/plain" })).status).toBe(415);
    expect(calls).toHaveLength(0);
  });
});

describe("a session", () => {
  it("opens a workspace as the signed-in person, asking only for what they may see", async () => {
    const jar = cookieOf(await signIn());
    const workspace = await (await fetch(base + "/api/bff/workspace", { headers: { cookie: jar } })).json();
    expect(workspace).toMatchObject({ me: { name: "Esi" }, items: [{ sku: "R" }], waiting: [], mine: [{ id: "a1" }] });
    expect(calls.map((c) => c.path)).not.toContain("/api/v1/workflows/stock/write-offs/waiting");
    expect(calls.map((c) => c.path)).not.toContain("/api/v1/audit");
    expect(calls.at(-1)).toMatchObject({ token: "A1", tenant: "hotel" });
  });

  it("asks the core for a stretch of history, and reads the audit trail through it page by page", async () => {
    // Someone who may read the audit trail.
    accessGood = "A9";
    const jar = cookieOf(await signIn("auditor"));
    const get = (query: string) => fetch(base + "/api/bff/workspace" + query, { headers: { cookie: jar } });
    const plain = await (await get("")).json();
    expect(plain).toMatchObject({ movementsTotal: 7 });
    expect(calls.filter((c) => c.path === "/api/v1/workflows/stock/snapshot").at(-1)!.search).toBe("");

    const range = "?from=2026-11-01T00:00:00.000Z&to=2026-12-01T00:00:00.000Z&limit=5000&junk=1";
    expect((await get(range)).status).toBe(200);
    expect(calls.filter((c) => c.path === "/api/v1/workflows/stock/snapshot").at(-1)!.search).toBe(
      "?from=2026-11-01T00%3A00%3A00.000Z&to=2026-12-01T00%3A00%3A00.000Z&limit=5000",
    );
    // The audit trail is read page by page through the same stretch, up to its total: 200 + 200 + 50.
    const audit = calls.filter((c) => c.path === "/api/v1/audit").slice(-3);
    expect(audit.map((c) => new URLSearchParams(c.search).get("page"))).toEqual(["0", "1", "2"]);
    expect(audit[0].search).toContain("from=2026-11-01T00%3A00%3A00.000Z");
    const body = await (await get(range)).json();
    expect(body.audit).toHaveLength(450);
    expect(body.auditTotal).toBe(450);
    // Without a range, only the newest page is read.
    calls.length = 0;
    expect((await (await get("")).json()).audit).toHaveLength(200);
    expect(calls.filter((c) => c.path === "/api/v1/audit")).toHaveLength(1);
    for (const bad of ["?from=yesterday", "?limit=0", "?limit=50001", "?limit=abc", "?to=2026-12-01"]) {
      expect((await get(bad)).status, bad).toBe(400);
    }
    const backwards = await get("?from=2026-12-01T00:00:00.000Z&to=2026-11-01T00:00:00.000Z");
    expect([backwards.status, (await backwards.json()).code]).toEqual([400, "BAD_RANGE"]);
  });

  it("sets a workspace up once, passing on only the named fields", async () => {
    const jar = cookieOf(await signIn());
    const wanted = {
      name: "Hotel",
      shortName: "HT",
      template: "hospitality",
      currency: "GHS",
      timezone: "Africa/Accra",
      departments: ["Kitchen"],
      stores: ["Main"],
      roles: [{ key: "mgr", label: "Manager", abilities: ["approval.decide"] }],
    };
    expect(await (await post("/api/bff/workspace-setup", { ...wanted, permissions: ["ADMIN"] }, { cookie: jar })).json()).toEqual({ setUp: true });
    expect(recorded).toEqual([{ ...wanted, linenStates: [] }]);
    const again = await post("/api/bff/workspace-setup", { ...wanted, name: "Taken" }, { cookie: jar });
    expect([again.status, (await again.json()).code]).toEqual([409, "ALREADY_SET_UP"]);
    expect((await post("/api/bff/workspace-setup", { ...wanted, stores: [] }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/workspace-setup", wanted, { cookie: jar, origin: "http://evil.example" })).status).toBe(403);
  });

  const uuid = "11111111-2222-3333-4444-555555555555";

  it("adds staff with only a Stockly role key, never other fields", async () => {
    const jar = cookieOf(await signIn());
    const person = {
      firstName: "Yaa",
      lastName: "Test",
      email: "yaa@example.invalid",
      roleKey: "store",
      departmentId: null,
      jobTitle: null,
      hireDate: "2026-12-01",
      managerUserId: uuid,
      storeIds: [uuid],
    };
    expect((await post("/api/bff/staff", { ...person, roleIds: ["x"], permissions: ["ADMIN"] }, { cookie: jar })).status).toBe(200);
    expect(recorded).toEqual([person]);
    const taken = await post("/api/bff/staff", { ...person, email: "taken@example.invalid" }, { cookie: jar });
    expect([taken.status, (await taken.json()).code]).toEqual([409, "EMAIL_IN_USE"]);
    expect((await post("/api/bff/staff", { ...person, storeIds: ["../x"] }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/staff", person)).status).toBe(401);
  });

  it("saves a catalogue item in the core API's shape, with PUT for a change", async () => {
    const jar = cookieOf(await signIn());
    const item = { name: "Rice", departmentId: uuid, unit: "kg", factor: 1000, reorder: 5, cost: 14, home: uuid };
    await post("/api/bff/items", { ...item, sku: "R-1", productId: "x" }, { cookie: jar });
    await post("/api/bff/item-update", { ...item, id: uuid, sku: "CHANGED" }, { cookie: jar });
    // `track` is always sent, so saving an item's details can never switch tracking off by leaving it out.
    const metadata = { unit: "kg", factor: 1000, reorder: 5, cost: 14, home: uuid, track: false };
    expect(recorded).toEqual([
      { method: "POST", sku: "R-1", active: true, name: "Rice", departmentId: uuid, metadata },
      { method: "PUT", name: "Rice", departmentId: uuid, metadata },
    ]);
    expect((await post("/api/bff/items", { ...item, sku: "R-2", factor: 7 }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/item-update", { ...item, id: "../users" }, { cookie: jar })).status).toBe(400);
  });

  it("saves whether an item is tracked by state, with its size only when it is", async () => {
    const jar = cookieOf(await signIn());
    const item = { name: "Bedsheet", departmentId: uuid, unit: "piece", factor: 1, reorder: 10, cost: 40, home: uuid };
    await post("/api/bff/items", { ...item, sku: "BED-K", track: true, size: " King " }, { cookie: jar });
    await post("/api/bff/items", { ...item, sku: "BED-X", track: false, size: "King" }, { cookie: jar });
    const base = { unit: "piece", factor: 1, reorder: 10, cost: 40, home: uuid };
    expect(recorded.at(-2)).toMatchObject({ sku: "BED-K", metadata: { ...base, track: true, size: "King" } });
    // A size means nothing for an item that isn't tracked, so it is not kept.
    expect(recorded.at(-1)).toMatchObject({ sku: "BED-X", metadata: { ...base, track: false } });
    expect((recorded.at(-1) as any).metadata.size).toBeUndefined();
    expect((await post("/api/bff/items", { ...item, sku: "B", track: "yes" }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/items", { ...item, sku: "B", track: true, size: "x".repeat(61) }, { cookie: jar })).status).toBe(400);
  });

  it("sets a password from a link in that organisation, without a session", async () => {
    const sent = { token: "good", organisation: "hotel", password: "long enough" };
    expect((await post("/api/bff/password", sent)).status).toBe(200);
    expect(calls.at(-1)).toMatchObject({ tenant: "hotel", token: undefined });
    expect(recorded.at(-1)).toEqual({ resetToken: "good", newPassword: "long enough", confirmPassword: "long enough" });
    expect((await (await post("/api/bff/password", { ...sent, token: "old" })).json()).code).toBe("LINK_EXPIRED");
    expect((await post("/api/bff/password", { ...sent, password: "short" })).status).toBe(400);
    expect((await post("/api/bff/password", { ...sent, organisation: "a b" })).status).toBe(400);
    expect((await post("/api/bff/password", sent, { origin: "http://evil.example" })).status).toBe(403);
  });

  it("gives access to an existing account and ends employment through HR, with only those fields", async () => {
    const jar = cookieOf(await signIn());
    const access = { email: "old@example.invalid", roleKey: "store", departmentId: null, storeIds: [uuid], rehire: true };
    expect((await post("/api/bff/staff/access", { ...access, roleIds: ["x"] }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual(access);
    expect((await post("/api/bff/staff/access", { ...access, rehire: "yes" }, { cookie: jar })).status).toBe(400);

    expect((await post("/api/bff/staff/end", { profileId: uuid, reason: " left ", departmentId: "x" }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({
      method: "PUT",
      employmentStatus: "TERMINATED",
      terminationDate: new Date(clock).toISOString().slice(0, 10),
      terminationReason: "left",
    });
    expect(calls.at(-1)?.path).toBe(`/api/v1/hr/employment-profiles/${uuid}`);
    expect((await post("/api/bff/staff/end", { profileId: "../users" }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/staff/end", { profileId: uuid }, { cookie: jar, origin: "http://evil.example" })).status).toBe(403);
  });

  it("suspends and lifts through HR, sending only the status", async () => {
    const jar = cookieOf(await signIn());
    for (const [suspended, employmentStatus] of [
      [true, "SUSPENDED"],
      [false, "ACTIVE"],
    ] as const) {
      expect((await post("/api/bff/staff/suspend", { profileId: uuid, suspended, terminationDate: "x" }, { cookie: jar })).status).toBe(200);
      expect(recorded.at(-1)).toEqual({ method: "PUT", employmentStatus });
    }
    expect((await post("/api/bff/staff/suspend", { profileId: uuid, suspended: "yes" }, { cookie: jar })).status).toBe(400);
  });

  it("changes someone's role and stores, sending only those", async () => {
    const jar = cookieOf(await signIn());
    const change = { userId: uuid, roleKey: "store", departmentId: null, storeIds: [uuid] };
    expect((await post("/api/bff/staff/change", { ...change, roleIds: ["x"] }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ roleKey: "store", departmentId: null, storeIds: [uuid] });
    expect((await post("/api/bff/staff/change", { ...change, userId: "../users" }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/staff/change", { ...change, storeIds: "all" }, { cookie: jar })).status).toBe(400);
  });

  it("passes a transfer's destination only for a transfer, and asks for a reversal", async () => {
    const jar = cookieOf(await signIn());
    const line = { requestId: uuid, itemId: uuid, locationId: uuid, quantity: 1, reason: "" };
    await post("/api/bff/movements", { ...line, kind: "TRANSFER", toLocationId: uuid }, { cookie: jar });
    expect(recorded.at(-1)).toMatchObject({ kind: "TRANSFER", toLocationId: uuid });
    await post("/api/bff/movements", { ...line, kind: "RETURN", toLocationId: uuid }, { cookie: jar });
    expect(recorded.at(-1)).not.toHaveProperty("toLocationId");
    expect((await post("/api/bff/movements", { ...line, kind: "TRANSFER" }, { cookie: jar })).status).toBe(400);

    const asked = { requestId: uuid, movementId: uuid, reason: "typed twice" };
    expect((await post("/api/bff/reversals", { ...asked, status: "APPROVED" }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual(asked);
    expect((await post("/api/bff/reversals", { ...asked, reason: " " }, { cookie: jar })).status).toBe(400);
  });

  it("saves, submits and discards a count with only its own fields", async () => {
    const jar = cookieOf(await signIn());
    const sheet = {
      requestId: uuid,
      draftId: null,
      locationId: uuid,
      blind: true,
      partial: false,
      submit: true,
      lines: [{ itemId: uuid, expected: 5, counted: 4 }],
    };
    expect((await post("/api/bff/counts", { ...sheet, createdBy: "x" }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", ...sheet });
    for (const bad of [
      { lines: [] },
      { lines: [{ itemId: uuid, expected: 1, counted: -1 }] },
      { lines: [{ itemId: "x", expected: 1, counted: 1 }] },
      { submit: "yes" },
    ])
      expect((await post("/api/bff/counts", { ...sheet, ...bad }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/counts/discard", { id: uuid }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "DELETE" });
    expect((await post("/api/bff/counts/discard", { id: "../x" }, { cookie: jar })).status).toBe(400);
  });

  it("saves, activates and uses a recipe with only its own fields", async () => {
    const jar = cookieOf(await signIn());
    const recipe = { name: "Jollof", kind: "menu", departmentId: null, outputItemId: null, lines: [{ itemId: uuid, quantity: 80 }] };
    await post("/api/bff/recipes", { ...recipe, active: true }, { cookie: jar });
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/stock/recipes", ...recipe });
    await post("/api/bff/recipes", { ...recipe, id: uuid }, { cookie: jar });
    expect(recorded.at(-1)).toMatchObject({ method: "PUT", url: `/api/v1/workflows/stock/recipes/${uuid}` });
    expect((await post("/api/bff/recipes", { ...recipe, lines: [{ itemId: uuid, quantity: 0.5 }] }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/recipes/active", { id: uuid, active: "yes" }, { cookie: jar })).status).toBe(400);
    const sale = { requestId: uuid, count: 3, fromLocationId: null, toLocationId: null, reference: "POS-1" };
    expect((await post("/api/bff/recipes/use", { id: uuid, ...sale }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ ...sale, url: `/api/v1/workflows/stock/recipes/${uuid}/use` });
    expect((await post("/api/bff/recipes/use", { id: "../x", ...sale }, { cookie: jar })).status).toBe(400);
  });

  it("passes on room and issue changes with only their own fields", async () => {
    const jar = cookieOf(await signIn());
    const send = (path: string, body: unknown) => post("/api/bff/rooms/" + path, body, { cookie: jar });
    expect((await send("space", { name: "Mira 1", kind: "Guest room", template: "guest-room", createdBy: "x" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ url: "/api/v1/workflows/rooms/spaces", id: null, name: "Mira 1", kind: "Guest room", template: "guest-room" });
    const line = { name: "Kettle", expected: 1, found: 0, working: true, installed: true };
    expect((await send("check", { requestId: uuid, spaceId: uuid, type: "Routine", lines: [line] })).status).toBe(200);
    expect((recorded.at(-1) as any).lines[0]).toEqual({ ...line, intact: true, note: "" });
    expect((await send("issue-progress", { id: uuid, status: "Closed" })).status).toBe(400);
    expect((await send("issue-assign", { id: uuid, userId: "x" })).status).toBe(400);
    expect((await send("supply", { requestId: uuid, spaceId: uuid, lines: [{ itemId: uuid, quantity: 0 }] })).status).toBe(400);
    expect((await send("archive", { id: "../x", archived: true })).status).toBe(400);
    expect((await post("/api/bff/rooms/space", { name: "x", kind: "y", template: "z" }, { cookie: jar, origin: "http://evil.example" })).status).toBe(403);
  });

  it("passes on a settings change with only its own fields, and refuses anything unreadable", async () => {
    const jar = cookieOf(await signIn());
    const send = (body: unknown) => post("/api/bff/settings/profile", body, { cookie: jar });
    const profile = {
      name: "Elysium",
      short: "EH",
      tagline: "",
      currency: "GHS",
      timezone: "Africa/Accra",
      locale: "en-GB",
      labels: { space: "Room" },
      modules: { assets: false },
    };
    expect((await send({ ...profile, extra: "x" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: "/api/v1/workflows/workspace/stockly/profile", ...profile });
    expect((await send({ ...profile, name: "" })).status).toBe(400);
    expect((await send({ ...profile, short: "ABCD" })).status).toBe(400);
    expect((await send({ ...profile, labels: { space: 5 } })).status).toBe(400);
    expect((await send({ ...profile, modules: { assets: "yes" } })).status).toBe(400);
    expect((await post("/api/bff/settings/profile", profile, { cookie: jar, origin: "http://evil.example" })).status).toBe(403);
  });

  it("passes on lists, departments and stores, and refuses what is unreadable", async () => {
    const jar = cookieOf(await signIn());
    const send = (path: string, body: unknown) => post("/api/bff/settings/" + path, body, { cookie: jar });
    const lists = { units: ["kg"], spaceKinds: ["Suite"], assetCategories: [], assetPlaces: ["Workshop"], issueAreas: [] };
    expect((await send("lists", { lists: { ...lists, extra: ["x"] } })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: "/api/v1/workflows/workspace/stockly/lists", ...lists });
    expect((await send("lists", { lists: { ...lists, units: [""] } })).status).toBe(400);
    expect((await send("lists", { lists: { ...lists, issueAreas: undefined } })).status).toBe(400);
    expect((await send("department", { name: "Spa", role: "admin" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/workspace/stockly/departments", name: "Spa" });
    expect((await send("store", { name: "Cellar" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/workspace/stockly/stores", name: "Cellar" });
    expect((await send("store", { name: "" })).status).toBe(400);
    const again = await send("department", { name: "Kitchen" });
    expect([again.status, (await again.json()).code]).toEqual([409, "ALREADY_EXISTS"]);
  });

  it("lists roles, and passes on a new role, its abilities and its removal", async () => {
    const jar = cookieOf(await signIn());
    const send = (path: string, body: unknown) => post("/api/bff/roles/" + path, body, { cookie: jar });
    const listed = await fetch(base + "/api/bff/roles", { headers: { cookie: jar, origin: base } });
    expect((await listed.json())[0]).toMatchObject({ key: "kitchen", abilities: ["stock.use"] });
    expect((await send("add", { label: "Night auditor", copyFrom: "kitchen", extra: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/workspace/stockly/roles", label: "Night auditor", copyFrom: "kitchen" });
    expect((await send("abilities", { key: "kitchen", abilities: ["stock.use", "stock.receive"] })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({
      method: "PUT",
      url: "/api/v1/workflows/workspace/stockly/roles/kitchen",
      abilities: ["stock.use", "stock.receive"],
    });
    expect((await send("remove", { key: "night-auditor" })).status).toBe(200);
    const busy = await send("remove", { key: "busy" });
    expect([busy.status, (await busy.json()).code]).toEqual([409, "ROLE_IN_USE"]);
    expect((await send("abilities", { key: "../x", abilities: [] })).status).toBe(400);
    expect((await send("abilities", { key: "kitchen", abilities: [5] })).status).toBe(400);
    expect((await send("add", { label: "" })).status).toBe(400);
  });

  it("passes on movement rules with only their own fields, and refuses what is unreadable", async () => {
    const jar = cookieOf(await signIn());
    const send = (rules: unknown) => post("/api/bff/settings/rules", { rules }, { cookie: jar });
    const use = { label: "Kitchen use", reason: true, approval: { above: 5 }, extra: 1 };
    expect((await send({ use, receive: { label: null, reason: false, approval: "always" } })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({
      method: "PUT",
      url: "/api/v1/workflows/workspace/stockly/rules",
      use: { label: "Kitchen use", reason: true, approval: { above: 5 } },
      receive: { label: null, reason: false, approval: "always" },
    });
    expect((await send({ writeOff: { reason: true, approval: null } })).status).toBe(400);
    expect((await send({ use: { reason: "yes", approval: null } })).status).toBe(400);
    expect((await send({ use: { reason: true, approval: { above: 0 } } })).status).toBe(400);
    expect((await send({ use: { reason: true, approval: "sometimes" } })).status).toBe(400);
  });

  it("lists the menu, makes a sale with only its own fields, and sets a price", async () => {
    const jar = cookieOf(await signIn());
    const get = (path: string) => fetch(base + "/api/bff/pos/" + path, { headers: { cookie: jar, origin: base } });
    expect((await (await get("menu")).json())[0]).toMatchObject({ name: "Jollof", price: 45 });
    const id = "11111111-1111-4111-8111-111111111111";
    const sale = { requestId: id, lines: [{ recipeId: id, count: 2 }], payments: [{ method: "CASH", amount: 100 }] };
    const sold = await post("/api/bff/pos/sales", { ...sale, total: 1, lines: [{ recipeId: id, count: 2, price: 0.01 }] }, { cookie: jar });
    expect([sold.status, (await sold.json()).number]).toEqual([200, "R1"]);
    // A price from the till is not passed on: the server's is the one used.
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/pos/sales", ...sale });
    const short = await post("/api/bff/pos/sales", { ...sale, payments: [{ method: "CASH", amount: 1 }] }, { cookie: jar });
    expect([short.status, (await short.json()).code]).toEqual([409, "PAYMENT_SHORT"]);
    for (const bad of [
      { ...sale, requestId: "x" },
      { ...sale, lines: [] },
      { ...sale, lines: [{ recipeId: id, count: 0 }] },
      { ...sale, payments: [{ method: "CHEQUE", amount: 5 }] },
      { ...sale, payments: [{ method: "CASH", amount: 0 }] },
      { ...sale, payments: [{ method: "CASH", amount: 1.005 }] },
    ]) {
      expect((await post("/api/bff/pos/sales", bad, { cookie: jar })).status).toBe(400);
    }
    // An offline sale carries its time, its receipt number and the prices the till showed.
    const later = { ...sale, offline: true, soldAt: "2026-12-06T09:30:00.000Z", localReceipt: "T-ABCD-0007", lines: [{ recipeId: id, count: 2, price: 45 }] };
    expect((await post("/api/bff/pos/sales", { ...later, junk: 1 }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/pos/sales", ...later });
    expect((await post("/api/bff/pos/sales", { ...later, lines: [{ recipeId: id, count: 2 }] }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/pos/sales", { ...later, soldAt: "yesterday" }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/pos/sales", { ...later, offline: "yes" }, { cookie: jar })).status).toBe(400);
    // A discount with its reason, the customer, and a mobile money number go through, and nothing else.
    const extra = {
      ...sale,
      payments: [{ method: "MOBILE_MONEY", amount: 90, reference: "024 555 0182", junk: 1 }],
      discount: { kind: "PERCENT", value: 10, reason: " Regular customer ", junk: 1 },
      customer: { name: "Mr Owusu", phone: "024 555 0182", junk: 1 },
    };
    expect((await post("/api/bff/pos/sales", extra, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({
      method: "POST",
      url: "/api/v1/workflows/pos/sales",
      ...sale,
      payments: [{ method: "MOBILE_MONEY", amount: 90, reference: "024 555 0182" }],
      discount: { kind: "PERCENT", value: 10, reason: "Regular customer" },
      customer: { name: "Mr Owusu", phone: "024 555 0182" },
    });
    for (const bad of [
      { ...sale, discount: { kind: "FREE", value: 1, reason: "x" } },
      { ...sale, discount: { kind: "AMOUNT", value: 0, reason: "x" } },
      { ...sale, discount: { kind: "AMOUNT", value: 5, reason: "  " } },
      { ...sale, customer: { name: "x", phone: "call me" } },
      { ...sale, payments: [{ method: "CASH", amount: 100, reference: 5 }] },
    ]) {
      expect((await post("/api/bff/pos/sales", bad, { cookie: jar })).status).toBe(400);
    }
    expect((await post("/api/bff/pos/price", { id, price: 12.5 }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: "/api/v1/workflows/pos/prices/" + id, price: 12.5 });
    expect((await post("/api/bff/pos/price", { id: "nope", price: 1 }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/pos/sales", sale, { cookie: jar, origin: "http://evil.example" })).status).toBe(403);
  });

  it("opens and closes shifts and adds tills, with only their own fields", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-1111-4111-8111-111111111111";
    const get = async (path: string) => (await fetch(base + "/api/bff/pos/" + path, { headers: { cookie: jar, origin: base } })).json();
    expect(await get("shift")).toEqual({ shift: null });
    expect((await get("tills"))[0]).toMatchObject({ name: "Bar" });
    const send = (path: string, body: unknown) => post("/api/bff/pos/" + path, body, { cookie: jar });
    expect((await (await send("shift/open", { tillId: id, openingFloat: 50, junk: 1 })).json()).shift).toMatchObject({ till: "Bar" });
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/pos/shifts", tillId: id, openingFloat: 50, counts: null, note: null });
    // Counted by note and coin, with a note: only the cedi's denominations and whole counts go through.
    expect((await send("shift/open", { tillId: id, openingFloat: 100, counts: { "50": 2, "0.5": 0 }, note: "Took GH₵100 out", junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ openingFloat: 100, counts: { "50": 2, "0.5": 0 }, note: "Took GH₵100 out" });
    expect((await send("shift/close", { id, countedCash: 120.5, note: "ok" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: `/api/v1/workflows/pos/shifts/${id}/close`, countedCash: 120.5, note: "ok", counts: null, leaveFloat: true });
    expect((await send("shift/close", { id, countedCash: 100, counts: { "50": 2 }, leaveFloat: false, junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ countedCash: 100, counts: { "50": 2 }, leaveFloat: false });
    // Handing the till to someone is a close that names them.
    expect((await send("shift/close", { id, countedCash: 100, handTo: id })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ countedCash: 100, handTo: id });
    expect((await send("shift/close", { id, countedCash: 100, handTo: "nobody" })).status).toBe(400);
    const short = await send("shift/close", { id, countedCash: 1 });
    expect([short.status, (await short.json()).code]).toEqual([409, "NOTE_REQUIRED"]);
    // A manager continues someone else's shift: only its id goes through.
    expect((await send("shift/take-over", { id, junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: `/api/v1/workflows/pos/shifts/${id}/take-over` });
    expect((await send("shift/take-over", { id: "nope" })).status).toBe(400);
    expect((await send("tills", { name: "Pool bar" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/pos/tills", name: "Pool bar", storeId: null });
    for (const bad of [
      ["shift/open", { tillId: "x", openingFloat: 5 }],
      ["shift/open", { tillId: id, openingFloat: -1 }],
      ["shift/open", { tillId: id, openingFloat: 1.005 }],
      ["shift/open", { tillId: id, openingFloat: 5, counts: { "500": 1 } }],
      ["shift/open", { tillId: id, openingFloat: 5, counts: { "5": 1.5 } }],
      ["shift/open", { tillId: id, openingFloat: 5, counts: [1] }],
      ["shift/open", { tillId: id, openingFloat: 5, note: 9 }],
      ["shift/close", { id, countedCash: -5 }],
      ["shift/close", { id, countedCash: 5, note: 7 }],
      ["shift/close", { id, countedCash: 5, counts: { "500": 1 } }],
      ["shift/close", { id, countedCash: 5, leaveFloat: "yes" }],
      ["tills", { name: "" }],
    ] as const) {
      expect((await send(bad[0], bad[1])).status).toBe(400);
    }
  });

  it("lays out the floor and seats parties with only their own fields", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-1111-4111-8111-111111111111";
    const send = (path: string, body: unknown) => post("/api/bff/pos/floor/" + path, body, { cookie: jar });
    expect((await (await fetch(base + "/api/bff/pos/floor", { headers: { cookie: jar, origin: base } })).json()).areas).toBeDefined();
    expect((await send("area", { name: "Pool deck", junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/pos/floor/areas", name: "Pool deck" });
    expect((await send("area-rename", { id, name: "Terrace" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: `/api/v1/workflows/pos/floor/areas/${id}`, name: "Terrace" });
    expect((await send("table", { areaId: id, label: "T7", seats: 4 })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "POST", url: "/api/v1/workflows/pos/floor/tables", areaId: id, label: "T7", seats: 4 });
    expect((await send("table-change", { id, seats: 6 })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "PUT", url: `/api/v1/workflows/pos/floor/tables/${id}`, seats: 6 });
    expect((await send("table-move", { id, direction: "up" })).status).toBe(200);
    expect((await send("table-remove", { id })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "DELETE", url: `/api/v1/workflows/pos/floor/tables/${id}` });
    expect((await send("table-free", { id })).status).toBe(200);
    expect((await (await send("seat", { tableId: id, guests: 4, junk: 1 })).json()).tab).toBeDefined();
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/pos/tabs", tableId: id, guests: 4 });
    expect((await send("walk-in", { guests: 2 })).status).toBe(200);
    expect((await send("tab-cancel", { id })).status).toBe(200);
    for (const bad of [
      ["area", { name: "" }],
      ["area-rename", { id: "x", name: "A" }],
      ["table", { areaId: id, label: "T1", seats: 0 }],
      ["table", { areaId: id, label: "T1", seats: 2.5 }],
      ["table-change", { id }],
      ["table-move", { id, direction: "sideways" }],
      ["seat", { tableId: id, guests: 0 }],
      ["seat", { tableId: "nope", guests: 2 }],
      ["walk-in", { guests: 500 }],
    ] as const) {
      expect((await send(bad[0], bad[1])).status).toBe(400);
    }
  });

  it("works a tab with only the fields each action names", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-1111-4111-8111-111111111111";
    const line = "22222222-2222-4222-8222-222222222222";
    const send = (action: string, body: unknown) => post("/api/bff/pos/tab/" + action, body, { cookie: jar });
    expect(await (await fetch(base + "/api/bff/pos/tabs", { headers: { cookie: jar, origin: base } })).json()).toEqual([]);
    expect((await (await fetch(base + "/api/bff/pos/tab?id=" + id, { headers: { cookie: jar, origin: base } })).json()).id).toBe("tab1");
    expect((await fetch(base + "/api/bff/pos/tab?id=nope", { headers: { cookie: jar, origin: base } })).status).toBe(400);
    expect((await send("add", { id, itemId: id, qty: 2, note: "no ice", junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: `/api/v1/workflows/pos/tabs/${id}/lines`, itemId: id, qty: 2, note: "no ice" });
    expect((await send("change", { id, lineId: line, qty: 0 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: `/api/v1/workflows/pos/tabs/${id}/lines/${line}`, qty: 0 });
    expect((await send("send", { id })).status).toBe(200);
    expect((await send("serve", { id, lineId: line })).status).toBe(200);
    expect((await send("void", { id, lineId: line, reason: " Wrong dish " })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: `/api/v1/workflows/pos/tabs/${id}/lines/${line}/void`, reason: "Wrong dish" });
    expect((await send("guests", { id, guests: 5 })).status).toBe(200);
    expect((await send("type", { id, orderType: "TAKEAWAY" })).status).toBe(200);
    expect((await send("bill", { id })).status).toBe(200);
    expect((await send("move", { id, tableId: id })).status).toBe(200);
    expect((await send("merge", { id, intoTabId: line })).status).toBe(200);
    expect((await send("hold", { lines: [{ itemId: id, qty: 2, junk: 1 }] })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/pos/tabs/hold", lines: [{ itemId: id, qty: 2 }] });
    for (const bad of [
      ["add", { id, itemId: "x" }],
      ["add", { id, itemId: id, qty: 0 }],
      ["change", { id, lineId: line }],
      ["void", { id, lineId: line, reason: "x" }],
      ["guests", { id, guests: 0 }],
      ["type", { id, orderType: "TELEPORT" }],
      ["merge", { id, intoTabId: "nope" }],
      ["hold", { lines: [] }],
    ] as const) {
      expect((await send(bad[0], bad[1])).status).toBe(400);
    }
  });

  it("splits and pays a tab with only the fields each action names", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-1111-4111-8111-111111111111";
    const line = "22222222-2222-4222-8222-222222222222";
    const send = (action: string, body: unknown) => post("/api/bff/pos/bill/" + action, body, { cookie: jar });
    expect((await (await fetch(base + "/api/bff/pos/bill?id=" + id, { headers: { cookie: jar, origin: base } })).json()).tabId).toBe("tab1");
    expect((await fetch(base + "/api/bff/pos/bill?id=x", { headers: { cookie: jar, origin: base } })).status).toBe(400);
    expect((await send("split", { id, mode: "ITEM", count: 3, assignments: [{ lineId: line, payer: 2, junk: 1 }], junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: `/api/v1/workflows/pos/tabs/${id}/split`, mode: "ITEM", count: 3, assignments: [{ lineId: line, payer: 2 }] });
    expect((await send("split", { id, mode: "ONE" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: `/api/v1/workflows/pos/tabs/${id}/split`, mode: "ONE" });
    expect((await send("discount", { id, kind: "PERCENT", value: 10, reason: " Regular " })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: `/api/v1/workflows/pos/tabs/${id}/discount`, kind: "PERCENT", value: 10, reason: "Regular" });
    expect((await send("discount-clear", { id })).status).toBe(200);
    expect((await send("pay", { id, payer: 1, method: "CASH", tendered: 120, junk: 1 })).status).toBe(200);
    // The fake records what was sent over the verb, so `method` here is the payment's.
    expect(recorded.at(-1)).toEqual({ url: `/api/v1/workflows/pos/tabs/${id}/pay`, payer: 1, method: "CASH", tendered: 120 });
    expect((await send("pay", { id, payer: 2, method: "MOBILE_MONEY", reference: "024 555 0182" })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ payer: 2, method: "MOBILE_MONEY", reference: "024 555 0182" });
    // A mobile money payment names its network, and the network's prompt is checked, answered with a code, or the tab completed.
    expect((await send("pay", { id, payer: 3, method: "MOBILE_MONEY", reference: "024 555 0182", network: "MTN", junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ url: `/api/v1/workflows/pos/tabs/${id}/pay`, payer: 3, method: "MOBILE_MONEY", reference: "024 555 0182", network: "MTN" });
    expect((await send("check", { id, paymentId: line })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ url: `/api/v1/workflows/pos/tabs/${id}/payments/${line}/check` });
    expect((await send("otp", { id, paymentId: line, otp: "123456", junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ url: `/api/v1/workflows/pos/tabs/${id}/payments/${line}/otp`, otp: "123456" });
    expect((await send("complete", { id })).status).toBe(200);
    expect((await send("confirm", { id, paymentId: line })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ url: `/api/v1/workflows/pos/tabs/${id}/payments/${line}/confirm` });
    expect((await send("fail", { id, paymentId: line })).status).toBe(200);
    for (const bad of [
      ["split", { id, mode: "THIRDS" }],
      ["split", { id, mode: "EVEN", count: 1 }],
      ["split", { id, mode: "ITEM", count: 3, assignments: [{ lineId: "x", payer: 1 }] }],
      ["discount", { id, kind: "FREE", value: 1, reason: "abc" }],
      ["discount", { id, kind: "AMOUNT", value: 5, reason: "x" }],
      ["pay", { id, payer: 0, method: "CASH" }],
      ["pay", { id, payer: 1, method: "BARTER" }],
      ["pay", { id, payer: 1, method: "CASH", tendered: -5 }],
      ["confirm", { id, paymentId: "nope" }],
      ["pay", { id, payer: 1, method: "MOBILE_MONEY", reference: "024", network: "ORANGE" }],
      ["otp", { id, paymentId: line, otp: "not a code!" }],
      ["check", { id, paymentId: "x" }],
    ] as const) {
      expect((await send(bad[0], bad[1])).status).toBe(400);
    }
  });

  it("sets the workspace's Paystack keys, matching each to its mode, and tells where Paystack should post", async () => {
    const jar = cookieOf(await signIn());
    const send = (action: string, body: unknown) => post("/api/bff/payments/" + action, body, { cookie: jar });
    const read = await (await fetch(base + "/api/bff/payments", { headers: { cookie: jar, origin: base } })).json();
    expect(read).toMatchObject({ keysInUse: "PLATFORM" });
    expect(read.webhookUrl).toBe("https://projectx-api-prod.compyler.io/api/v1/webhooks/paystack");
    const keys = { mode: "TEST", publicKey: "pk_test_abcdef123456", secretKey: "sk_test_abcdef123456", junk: 1 };
    expect((await send("save", { ...keys, activate: true })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: "/api/v1/admin/payment-providers/paystack/credentials/TEST", publicKey: "pk_test_abcdef123456", secretKey: "sk_test_abcdef123456", activate: true });
    expect((await send("activate", { mode: "LIVE" })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "POST", url: "/api/v1/admin/payment-providers/paystack/credentials/LIVE/activate" });
    expect((await send("test", { mode: "TEST" })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ url: "/api/v1/admin/payment-providers/paystack/credentials/TEST/test" });
    expect((await send("remove", { mode: "TEST" })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "DELETE", url: "/api/v1/admin/payment-providers/paystack/credentials/TEST" });
    expect((await send("deactivate", {})).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ url: "/api/v1/admin/payment-providers/paystack/deactivate" });
    for (const bad of [
      ["save", { mode: "TEST", publicKey: "pk_live_abcdef123456", secretKey: "sk_test_abcdef123456" }],
      ["save", { mode: "LIVE", publicKey: "pk_live_abcdef123456", secretKey: "sk_test_abcdef123456" }],
      ["save", { mode: "TEST", publicKey: "pk_test_ abc", secretKey: "sk_test_abcdef123456" }],
      ["save", { mode: "TEST", publicKey: "pk_test_abcdef123456", secretKey: "" }],
      ["save", { mode: "TEST", publicKey: "pk_test_abcdef123456", secretKey: "sk_test_abcdef123456", activate: "yes" }],
      ["save", { mode: "SANDBOX", publicKey: "pk_test_abcdef123456", secretKey: "sk_test_abcdef123456" }],
      ["activate", { mode: "x" }],
    ] as const) {
      expect((await send(bad[0], bad[1])).status).toBe(400);
    }
  });

  it("lists sales a page at a time with only the fields it knows, and keeps a till's store, tax and room charges to their own fields", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-1111-4111-8111-111111111111";
    const get = (path: string) => fetch(base + "/api/bff/pos/" + path, { headers: { cookie: jar, origin: base } });
    expect((await get(`sales/search?day=2026-12-07&zone=Africa/Accra&till=${id}&method=CASH&q=beer&page=2&junk=1`)).status).toBe(200);
    const asked = calls.filter((c) => c.path === "/api/v1/workflows/pos/sales/search").at(-1)!.search;
    expect(Object.fromEntries(new URLSearchParams(asked))).toEqual({ day: "2026-12-07", zone: "Africa/Accra", till: id, method: "CASH", q: "beer", page: "2" });
    for (const bad of ["sales/search?day=yesterday", "sales/search?till=x", "sales/search?method=BARTER", "sales/search?page=-1", "sales/search?zone=a;b", "sale?id=x"]) {
      expect([bad, (await get(bad)).status]).toEqual([bad, 400]);
    }
    expect((await get(`sale?id=${id}`)).status).toBe(200);
    const send = (path: string, body: unknown) => post("/api/bff/pos/" + path, body, { cookie: jar });
    expect((await send("sale/receipt-text", { id, phone: "024 555 0182", junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: `/api/v1/workflows/pos/sales/${id}/receipt-text`, phone: "024 555 0182" });
    expect((await send("sale/receipt-text", { id, phone: "call me" })).status).toBe(400);
    expect((await send("till-store", { id, storeId: id, junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: `/api/v1/workflows/pos/tills/${id}/store`, storeId: id });
    expect((await send("till-change", { id, name: "Rooftop bar", active: false, junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: `/api/v1/workflows/pos/tills/${id}`, name: "Rooftop bar", active: false });
    for (const bad of [{ id }, { id: "x", name: "A" }, { id, name: "" }, { id, active: "no" }]) expect((await send("till-change", bad)).status).toBe(400);
    expect((await send("tills", { name: "Pool bar", storeId: id })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ name: "Pool bar", storeId: id });
    expect((await send("tax/till", { id, group: "NONE" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: `/api/v1/workflows/pos/tax/tills/${id}`, group: "NONE" });
    expect((await send("tax/till", { id: "x", group: "NONE" })).status).toBe(400);
    expect((await get("rooms")).status).toBe(200);
    // A fault in the core API is told apart from the core being out of reach, and its detail is not passed on.
    coreFault = 500;
    const faulty = await get("rooms");
    expect([faulty.status, (await faulty.json()).code]).toEqual([502, "SERVER_ERROR"]);
    coreFault = 503;
    expect((await (await get("rooms")).json()).code).toBe("SERVER_UNAVAILABLE");
    coreFault = 0;
    const room = { id, payer: 1, method: "ROOM", bookingId: id, confirmBy: "CODE", code: "BK-1234", tip: 5, junk: 1 };
    expect((await send("bill/pay", room)).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ url: `/api/v1/workflows/pos/tabs/${id}/pay`, payer: 1, method: "ROOM", bookingId: id, confirmBy: "CODE", code: "BK-1234", tip: 5 });
    for (const bad of [
      { id, payer: 1, method: "ROOM" },
      { id, payer: 1, method: "ROOM", bookingId: id, confirmBy: "CODE" },
      { id, payer: 1, method: "ROOM", bookingId: "x", confirmBy: "SIGNATURE" },
      { id, payer: 1, method: "ROOM", bookingId: id, confirmBy: "TRUST" },
      { id, payer: 1, method: "ROOM", bookingId: id, confirmBy: "SIGNATURE", tip: -3 },
      { id, payer: 1, method: "ROOM", bookingId: id, confirmBy: "SIGNATURE", tip: "lots" },
    ]) {
      expect((await send("bill/pay", bad)).status).toBe(400);
    }
  });

  it("runs Ticketly's own server functions as the signed-in person, and says what the core API refused in its own words", async () => {
    const rpc = (jar: string, name: unknown, data?: unknown) => post("/api/bff/tickets/rpc", { name, data }, { cookie: jar });
    // Nobody signed in: nothing runs.
    expect((await rpc("", "listRoles")).status).toBe(401);
    const jar = cookieOf(await signIn());
    expect(await (await rpc(jar, "listRoles")).json()).toEqual([{ id: "r1", name: "TICKET_AGENT", alias: "Agent" }]);
    // It reaches the core API with this person's token and organisation.
    expect(calls.at(-1)).toMatchObject({ path: "/api/v1/roles/active", token: "A1", tenant: "hotel" });
    // A function with input: checked first, and what it asks for is passed on.
    expect(await (await rpc(jar, "getOrganization", { id: "o-9" })).json()).toMatchObject({ id: "o-9", name: "Acme Bank" });
    expect((await rpc(jar, "getOrganization", {})).status).toBe(400);
    expect((await rpc(jar, "getOrganization", { id: "" })).status).toBe(400);
    // Only the functions that exist can be asked for, and only by name.
    for (const name of ["nope", "", 5, null, "constructor", "__proto__", "ticketFunctions"]) expect((await rpc(jar, name)).status).toBe(404);
    // A part of the suite the organisation doesn't have is said so; the core API's own wording for a refusal is passed on.
    ticketsFault = 403;
    try {
      const closed = await rpc(jar, "listRoles");
      expect([closed.status, (await closed.json()).code]).toEqual([403, "MODULE_NOT_ENABLED"]);
      ticketsFault = 409;
      const refused = await rpc(jar, "listRoles");
      expect([refused.status, await refused.json()]).toEqual([409, { code: "X", message: "Ticket 7 has moved on." }]);
      ticketsFault = 500;
      expect((await (await rpc(jar, "listRoles")).json()).code).toBe("SERVER_ERROR");
    } finally {
      ticketsFault = 0;
    }
    // Only from our own page.
    expect((await fetch(base + "/api/bff/tickets/rpc", { method: "POST", headers: { "content-type": "application/json", cookie: jar, origin: "https://evil.example" }, body: JSON.stringify({ name: "listRoles" }) })).status).toBe(403);
  });

  it("attaches an uploaded file to a ticket as the signed-in person, and hands over a report as the file it is", async () => {
    const jar = cookieOf(await signIn());
    const upload = (form: FormData, headers: Record<string, string> = {}) => fetch(base + "/api/bff/tickets/upload", { method: "POST", headers: { cookie: jar, origin: base, ...headers }, body: form });
    const form = new FormData();
    form.append("ticketId", "t1");
    form.append("file", new File([new Uint8Array([1, 2, 3, 4])], "photo.png", { type: "image/png" }));
    form.append("description", "the screen");
    const sent = await upload(form);
    expect(sent.status).toBe(200);
    expect(await sent.json()).toMatchObject({ success: true, data: { id: "att1", ticketId: "t1" } });
    // Kept by the media service, then recorded against the ticket as this person.
    expect(recorded.at(-1)).toMatchObject({ ticketId: "t1", uploadedById: "u1", originalFileName: "photo.png", storagePath: "https://files.example/photo.png", storageProvider: "CLOUDINARY" });
    // No file, or not a form, or from another site: refused.
    const noFile = new FormData();
    noFile.append("ticketId", "t1");
    expect((await upload(noFile)).status).toBe(409);
    expect((await fetch(base + "/api/bff/tickets/upload", { method: "POST", headers: { cookie: jar, origin: base, "content-type": "application/json" }, body: "{}" })).status).toBe(415);
    expect((await upload(form, { origin: "https://evil.example" })).status).toBe(403);
    expect((await fetch(base + "/api/bff/tickets/upload", { method: "POST", headers: { origin: base }, body: form })).status).toBe(401);

    const report = (query: string) => fetch(base + "/api/bff/tickets/report-team" + query, { headers: { cookie: jar, origin: base } });
    const file = await report("?start=2026-12-01&end=2026-12-08");
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toContain("spreadsheetml");
    expect(file.headers.get("content-disposition")).toContain("team.xlsx");
    expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([80, 75, 3, 4]);
    expect(calls.at(-1)).toMatchObject({ path: "/api/v1/workflows/ticketing/reporting/team/performance-report", search: "?start=2026-12-01&end=2026-12-08", tenant: "hotel" });
    for (const bad of ["", "?start=x&end=y", "?start=2026-12-01"]) expect((await report(bad)).status).toBe(400);
    const member = await fetch(base + "/api/bff/tickets/report-member?memberId=11111111-1111-4111-8111-111111111111&start=2026-12-01&end=2026-12-08", { headers: { cookie: jar, origin: base } });
    expect(member.status).toBe(200);
    expect(calls.at(-1)?.path).toBe("/api/v1/workflows/ticketing/reporting/members/11111111-1111-4111-8111-111111111111/performance-report");
    expect((await fetch(base + "/api/bff/tickets/report-member?memberId=../x&start=2026-12-01&end=2026-12-08", { headers: { cookie: jar, origin: base } })).status).toBe(400);
  });

  it("lets Shoply's calls through to the core API as the signed-in person, for their organisation, and nothing else", async () => {
    const jar = cookieOf(await signIn());
    const ask = (path: string, init: RequestInit = {}) => fetch(base + "/api/bff/shoply" + path, { ...init, headers: { cookie: jar, origin: base, ...(init.headers as Record<string, string>) } });
    seen = [];

    // A read: their token and organisation are added, and the page's own are not passed on.
    const read = await ask("/api/v1/admin/storefront/orders?limit=5", { headers: { authorization: "Bearer stolen", "x-tenant-id": "someone-else" } });
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual({ success: true, data: { seen: "/api/v1/admin/storefront/orders" } });
    expect(seen.at(-1)).toMatchObject({ method: "GET", path: "/api/v1/admin/storefront/orders", search: "?limit=5", tenant: "hotel", token: "A1" });

    // A change: the body goes on as it was sent.
    const change = await ask("/api/v1/admin/storefront/collections", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Holiday" }) });
    expect(change.status).toBe(200);
    expect(seen.at(-1)).toMatchObject({ method: "POST", type: "application/json", json: { name: "Holiday" } });

    // A picture goes up as the form it is, boundary and all.
    const form = new FormData();
    form.append("file", new File([new Uint8Array([1, 2, 3, 4])], "photo.png", { type: "image/png" }));
    form.append("publicAccess", "true");
    expect((await ask("/api/v1/media/upload", { method: "POST", body: form })).status).toBe(200);
    expect(seen.at(-1)).toMatchObject({ path: "/api/v1/media/upload", tenant: "hotel" });
    expect(seen.at(-1)?.type).toMatch(/^multipart\/form-data; boundary=/);
    expect(seen.at(-1)?.size).toBeGreaterThan(4);

    // The core API's own refusal, and its files, come back as they are.
    const refused = await ask("/api/v1/admin/storefront/boom");
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ error: { message: "Say it as the core API does." } });
    const file = await ask("/api/v1/admin/storefront/inventory/export");
    expect(file.headers.get("content-type")).toBe("text/csv");
    expect(file.headers.get("content-disposition")).toContain("stock.csv");
    expect(await file.text()).toBe("sku\nA1\n");

    // The public side of the shop is readable, and a basket can be priced; nothing else of it is open to writing.
    expect((await ask("/api/v1/storefront/shop")).status).toBe(200);
    expect((await ask("/api/v1/storefront/quote", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status).toBe(200);
    expect((await ask("/api/v1/storefront/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status).toBe(404);

    // Not Shoply's to reach: the rest of the core API, sign-in, other apps' calls, and anything that climbs out of an open path.
    seen = [];
    for (const path of ["/api/v1/auth/login", "/api/v1/workflows/pos/menu", "/api/v1/users", "/api/v1/admin/storefront/../../auth/login", "/api/v1/admin/storefront/%2e%2e/auth", "/api/v1/admin/storefront%2f..%2fx", "/api/v1/catalog/products", "/api/v1/media/upload/x"])
      expect((await ask(path)).status).toBe(404);
    expect((await ask("/api/v1/catalog/variants/11111111-1111-4111-8111-111111111111", { method: "DELETE" })).status).toBe(404);
    expect(seen).toEqual([]);

    // A change from another site, or from nobody, is refused before it reaches the core API.
    const body = JSON.stringify({ name: "x" });
    expect((await ask("/api/v1/admin/storefront/collections", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body })).status).toBe(403);
    expect((await fetch(base + "/api/bff/shoply/api/v1/admin/storefront/orders", { headers: { origin: base } })).status).toBe(401);
    expect(seen).toEqual([]);
  });

  it("renews an expired sign-in once for Shoply's calls, and signs the person out when it cannot", async () => {
    const jar = cookieOf(await signIn());
    accessGood = "A-rotated";
    seen = [];
    const again = await fetch(base + "/api/bff/shoply/api/v1/admin/storefront/orders", { headers: { cookie: jar, origin: base } });
    expect(again.status).toBe(200);
    expect(again.headers.get("set-cookie")).toContain("stk_session=");
    expect(seen.map((c) => c.token)).toEqual(["A2"]);
  });

  it("offers Shoply to the administrators of an organisation that has it by name, and to no one else", async () => {
    hotelModules = ["SHOPLY"];
    try {
      const asked = await post("/api/bff/sign-in", { email: "esi@example.invalid", password: "right" });
      expect(asked.status).toBe(200);
      expect(await asked.json()).toMatchObject({ roles: ["ADMIN"], modules: ["SHOPLY"] });
    } finally {
      hotelModules = null;
    }
    // Having Shoply is not enough without being an administrator (the plain user holds no Stockly role either).
    hotelModules = ["SHOPLY"];
    try {
      const plain = await post("/api/bff/sign-in", { email: "plain@example.invalid", password: "right" });
      expect(await plain.json()).toEqual({ choose: [] });
    } finally {
      hotelModules = null;
    }
  });

  it("offers an organisation that has no Stockly or POS only to those it has Tickets for, and tells the apps which parts the one signed in to has", async () => {
    // The depot has only ticketing: a person with a Stockly role there is still offered it, as the suite's (for Tickets), with its parts named.
    ticketsOnly = true;
    try {
      const asked = await post("/api/bff/sign-in", { email: "ama@example.invalid", password: "right" });
      const body = await asked.json();
      const depot = body.choose.find((w: any) => w.code === "depot");
      expect(depot).toMatchObject({ code: "depot", modules: ["TICKETING"] });
      expect(body.choose.find((w: any) => w.code === "hotel").modules).toBeUndefined();
    } finally {
      ticketsOnly = false;
    }
    // An organisation with Frontdesk is offered to everyone in it, whatever their role (a receptionist holds no Stockly role).
    hotelModules = ["FRONTDESK"];
    try {
      const asked = await post("/api/bff/sign-in", { email: "plain@example.invalid", password: "right" });
      const body = await asked.json();
      expect(body).toMatchObject({ modules: ["FRONTDESK"] });
    } finally {
      hotelModules = null;
    }
    // The signed-in organisation's modules reach the apps with who the person is.
    hotelModules = ["STOCKLY", "POS"];
    try {
      const jar = cookieOf(await signIn());
      const me = await (await fetch(base + "/api/bff/me", { headers: { cookie: jar, origin: base } })).json();
      expect(me.modules).toEqual(["STOCKLY", "POS"]);
    } finally {
      hotelModules = null;
    }
    // One not set up has none named.
    const jar = cookieOf(await signIn());
    expect((await (await fetch(base + "/api/bff/me", { headers: { cookie: jar, origin: base } })).json()).modules).toBeNull();
  });

  it("sends a reset link for every organisation that has the address, says the same of one that has none, and limits how often", async () => {
    const forgot = (email: string, from = "10.0.0.1") => post("/api/bff/forgot", { email }, { "x-forwarded-for": from });
    const sentTo = () => calls.filter((c) => c.path.endsWith("/credentials/forgot-password")).map((c) => `${c.tenant}${c.search}`);
    // Someone in two organisations gets a link from each; an unknown address gets the same answer and nothing is sent.
    expect(await (await forgot("ama@example.invalid")).json()).toEqual({ sent: true });
    expect(sentTo()).toEqual(["hotel?email=ama%40example.invalid", "depot?email=ama%40example.invalid"]);
    calls.length = 0;
    expect(await (await forgot("new@example.invalid")).json()).toEqual({ sent: true });
    expect(sentTo()).toEqual([]);
    // Nothing is passed on for what isn't an address.
    for (const bad of ["", "no-at-sign", "a@b", "x".repeat(250) + "@example.invalid"]) expect((await forgot(bad)).status).toBe(400);
    expect((await post("/api/bff/forgot", {})).status).toBe(400);
    // The same address asked for more than three times an hour is sent nothing more, and is still told it was sent.
    calls.length = 0;
    for (let i = 0; i < 4; i++) expect((await forgot("kofi@example.invalid")).status).toBe(200);
    expect(sentTo()).toHaveLength(3);
    // One place asking too often is refused (six an hour: the three above, and the two before them, and one more).
    expect((await forgot("another@example.invalid")).status).toBe(429);
  });

  it("confirms an email address from its emailed link, and tells a link that has run out from one that couldn't be checked", async () => {
    const verify = (token: unknown, organisation: unknown = "hotel") => post("/api/bff/verify-email", { token, organisation }, { "x-forwarded-for": "10.0.4.1" });
    expect(await (await verify("good")).json()).toEqual({ status: "success" });
    expect(calls.at(-1)).toMatchObject({ path: "/api/v1/credentials/verify-email", search: "?token=good&tenant=hotel", tenant: "hotel" });
    expect(await (await verify("old")).json()).toEqual({ status: "expired" });
    expect(await (await verify("boom")).json()).toEqual({ status: "error" });
    expect((await verify("down")).status).toBe(502);
    for (const bad of [["", "hotel"], [5, "hotel"], ["good", "Not A Tenant!"], ["good", null], ["x".repeat(300), "hotel"]]) expect([bad, (await verify(bad[0], bad[1])).status]).toEqual([bad, 400]);
  });

  it("says whether an emailed link can still be used, and slows someone trying links", async () => {
    const check = (token: string, organisation = "hotel") => fetch(`${base}/api/bff/password-link?token=${token}&organisation=${organisation}`, { headers: { "x-forwarded-for": "10.0.3.1" } });
    expect(await (await check("good")).json()).toEqual({ valid: true });
    expect(await (await check("dead")).json()).toEqual({ valid: false });
    expect(calls.at(-1)).toMatchObject({ path: "/api/v1/credentials/reset-password", tenant: "hotel" });
    for (const bad of ["", "x".repeat(300)]) expect((await check(bad)).status).toBe(400);
    expect((await check("good", "Not A Tenant!")).status).toBe(400);
  });

  it("starts a Paystack checkout for card or mobile money with the app's own return page, and asks how it stands", async () => {
    const jar = cookieOf(await signIn());
    const start = (body: unknown) => post("/api/bff/pos/online-payments", body, { cookie: jar });
    expect((await (await fetch(base + "/api/bff/pos/online-payments", { headers: { cookie: jar, origin: base } })).json()).enabled).toBe(true);
    const ref = "POS-C" + "a".repeat(32);
    // Where the customer returns to is this app's page, whatever the request says.
    expect((await start({ amount: 25.5, method: "CARD", returnUrl: "https://evil.example/", junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "CARD", url: "/api/v1/workflows/pos/online-payments", amount: 25.5, returnUrl: `${base}/paid.html` });
    for (const bad of [{ amount: 0, method: "CARD" }, { amount: -5, method: "CARD" }, { amount: 5, method: "CASH" }, { amount: 5 }, { amount: "5", method: "CARD" }, { amount: 5.001, method: "CARD" }])
      expect((await start(bad)).status).toBe(400);
    const status = (reference: string) => fetch(base + "/api/bff/pos/online-status?reference=" + reference, { headers: { cookie: jar, origin: base } });
    expect((await (await status(ref)).json()).status).toBe("waiting");
    for (const bad of ["x", "POS-" + "a".repeat(36), ref + "0", "POS-C../../x"]) expect((await status(bad)).status).toBe(400);

    // The tab a checkout is for goes on when it is a tab's id.
    const tab = "11111111-1111-4111-8111-111111111111";
    expect((await start({ amount: 5, method: "MOBILE_MONEY", tabId: tab })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ amount: 5, tabId: tab });
    expect((await start({ amount: 5, method: "CARD", tabId: "x" })).status).toBe(400);
  });

  it("reconciles Paystack checkouts: lists the ones on no sale, reports a stretch of days, and refunds or marks one handled", async () => {
    const jar = cookieOf(await signIn());
    const get = (path: string) => fetch(base + "/api/bff/pos/" + path, { headers: { cookie: jar, origin: base } });
    expect((await (await get("online-unclaimed")).json())[0]).toMatchObject({ state: "UNCLAIMED", amount: 20 });
    expect((await get("online-report?from=2026-12-01&to=2026-12-08")).status).toBe(200);
    for (const bad of ["", "?from=2026-12-01", "?from=x&to=y", "?from=2026-12-01&to=2026-13-45"]) expect((await get("online-report" + bad)).status).toBe(400);
    const ref = "POS-C" + "a".repeat(32);
    expect((await post("/api/bff/pos/online-refund", { reference: ref, note: "customer asked", junk: 1 }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: `/api/v1/workflows/pos/online-payments/${ref}/refund`, note: "customer asked" });
    expect((await post("/api/bff/pos/online-handled", { reference: ref, note: "repaid in cash" }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: `/api/v1/workflows/pos/online-payments/${ref}/handled`, note: "repaid in cash" });
    // Handling by hand needs its reason; a reference has to be the till's own.
    expect((await post("/api/bff/pos/online-handled", { reference: ref }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/pos/online-handled", { reference: ref, note: "" }, { cookie: jar })).status).toBe(400);
    for (const reference of ["x", "POS-" + "a".repeat(36), ref + "0"]) expect((await post("/api/bff/pos/online-refund", { reference }, { cookie: jar })).status).toBe(400);
  });

  it("asks to void or refund a sale with only its own fields, and lists what waits", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-1111-4111-8111-111111111111";
    const send = (body: unknown) => post("/api/bff/pos/undo", body, { cookie: jar });
    const get = async (path: string) => (await fetch(base + "/api/bff/pos/" + path, { headers: { cookie: jar, origin: base } })).json();
    expect((await send({ requestId: id, orderId: id, kind: "VOID", reason: " Wrong dish ", method: "CASH", junk: 1 })).status).toBe(200);
    // A void has no method: only a refund says how the money goes back.
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/pos/undo", requestId: id, orderId: id, kind: "VOID", reason: "Wrong dish" });
    expect((await send({ requestId: id, orderId: id, kind: "REFUND", reason: "Cold food", method: "CARD" })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ kind: "REFUND", method: "CARD" });
    // A refund can cover part of a sale; a void cannot.
    const part = { requestId: id, orderId: id, kind: "REFUND", reason: "Cold food", method: "CASH", lines: [{ itemId: id, count: 1, junk: 1 }] };
    expect((await send(part)).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ kind: "REFUND", lines: [{ itemId: id, count: 1 }] });
    expect((await send({ ...part, kind: "VOID" })).status).toBe(400);
    expect((await send({ ...part, lines: [{ itemId: id, count: 0 }] })).status).toBe(400);
    expect((await send({ ...part, lines: [{ itemId: "x", count: 1 }] })).status).toBe(400);
    // Putting the food back in stock is only for a refund.
    expect((await send({ ...part, lines: undefined, restock: true })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ kind: "REFUND", restock: true });
    expect((await send({ requestId: id, orderId: id, kind: "VOID", reason: "abc", restock: true })).status).toBe(400);
    expect((await send({ ...part, restock: "yes" })).status).toBe(400);
    const again = await send({ requestId: id, orderId: id, kind: "VOID", reason: "taken" });
    expect([again.status, (await again.json()).code]).toEqual([409, "ALREADY_ASKED"]);
    for (const bad of [
      { requestId: "x", orderId: id, kind: "VOID", reason: "abc" },
      { requestId: id, orderId: id, kind: "DELETE", reason: "abc" },
      { requestId: id, orderId: id, kind: "VOID", reason: "ab" },
      { requestId: id, orderId: id, kind: "REFUND", reason: "abc", method: "CHEQUE" },
    ]) {
      expect((await send(bad)).status).toBe(400);
    }
    expect((await get("undo/waiting"))[0]).toMatchObject({ number: "R1" });
    expect((await get("undo/mine"))[0]).toMatchObject({ kind: "VOID" });
  });

  it("reads and sets the till's tax group and asks for a tax report with a valid range", async () => {
    const jar = cookieOf(await signIn());
    const get = (path: string) => fetch(base + "/api/bff/pos/" + path, { headers: { cookie: jar, origin: base } });
    expect((await (await get("tax")).json()).group).toBe("GH");
    expect((await post("/api/bff/pos/tax", { group: "GH-VAT", junk: 1 }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: "/api/v1/workflows/pos/tax", group: "GH-VAT" });
    expect((await post("/api/bff/pos/tax", { group: null }, { cookie: jar })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ group: null });
    const empty = await post("/api/bff/pos/tax", { group: "empty" }, { cookie: jar });
    expect([empty.status, (await empty.json()).code]).toEqual([409, "TAX_GROUP_EMPTY"]);
    expect((await post("/api/bff/pos/tax", { group: 5 }, { cookie: jar })).status).toBe(400);
    expect((await get("tax/report?from=2026-12-01&to=2026-12-31")).status).toBe(200);
    expect((await get("tax/report?from=yesterday&to=2026-12-31")).status).toBe(400);
    expect((await get("tax/report?from=2026-12-01")).status).toBe(400);
    const backwards = await get("tax/report?from=2026-12-31&to=2026-12-01");
    expect([backwards.status, (await backwards.json()).code]).toEqual([400, "BAD_RANGE"]);
  });

  it("asks the core for a period's figures with only a range, a department and a zone", async () => {
    const jar = cookieOf(await signIn());
    const get = (query: string) => fetch(base + "/api/bff/report" + query, { headers: { cookie: jar } });
    const range = "?from=2026-11-01T00:00:00.000Z&to=2026-12-01T00:00:00.000Z";
    expect((await get(range + "&department=Kitchen&zone=Africa/Accra&junk=1")).status).toBe(200);
    expect(calls.filter((c) => c.path === "/api/v1/workflows/stock/report").at(-1)!.search).toBe(
      "?from=2026-11-01T00%3A00%3A00.000Z&to=2026-12-01T00%3A00%3A00.000Z&department=Kitchen&zone=Africa%2FAccra",
    );
    expect((await get("")).status).toBe(400);
    expect((await get("?from=2026-11-01T00:00:00.000Z")).status).toBe(400);
    expect((await get(range + "&zone=a;b")).status).toBe(400);
    const backwards = await get("?from=2026-12-01T00:00:00.000Z&to=2026-11-01T00:00:00.000Z");
    expect([backwards.status, (await backwards.json()).code]).toEqual([400, "BAD_RANGE"]);
  });

  it("lists stock items for the till and puts one on sale or takes it off, with only its own fields", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-1111-4111-8111-111111111111";
    const send = (body: unknown) => post("/api/bff/pos/retail", body, { cookie: jar });
    const list = await (await fetch(base + "/api/bff/pos/retail", { headers: { cookie: jar, origin: base } })).json();
    expect(list[0]).toMatchObject({ name: "Bottled water", selling: false });
    expect((await send({ itemId: id, selling: true, price: 12.5, junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: `/api/v1/workflows/pos/retail/${id}`, selling: true, price: 12.5 });
    expect((await send({ itemId: id, selling: false })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ selling: false, price: null });
    const refused = await send({ itemId: id, selling: true, price: 0.5 });
    expect([refused.status, (await refused.json()).code]).toEqual([409, "PRICE_REQUIRED"]);
    for (const bad of [
      { itemId: "x", selling: true, price: 1 },
      { itemId: id, selling: "yes", price: 1 },
      { itemId: id, selling: true, price: -1 },
      { itemId: id, selling: true, price: 1.005 },
      { itemId: id, selling: true, price: "12" },
    ]) {
      expect((await send(bad)).status).toBe(400);
    }
  });

  it("lists the tax rates and groups and saves them through the tax module, with only the named fields", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-1111-4111-8111-111111111111";
    const get = async (path: string) => (await fetch(base + "/api/bff/pos/tax/" + path, { headers: { cookie: jar, origin: base } })).json();
    expect(await get("rates")).toEqual([
      {
        id: "r1",
        code: "VAT",
        name: "VAT",
        taxType: "VAT",
        country: "GH",
        rate: 15,
        compound: true,
        priority: 4,
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
        status: "ACTIVE",
      },
    ]);
    expect(await get("groups")).toEqual([{ id: "g1", code: "GH", name: "Ghana", active: true, rates: [{ id: "r1", name: "VAT" }] }]);

    const rate = { name: " NHIL ", rate: 2.5, compound: false, priority: 1, effectiveFrom: "2026-01-01" };
    const save = (body: unknown) => post("/api/bff/pos/tax/rate", body, { cookie: jar });
    expect((await save({ ...rate, junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({
      method: "POST",
      url: "/api/v1/tax-configurations",
      name: "NHIL",
      rate: 2.5,
      calculationMethod: "EXCLUSIVE",
      taxType: "SALES_TAX",
      country: "GH",
      status: "ACTIVE",
    });
    expect((recorded.at(-1) as any).code).toMatch(/^NHIL-[0-9A-F]{4}$/);
    expect((await save({ ...rate, id, rate: 3, effectiveTo: "2026-12-31", status: "INACTIVE" })).status).toBe(200);
    // A change never sends the code, type or country: those stay as made.
    expect(recorded.at(-1)).toEqual({
      method: "PUT",
      url: `/api/v1/tax-configurations/${id}`,
      name: "NHIL",
      rate: 3,
      calculationMethod: "EXCLUSIVE",
      compound: false,
      priority: 1,
      effectiveFrom: "2026-01-01",
      effectiveTo: "2026-12-31",
      status: "INACTIVE",
    });
    // After each save the core is told to note the taxes now in force.
    expect(calls.filter((c) => c.path === "/api/v1/workflows/pos/tax/snapshot").length).toBeGreaterThanOrEqual(2);
    const taken = await save({ ...rate, name: "Taken" });
    expect([taken.status, (await taken.json()).code]).toEqual([409, "DUPLICATE_RESOURCE"]);
    for (const bad of [
      { ...rate, name: "" },
      { ...rate, rate: 101 },
      { ...rate, rate: -1 },
      { ...rate, rate: 2.5555 },
      { ...rate, priority: 100 },
      { ...rate, effectiveFrom: "soon" },
      { ...rate, effectiveTo: "2025-01-01" },
      { ...rate, status: "PENDING" },
      { ...rate, taxType: "CUSTOMS" },
      { ...rate, compound: "yes" },
    ]) {
      expect((await save(bad)).status, JSON.stringify(bad)).toBe(400);
    }

    const group = (body: unknown) => post("/api/bff/pos/tax/group", body, { cookie: jar });
    expect((await group({ name: "Hotel taxes", rateIds: [id, id], junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "POST", url: "/api/v1/tax-groups", name: "Hotel taxes", country: "GH", taxConfigurationIds: [id] });
    expect((await group({ id, rateIds: [id] })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: `/api/v1/tax-groups/${id}/configurations`, ids: [id] });
    expect((await group({ name: "x", rateIds: ["nope"] })).status).toBe(400);
    expect((await group({ rateIds: [id] })).status).toBe(400);
    expect((await post("/api/bff/pos/tax/rate", rate, { cookie: jar, origin: "http://evil.example" })).status).toBe(403);
  });

  it("renames and removes departments, stores and list entries, with only their own fields", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-1111-4111-8111-111111111111";
    const send = (path: string, body: unknown) => post("/api/bff/settings/" + path, body, { cookie: jar });
    const lists = { units: ["litre"], spaceKinds: [], assetCategories: [], assetPlaces: [], issueAreas: [] };
    expect((await send("department-rename", { id, name: "Restaurant", junk: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: `/api/v1/workflows/workspace/stockly/departments/${id}`, name: "Restaurant" });
    expect((await send("department-remove", { id })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "DELETE", url: `/api/v1/workflows/workspace/stockly/departments/${id}` });
    expect((await send("store-rename", { id, name: "Wine cellar" })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "PUT", url: `/api/v1/workflows/workspace/stockly/stores/${id}`, name: "Wine cellar" });
    expect((await send("store-remove", { id })).status).toBe(200);
    expect((await send("list-rename", { list: "units", from: "litre", to: "litres", lists: { ...lists, units: ["litres"], extra: ["x"] } })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({
      method: "POST",
      url: "/api/v1/workflows/workspace/stockly/lists/rename",
      list: "units",
      from: "litre",
      to: "litres",
      lists: { ...lists, units: ["litres"] },
    });
    const busy = await send("list-remove", { list: "units", value: "kg", lists });
    expect([busy.status, (await busy.json()).code]).toEqual([409, "IN_USE"]);
    for (const [path, bad] of [
      ["department-rename", { id: "x", name: "A" }],
      ["department-rename", { id, name: "" }],
      ["store-remove", { id: "../x" }],
      ["list-rename", { list: "departments", from: "a", to: "b", lists }],
      ["list-rename", { list: "units", from: "a", to: "", lists }],
      ["list-remove", { list: "units", value: "a", lists: { units: [] } }],
    ] as const) {
      expect((await send(path, bad)).status, path).toBe(400);
    }
  });

  it("passes on equipment and linen changes with only their own fields", async () => {
    const jar = cookieOf(await signIn());
    const send = (path: string, body: unknown) => post("/api/bff/" + path, body, { cookie: jar });
    const asset = { code: "TV-1", name: "TV", place: "Mira 1", condition: "Working", installed: true };
    expect((await send("equipment/register", { ...asset, status: "RETIRED" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({
      method: "POST",
      url: "/api/v1/workflows/equipment/assets",
      ...asset,
      serial: "",
      category: "",
      cost: null,
      model: "",
      purchased: "",
    });
    expect((await send("equipment/details", { id: uuid, name: "TV 2" })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "PUT", url: `/api/v1/workflows/equipment/assets/${uuid}` });
    expect((await send("equipment/status", { id: "x", condition: "Faulty", installed: true, place: "A" })).status).toBe(400);
    expect((await send("equipment/retire", { id: uuid, requestId: uuid, reason: " " })).status).toBe(400);
    expect((await send("equipment/count", { requestId: uuid, place: "A", lines: [] })).status).toBe(400);

    const move = { requestId: uuid, itemId: uuid, from: "Clean store", to: "In rooms", quantity: 4 };
    expect((await send("linen/move", { ...move, approved: true })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/linen/moves", ...move, reference: "", reason: "" });
    expect((await send("linen/move", { ...move, quantity: 0 })).status).toBe(400);
    const states = [{ key: "Clean store", locationId: uuid }, { key: "Lost (written off)", locationId: null }];
    expect((await send("linen/states", { states, extra: 1 })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "PUT", url: "/api/v1/workflows/linen/states", states });
    expect((await send("linen/states", { states: [{ key: "Clean store", locationId: "../x" }] })).status).toBe(400);
    expect((await send("linen/states", { states: [] })).status).toBe(400);
    expect((await send("linen/rename", { typeId: uuid, name: "Sheets" })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "PUT" });
    expect((await send("linen/type", { name: "Towel", sizes: [] })).status).toBe(400);

    const sheet = { requestId: uuid, draftId: null, state: "Dirty", blind: false, submit: true, lines: [{ itemId: uuid, expected: 20, counted: 18 }] };
    expect((await send("linen/count", { ...sheet, createdBy: "x" })).status).toBe(200);
    expect(recorded.at(-1)).toEqual({ method: "POST", url: "/api/v1/workflows/linen/counts", ...sheet });
    expect((await send("linen/count", { ...sheet, lines: [{ itemId: uuid, expected: 20, counted: -1 }] })).status).toBe(400);
    expect((await send("linen/count", { ...sheet, submit: "yes" })).status).toBe(400);
    expect((await send("linen/count-discard", { id: uuid })).status).toBe(200);
    expect(recorded.at(-1)).toMatchObject({ method: "DELETE", url: `/api/v1/workflows/linen/counts/${uuid}` });
    expect((await send("linen/count-discard", { id: "../x" })).status).toBe(400);
  });

  it("records stock as the signed-in person, passing on only the named fields", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-2222-3333-4444-555555555555";
    const good = { requestId: id, itemId: id, locationId: id, kind: "USE", quantity: 1, reason: "lunch" };
    const done = await post("/api/bff/movements", { ...good, occurredAt: "2020-01-01", movementType: "ADJUSTMENT" }, { cookie: jar });
    expect(await done.json()).toEqual({ onHand: 2, alreadyRecorded: false, waiting: false });
    expect(recorded).toEqual([good]);

    const refused = await post("/api/bff/movements", { ...good, quantity: 9 }, { cookie: jar });
    expect(refused.status).toBe(409);
    expect((await refused.json()).code).toBe("INSUFFICIENT_STOCK");

    for (const bad of [{ kind: "ADJUSTMENT" }, { quantity: 1.5 }, { quantity: 0 }, { itemId: "x" }])
      expect((await post("/api/bff/movements", { ...good, ...bad }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/movements", good, { cookie: jar, origin: "http://evil.example" })).status).toBe(403);
    expect((await post("/api/bff/movements", good)).status).toBe(401);
    expect(recorded).toHaveLength(2);
  });

  it("asks for a write-off and decides one, with a reason where one is needed", async () => {
    const jar = cookieOf(await signIn());
    const id = "11111111-2222-3333-4444-555555555555";
    const line = { requestId: id, itemId: id, locationId: id, quantity: 2, reason: "spilled" };
    expect((await post("/api/bff/write-offs", { ...line, reason: " " }, { cookie: jar })).status).toBe(400);
    expect(await (await post("/api/bff/write-offs", { ...line, status: "APPROVED" }, { cookie: jar })).json()).toEqual({ waiting: true });
    expect(recorded).toEqual([line]);
    const own = await post("/api/bff/decisions", { id, approve: true }, { cookie: jar });
    expect([own.status, (await own.json()).code]).toEqual([409, "OWN_REQUEST"]);
    expect((await post("/api/bff/decisions", { id, approve: false }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/decisions", { id: "../../users", approve: true }, { cookie: jar })).status).toBe(400);
    expect((await post("/api/bff/decisions", { id, approve: false, note: "recount" }, { cookie: jar })).status).toBe(200);
    expect((await post("/api/bff/decisions", { id, approve: true }, { cookie: jar, origin: "http://evil.example" })).status).toBe(403);
    expect(calls.at(-1)?.path).toBe(`/api/v1/approvals/${id}/reject`);
  });

  it("renews access when it has run out, and ends after twelve hours whatever happens", async () => {
    const jar = cookieOf(await signIn());
    clock += 2 * 3600_000;
    const later = await fetch(base + "/api/bff/me", { headers: { cookie: jar } });
    expect(later.status).toBe(200);
    expect(calls.at(-1)?.token).toBe("A2");
    expect(later.headers.get("set-cookie")).toContain("stk_session=");
    clock += 11 * 3600_000;
    expect((await fetch(base + "/api/bff/me", { headers: { cookie: cookieOf(later) } })).status).toBe(401);
  });

  it("is rejected if missing or altered", async () => {
    expect((await fetch(base + "/api/bff/me")).status).toBe(401);
    const jar = cookieOf(await signIn());
    expect((await fetch(base + "/api/bff/me", { headers: { cookie: jar.slice(0, -4) + "AAAA" } })).status).toBe(401);
    const sealed = seal({ access: "a", refresh: "r", accessExpires: 0, ends: Date.now() + 1000, tenant: "hotel" }, secret);
    expect(open(sealed, "another-secret-another-secret-xx")).toBeNull();
  });

  it("shows a role kept as a code by an earlier sign-in in words", async () => {
    const session = { access: "A1", refresh: "R1", accessExpires: Date.now() + 3_600_000, ends: Date.now() + 3_600_000, tenant: "depot", workspace: { code: "depot", name: "The Depot", template: "warehouse", role: "STOCKLY_RECV" } };
    const jar = cookieOf(new Response(null, { headers: { "set-cookie": cookie(seal(session, secret), 3600, false) } }));
    const listed = await (await fetch(base + "/api/bff/workspaces", { headers: { cookie: jar, origin: base } })).json();
    expect(listed.workspaces[0].role).toBe("Receiving clerk");
  });

  it("is signed out at both ends", async () => {
    const jar = cookieOf(await signIn());
    const response = await post("/api/bff/sign-out", {}, { cookie: jar });
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(calls.at(-1)?.path).toBe("/api/v1/auth/logout");
  });
});

describe("where passwords are sent", () => {
  it("never leaves this machine unencrypted by accident", () => {
    expect(backendUrl("http://localhost:8083/")).toBe("http://127.0.0.1:8083");
    expect(backendUrl("https://api.example.com")).toBe("https://api.example.com");
    expect(() => backendUrl("http://api.example.com")).toThrow(/https/);
    expect(() => backendUrl("http://54.78.47.168:8083")).toThrow(/https/);
    expect(backendUrl("http://10.0.0.5:8083", true)).toBe("http://10.0.0.5:8083");
  });
});
