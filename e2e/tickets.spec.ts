// Ticketly inside the suite: its screens, run against the suite's BFF stood in for. Each "server function" is answered by name.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// A real sign-in is the first screen, so these start with Demo mode off, and without the offline cache so every request to the stand-in is seen.
test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });

const ME = { userId: "u1", email: "ama@addtechgh.com", name: "Ama Mensah", roles: ["AUTH_MANAGER"], permissions: [], modules: ["TICKETING"], organisation: "Addtech Ghana" };

const ticket = (n: number, over: Record<string, unknown> = {}) => ({
  id: `t${n}`, ticketNumber: `TKT-${1000 + n}`, title: `Ticket ${n}`, description: "Something is wrong", type: "INCIDENT", status: "OPEN", priority: "HIGH", channel: "WEB",
  requesterId: "u9", requesterName: "Kofi Client", requesterEmail: "kofi@client.example", assigneeId: null, assigneeName: null, assigneeEmail: null, categoryId: null, categoryName: null,
  parentTicketId: null, parentTicketNumber: null, referenceType: null, referenceId: null, referenceLabel: null, tags: [], metadata: null, dueDate: null, firstResponseAt: null,
  resolvedAt: null, closedAt: null, linkedJobId: null, externalId: null, externalSource: null, version: 1, commentCount: 0, attachmentCount: 0, subtaskCount: 0,
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ...over,
});
const page = (content: unknown[]) => ({ content, page: 0, size: 100, totalElements: content.length, totalPages: 1, first: true, last: true });

const org = (n: number, over: Record<string, unknown> = {}) => ({
  id: `c${n}`, code: `C${n}`, name: `Client ${n} Bank`, legalName: null, registrationNumber: null, taxId: null, email: `info@client${n}.example`, phone: "030 555 0100", website: null,
  status: "ACTIVE", memberCount: 2, addressId: null, address: "Osu, Accra", organizationGroupId: null, organizationGroupName: null, ...over,
});
const member = (n: number, over: Record<string, unknown> = {}) => ({
  id: `m${n}`, organizationId: "c1", kind: "USER", userId: `cu${n}`, contactId: null, firstName: `Member${n}`, lastName: "Client", email: `member${n}@client.example`, phone: null, status: "ACTIVE", ...over,
});
const person = (n: number, over: Record<string, unknown> = {}) => ({
  userId: `u${n + 1}`, userNumber: `U00${n}`, firstName: `Person${n}`, lastName: "Agent", email: `agent${n}@addtechgh.com`, phoneNumber: null, photoUrl: null, availabilityStatus: "AVAILABLE", openTicketCount: 3, ...over,
});
const profile = {
  userId: "u1", firstName: "Ama", lastName: "Mensah", email: "ama@addtechgh.com", phoneNumber: "024 555 0100", identificationNumber: null, userNumber: "U001", gender: null, dateOfBirth: null,
  defaultRole: "AUTH_MANAGER", isActive: true, createdAt: "2026-01-02T00:00:00Z", employmentProfileId: "e1", jobTitle: "Support lead", departmentId: "d1", departmentName: "Support",
  employmentType: "FULL_TIME", hireDate: "2024-01-02", probationEndDate: null, workLocation: "Accra", managerUserId: null, managerName: null,
};
const comment = (n: number, over: Record<string, unknown> = {}) => ({
  id: `k${n}`, ticketId: "t1", ticketNumber: "TKT-1001", authorId: n === 1 ? "u9" : "u2", authorName: n === 1 ? "Kofi Client" : "Esi Owusu", authorEmail: null, content: n === 1 ? "Please help, it is urgent" : "On it",
  internalNote: false, isPinned: false, attachmentIds: [], createdAt: new Date().toISOString(), updatedAt: null, ...over,
});
const metric = (value: number, comparison: number) => ({ value, comparisonValue: comparison, delta: value - comparison, percentChange: comparison ? Math.round(((value - comparison) / comparison) * 100) : null });
const overview = {
  from: "2026-12-01T00:00:00Z", to: "2026-12-08T00:00:00Z", compareFrom: "2026-11-24T00:00:00Z", compareTo: "2026-12-01T00:00:00Z",
  openTickets: metric(4, 2), resolvedTickets: metric(6, 3), averageFirstResponseMinutes: metric(35, 50),
  statusPulse: [{ status: "OPEN", count: 4, comparisonCount: 2, delta: 2, percentChange: 100 }, { status: "RESOLVED", count: 6, comparisonCount: 3, delta: 3, percentChange: 100 }],
};
/** What every screen gets unless a test says otherwise: enough for each to open. */
const DEFAULTS: Record<string, unknown> = {
  listTickets: page([ticket(1), ticket(2, { status: "IN_PROGRESS", assigneeName: "Esi Owusu" })]),
  getTicketsOverview: overview,
  getTicketsOverviewRange: overview,
  getAgentsOnDuty: { onDuty: 3, totalEmployees: 5, delta: 1 },
  listAlerts: [],
  listRoles: [{ id: "r1", name: "AUTH_MANAGER", alias: "Manager" }],
  listBanks: [],
  listTicketFieldValuesBatch: [],
  listTicketFieldDefinitions: [],
  listOrganizations: { content: [org(1), org(2, { status: "INACTIVE", organizationGroupId: "g1", organizationGroupName: "Retail banks" })], page: 0, size: 20, totalElements: 2, totalPages: 1, first: true, last: true },
  listOrganizationGroups: [{ id: "g1", name: "Retail banks", description: "All the branches", active: true, branchCount: 2 }],
  getOrganizationGroup: { id: "g1", name: "Retail banks", description: "All the branches", active: true, branchCount: 2 },
  getOrganization: org(1),
  listOrganizationMembers: { content: [member(1), member(2)], page: 0, size: 20, totalElements: 2, totalPages: 1, first: true, last: true },
  listPeople: { content: [person(1), person(2, { availabilityStatus: "OFFLINE", openTicketCount: 0 })], page: 0, size: 20, totalElements: 2, totalPages: 1, first: true, last: true },
  getMyProfile: profile,
  getTicketDetails: ticket(1, { assigneeId: "u2", assigneeName: "Esi Owusu", description: "The ATM at Osu is down" }),
  listTicketComments: { comments: [comment(1), comment(2, { internalNote: true, content: "Checked the cash cassette" })], currentUserId: "u1" },
  listTicketAttachments: [],
  getTicketHistory: [],
  searchTicketHistoryByField: [],
};

type Answers = Record<string, unknown | ((data: any) => unknown)>;

/** The BFF, stood in for: a signed-in person, and an answer for each server function by name (anything else is empty). */
async function serve(tab: Page, answers: Answers, me: object = ME) {
  const asked: { name: string; data: any }[] = [];
  await tab.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return json(200, me);
    if (path === "tickets/rpc") {
      const { name, data } = route.request().postDataJSON();
      asked.push({ name, data });
      const answer = name in answers ? answers[name] : name in DEFAULTS ? DEFAULTS[name] : [];
      return json(200, typeof answer === "function" ? (answer as (d: any) => unknown)(data) : answer);
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  return asked;
}

test("the dashboard greets the person and shows the week's figures", async ({ page: tab }) => {
  await serve(tab, {});
  await tab.goto("/#/tickets/dashboard");
  await expect(tab.getByRole("heading", { name: "Hello, Ama" })).toBeVisible();
  await expect(tab.getByText("Open tickets").first()).toBeVisible();
});

test("the tickets list shows the organisation's tickets, and a row opens its ticket", async ({ page: tab }) => {
  await serve(tab, {});
  await tab.goto("/#/tickets/ticket-management");
  await expect(tab.getByRole("heading", { name: "Tickets" }).first()).toBeVisible();
  await expect(tab.getByText("TKT-1001").first()).toBeVisible();
  await expect(tab.getByText("TKT-1002").first()).toBeVisible();
  await tab.getByText("TKT-1001").first().click();
  await expect(tab).toHaveURL(/#\/tickets\/ticket-management\/t1$/);
  await expect(tab.getByText("The ATM at Osu is down").first()).toBeVisible();
});

test("a ticket shows what was said on it, including the internal note", async ({ page: tab }) => {
  await serve(tab, {});
  await tab.goto("/#/tickets/ticket-management/t1");
  await tab.getByRole("button", { name: /^Communications/ }).click();
  await expect(tab.getByText("Please help, it is urgent")).toBeVisible();
  await tab.getByRole("button", { name: /^Internal Notes/ }).click();
  await expect(tab.getByText("Checked the cash cassette")).toBeVisible();
});

test("a ticket's status is changed from its status menu, and the change is sent as the ticket and the new status", async ({ page: tab }) => {
  const asked = await serve(tab, { changeTicketStatus: (d: any) => ticket(1, { status: d.status }) });
  await tab.goto("/#/tickets/ticket-management/t1");
  await tab.getByRole("button", { name: "Registered" }).click();
  await tab.getByRole("menuitem", { name: "In Progress" }).click();
  await expect.poll(() => asked.find((a) => a.name === "changeTicketStatus")).toBeTruthy();
  expect(asked.find((a) => a.name === "changeTicketStatus")?.data).toMatchObject({ ticketId: "t1", status: "IN_PROGRESS" });
});

test("clients: the list, a client with its members, and a group", async ({ page: tab }) => {
  await serve(tab, {});
  await tab.goto("/#/tickets/clients");
  await expect(tab.getByText("Client 1 Bank").first()).toBeVisible();
  await expect(tab.getByText("Retail banks").first()).toBeVisible();
  await tab.goto("about:blank");
  await tab.goto("/#/tickets/clients/c1");
  await expect(tab.getByText("Client 1 Bank").first()).toBeVisible();
  await expect(tab.getByText("Member1 Client").first()).toBeVisible();
  await tab.goto("about:blank");
  await tab.goto("/#/tickets/clients/groups/g1");
  await expect(tab.getByText("Retail banks").first()).toBeVisible();
});

test("people: the directory lists the team with their availability", async ({ page: tab }) => {
  await serve(tab, {});
  await tab.goto("/#/tickets/user-management");
  await expect(tab.getByRole("heading", { name: "People" }).first()).toBeVisible();
  await expect(tab.getByText("Person1 Agent").first()).toBeVisible();
  await expect(tab.getByText("Person2 Agent").first()).toBeVisible();
});

test("settings shows the person's own profile", async ({ page: tab }) => {
  await serve(tab, {});
  await tab.goto("/#/tickets/settings");
  await expect(tab.getByRole("heading", { name: "Settings" }).first()).toBeVisible();
  await expect(tab.locator('input[value="Support lead"]')).toHaveCount(1);
});

test("reporting opens with the team's figures", async ({ page: tab }) => {
  await serve(tab, {});
  await tab.goto("/#/tickets/reporting");
  await expect(tab.getByRole("heading", { name: "Reporting" }).first()).toBeVisible();
});

test("an organisation with only tickets signs in straight to Tickets, and its app switcher has nothing else to offer", async ({ page: tab }) => {
  let signedIn = false;
  await tab.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return signedIn ? json(200, ME) : json(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return (signedIn = true), json(200, ME);
    if (path === "tickets/rpc") {
      const { name } = route.request().postDataJSON();
      return json(200, name in DEFAULTS ? DEFAULTS[name] : []);
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await tab.goto("/");
  await tab.getByLabel("Email or username").fill("ama@addtechgh.com");
  await tab.getByLabel("Password").fill("right");
  await tab.getByRole("button", { name: "Sign in" }).click();
  await expect(tab).toHaveURL(/#\/tickets\/dashboard$/);
  await expect(tab.getByRole("heading", { name: "Hello, Ama" })).toBeVisible();
  // Only Tickets is theirs: there is nothing to switch to.
  await expect(tab.getByRole("button", { name: "Switch app" })).toHaveCount(0);
});

test("an organisation with all three parts offers them from Tickets, and a person whose organisation lacks Tickets is sent away", async ({ page: tab }) => {
  const all = { ...ME, roles: ["ADMIN"], permissions: ["POS_SELL"], modules: ["STOCKLY", "POS", "TICKETING"] };
  await serve(tab, {}, all);
  await tab.goto("/#/tickets/dashboard");
  await tab.getByRole("button", { name: "Switch app" }).click();
  const apps = tab.getByRole("navigation", { name: "Apps" });
  await expect(apps.getByRole("link")).toHaveText([/POS/, /Tickets/, /Stockly/]);
  expect((await new AxeBuilder({ page: tab }).include("nav[aria-label=Apps]").analyze()).violations).toEqual([]);
});

test("a modal opens over the page, styled: it is fixed in the window with a solid background, inside the app's root", async ({ page: tab }) => {
  await serve(tab, {});
  await tab.goto("/#/tickets/ticket-management");
  await tab.getByRole("button", { name: /Log Ticket/i }).first().click();
  const dialog = tab.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // The page's own styles must reach it (it is drawn outside the page's root unless told otherwise).
  const look = await dialog.evaluate((el) => {
    const s = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return { position: s.position, background: s.backgroundColor, inRoot: !!el.closest('[data-app="tickets"]'), top: box.top, bottom: box.bottom, height: window.innerHeight };
  });
  expect(look.inRoot).toBe(true);
  expect(look.position).toBe("fixed");
  expect(look.background).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  expect(look.top).toBeGreaterThanOrEqual(0);
  expect(look.bottom).toBeLessThanOrEqual(look.height + 1);
  await tab.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("a menu opens styled too: drawn inside the app's root, not at the end of the page", async ({ page: tab }) => {
  await serve(tab, { changeTicketStatus: (d: any) => ticket(1, { status: d.status }) });
  await tab.goto("/#/tickets/ticket-management/t1");
  await tab.getByRole("button", { name: "Registered" }).click();
  const menu = tab.getByRole("menu");
  await expect(menu).toBeVisible();
  const look = await menu.evaluate((el) => ({ inRoot: !!el.closest('[data-app="tickets"]'), background: getComputedStyle(el).backgroundColor }));
  expect(look.inRoot).toBe(true);
  expect(look.background).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
});

/** The BFF with nobody signed in until sign-in is posted: what it was sent, and what to answer. */
async function signedOutServer(tab: Page, answer: (body: any) => { status?: number; body: unknown }) {
  const sent: { path: string; body: any }[] = [];
  let signedIn = false;
  await tab.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    if (path === "me") return signedIn ? json(200, ME) : json(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") {
      sent.push({ path, body });
      const out = answer(body);
      if (!out.status || out.status === 200) signedIn = !("choose" in (out.body as object));
      return json(out.status ?? 200, out.body);
    }
    if (path === "sign-out") return (signedIn = false), json(200, { signedOut: true });
    if (path === "forgot") return sent.push({ path, body }), json(200, { sent: true });
    if (path === "tickets/rpc") return json(200, route.request().postDataJSON().name in DEFAULTS ? DEFAULTS[route.request().postDataJSON().name] : []);
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  return sent;
}

test("Tickets has its own sign-in, not the suite's: nobody signed in is shown Ticketly's login, and signing in opens the dashboard", async ({ page: tab }) => {
  const sent = await signedOutServer(tab, () => ({ body: ME }));
  await tab.goto("/#/tickets/dashboard");
  await expect(tab.getByRole("heading", { name: /Sign in to your workspace/ })).toBeVisible();
  await expect(tab.getByText("Every ticket,")).toBeVisible();
  // Ticketly's own page: no self-registration link, and Keep me signed in is there, unticked.
  await expect(tab.getByText("Create an account")).toHaveCount(0);
  await expect(tab.getByLabel("Keep me signed in")).not.toBeChecked();
  await tab.getByLabel("Email").fill("ama@addtechgh.com");
  await tab.getByLabel("Password", { exact: true }).fill("right");
  await tab.getByLabel("Keep me signed in").check();
  await tab.getByRole("button", { name: "Continue" }).click();
  await expect(tab.getByRole("heading", { name: "Hello, Ama" })).toBeVisible();
  await expect(tab).toHaveURL(/#\/tickets\/dashboard$/);
  expect(sent[0].body).toEqual({ email: "ama@addtechgh.com", password: "right", remember: true });
});

test("someone in more than one organisation chooses which to sign in to", async ({ page: tab }) => {
  const sent = await signedOutServer(tab, (body) =>
    body.organisation ? { body: ME } : { body: { choose: [{ code: "addtech", name: "Addtech Ghana", template: null, role: "Manager", modules: ["TICKETING"] }, { code: "lodge", name: "Coastal Lodge", template: null, role: "Cook" }] } },
  );
  await tab.goto("/#/tickets");
  await tab.getByLabel("Email").fill("ama@addtechgh.com");
  await tab.getByLabel("Password", { exact: true }).fill("right");
  await tab.getByRole("button", { name: "Continue" }).click();
  await expect(tab.getByRole("heading", { name: /Which one/ })).toBeVisible();
  await tab.getByRole("button", { name: /Addtech Ghana/ }).click();
  await expect(tab.getByRole("heading", { name: "Hello, Ama" })).toBeVisible();
  expect(sent.at(-1)?.body).toMatchObject({ organisation: "addtech" });
});

test("a wrong password says so on Ticketly's own page", async ({ page: tab }) => {
  await signedOutServer(tab, () => ({ status: 401, body: { code: "BAD_CREDENTIALS", message: "Wrong email or password." } }));
  await tab.goto("/#/tickets");
  await tab.getByLabel("Email").fill("ama@addtechgh.com");
  await tab.getByLabel("Password", { exact: true }).fill("nope");
  await tab.getByRole("button", { name: "Continue" }).click();
  await expect(tab.getByText("Wrong email or password.")).toBeVisible();
  await expect(tab.getByRole("heading", { name: /Sign in to your workspace/ })).toBeVisible();
});

test("Forgot password is Ticketly's own recovery page, which asks the suite to email the link", async ({ page: tab }) => {
  const sent = await signedOutServer(tab, () => ({ body: ME }));
  await tab.goto("/#/tickets");
  await tab.getByRole("link", { name: "Forgot password?" }).click();
  await expect(tab).toHaveURL(/#\/tickets\/forgot$/);
  await expect(tab.getByRole("heading", { name: /Reset your/ })).toBeVisible();
  await tab.getByLabel("Email").fill("ama@addtechgh.com");
  await tab.getByRole("button", { name: "Send recovery link" }).click();
  await expect(tab.getByText(/Reset link sent to/)).toContainText("ama@addtechgh.com");
  expect(sent.find((s) => s.path === "forgot")?.body).toEqual({ email: "ama@addtechgh.com" });
});

test("signing out returns to Tickets' own sign-in", async ({ page: tab }) => {
  await signedOutServer(tab, () => ({ body: ME }));
  await tab.goto("/#/tickets");
  await tab.getByLabel("Email").fill("ama@addtechgh.com");
  await tab.getByLabel("Password", { exact: true }).fill("right");
  await tab.getByRole("button", { name: "Continue" }).click();
  await expect(tab.getByRole("heading", { name: "Hello, Ama" })).toBeVisible();
  await tab.getByRole("button", { name: "Sign out" }).first().click();
  await expect(tab.getByRole("heading", { name: /Sign in to your workspace/ })).toBeVisible();
});

test("someone whose organisation has no Tickets is taken to the app it does have", async ({ page: tab }) => {
  await serve(tab, {}, { ...ME, roles: ["ADMIN"], permissions: ["POS_SELL"], modules: ["STOCKLY", "POS"] });
  await tab.goto("/#/tickets/dashboard");
  // Sent to Stockly (which, with no workspace open in this mock, then shows its own sign-in): the address is only briefly /app/dashboard.
  await expect(tab).not.toHaveURL(/tickets/);
});
