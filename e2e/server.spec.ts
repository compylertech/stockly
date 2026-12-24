// Staff sign-in into the ordinary Stockly screens, with the BFF stood in for. The BFF is tested in services/bff-stock.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// A real sign-in is the first screen, so these start with Demo mode off.
test.use({ storageState: { cookies: [], origins: [] } });

// Without the offline cache, so every request to the stand-in is seen.
test.use({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });

const COOK = ["INVENTORY_RECORD_USE", "INVENTORY_WRITEOFF_REQUEST"];
const SUPERVISOR = ["APPROVAL_REQUEST_READ", "APPROVAL_REQUEST_DECIDE", "HR_DEPARTMENT_ACCESS_ALL"];

interface Stand {
  permissions?: string[];
  role?: string;
  organisations?: { code: string; name: string; template: string }[];
  /** The parts of the suite the organisation has; left out, the role decides. */
  modules?: string[];
}

async function standIn(page: Page, { permissions = COOK, role = "STOCKLY_KITCHEN", organisations, modules }: Stand = {}) {
  const sent: Record<string, unknown>[] = [];
  let signedIn = "";
  let onHand = 24000;
  let lost = false;
  const list = organisations ?? [{ code: "elysium", name: "Elysium Test Hotel", template: "hospitality" }];
  const waiting = [
    {
      id: "w1",
      itemId: "i",
      locationId: "l",
      quantity: 2000,
      reason: "spilled",
      status: "PENDING",
      requestedBy: "Yaw Boateng",
      requestedAt: new Date().toISOString(),
      mine: false,
      decisionNote: null,
    },
  ];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").pop()!;
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : {};
    const me = { userId: "u1", email: "esi@example.invalid", name: "Esi Owusu", roles: [role], permissions, departmentName: "Kitchen", ...(modules && { modules }) };
    if (path === "sign-in") {
      if (body.password !== "right") return reply(401, { code: "BAD_CREDENTIALS", message: "Wrong email or password." });
      if (list.length > 1 && !body.organisation) return reply(200, { choose: list.map(({ code, name }) => ({ code, name })) });
      signedIn = body.organisation ?? list[0].code;
      return reply(200, me);
    }
    if (path === "sign-out") return (signedIn = ""), reply(200, { signedOut: true });
    if (!signedIn) return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "me") return reply(200, me);
    if (path === "movements") {
      sent.push(body);
      // The first reply is lost on the way back.
      if (!lost) return (lost = true), route.abort();
      if (body.quantity > onHand) return reply(409, { code: "INSUFFICIENT_STOCK", message: "Not enough stock" });
      onHand -= body.quantity;
      return reply(200, { onHand, alreadyRecorded: false });
    }
    if (path === "write-offs") {
      sent.push(body);
      waiting.push({ ...waiting[0], id: "w2", quantity: body.quantity, reason: body.reason, requestedBy: "Esi Owusu", mine: true });
      return reply(200, { waiting: true });
    }
    if (path === "decisions") {
      sent.push(body);
      waiting.splice(
        waiting.findIndex((w) => w.id === body.id),
        1,
      );
      return reply(200, { decided: true });
    }
    const organisation = list.find((o) => o.code === signedIn)!;
    return reply(200, {
      organisation: organisation.code,
      settings: { name: organisation.name, short: "XX", template: organisation.template },
      me,
      departments: [{ id: "d1", name: "Kitchen" }],
      locations: [{ id: "l", name: "Kitchen Store" }],
      stocks: [{ itemId: "i", locationId: "l", onHand }],
      items: [{ id: "i", sku: "KIT-RICE", name: "Rice", department: "Kitchen", metadata: { unit: "kg", factor: 1000, reorder: 5, cost: 14, home: "l" } }],
      movements: [],
      waiting: permissions.includes("APPROVAL_REQUEST_READ") ? waiting : [],
      mine: waiting.filter((w) => w.mine),
    });
  });
  return sent;
}

async function signIn(page: Page, password = "right") {
  await page.getByLabel("Email").fill("esi@example.invalid");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

const pages = (page: Page) => page.getByRole("navigation", { name: "Pages" });
const riceRow = (page: Page) => page.getByRole("row", { name: /KIT-RICE/ });

test("signing in on Stockly's own page lands in Stockly, even when the organisation has Frontdesk and the other apps", async ({ page }) => {
  await standIn(page, { modules: ["STOCKLY", "POS", "TICKETING", "FRONTDESK"] });
  await page.goto("/");
  await signIn(page);
  await expect(page.getByRole("heading", { name: /Esi$/ })).toBeVisible();
  await expect(page).toHaveURL(/#\/app\/dashboard$/);
});

test("signs in on the first screen into the Stockly dashboard, and out again", async ({ page }) => {
  await standIn(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in to Stockly." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in with a staff account" })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await signIn(page, "wrong");
  await expect(page.getByRole("alert")).toHaveText("Wrong email or password.");
  await expect(page.getByLabel("Password")).toHaveValue("");

  await signIn(page);
  await expect(page.getByRole("heading", { name: /Esi$/ })).toBeVisible();
  await expect(page.getByText("Elysium Test Hotel").first()).toBeVisible();
  await expect(pages(page).getByRole("link")).toHaveText(["Overview", "Stock"]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // A reload returns to the same place, and none of the server's records are kept in the browser.
  await page.reload();
  await expect(pages(page)).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toMatch(/Rice|Esi|Elysium Test/);
  // Signing out is in the page, with no reload; the app switcher must not still name the organisation of whoever was signed in.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to Stockly." })).toBeVisible();
  await page.getByRole("button", { name: "Switch app" }).click();
  await expect(page.getByRole("navigation", { name: "Apps" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Apps" })).not.toContainText(/Elysium/i);
  await page.goto("/#/app/dashboard");
  await expect(pages(page)).toHaveCount(0);
});

test("records use and asks for a write-off, retrying safely after a lost reply", async ({ page }) => {
  const sent = await standIn(page);
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Stock" }).click();
  await expect(riceRow(page)).toContainText("24 kg");
  const record = page.getByRole("button", { name: "Record movement of Rice" });
  const dialog = page.getByRole("dialog");
  await record.click();
  await dialog.getByLabel(/Measured quantity/).fill("1.5");
  await dialog.getByRole("button", { name: "Post movement" }).click();
  await expect(dialog.getByRole("alert")).toContainText("it won't be counted twice");
  await dialog.getByRole("button", { name: "Post movement" }).click();
  await expect(dialog).toBeHidden();
  await expect(riceRow(page)).toContainText("22.5 kg");
  expect(sent[0]).toMatchObject({ kind: "USE", quantity: 1500 });
  expect(sent[1].requestId).toBe(sent[0].requestId);

  await record.click();
  await dialog.getByLabel("What happened").selectOption("waste");
  await dialog.getByLabel(/Measured quantity/).fill("0.5");
  await dialog.getByRole("button", { name: "Send for approval" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Say what happened.");
  await dialog.getByLabel(/Reason/).fill("burnt");
  await dialog.getByRole("button", { name: "Send for approval" }).click();
  await expect(dialog).toBeHidden();
  expect(sent[2]).toMatchObject({ quantity: 500, reason: "burnt" });
  // Nothing moves until someone approves.
  await expect(riceRow(page)).toContainText("22.5 kg");
});

test("a supervisor gets Approvals and rejects with a reason", async ({ page }) => {
  const sent = await standIn(page, { permissions: SUPERVISOR, role: "STOCKLY_MGR" });
  await page.goto("/");
  await signIn(page);
  await expect(page.getByRole("button", { name: "Record movement" })).toHaveCount(0);
  await pages(page)
    .getByRole("link", { name: /Approvals/ })
    .click();
  await page.getByRole("listitem", { name: /Rice/ }).getByRole("button", { name: "Reject" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Reject" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Say why you're rejecting it.");
  await dialog.getByLabel("Note").fill("Recount first");
  await dialog.getByRole("button", { name: "Reject" }).click();
  await expect(page.getByText("Nothing waiting")).toBeVisible();
  expect(sent).toEqual([{ id: "w1", approve: false, note: "Recount first" }]);
});

test("someone with two accounts chooses the workspace, and each looks like its own", async ({ page }) => {
  await standIn(page, {
    organisations: [
      { code: "elysium", name: "Elysium Test Hotel", template: "hospitality" },
      { code: "gryd", name: "Gryd Test", template: "warehouse" },
    ],
  });
  await page.goto("/");
  await signIn(page);
  const choice = page.getByRole("region", { name: "Choose a workspace" });
  await expect(choice.getByRole("button", { name: "Elysium Test Hotel" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await choice.getByRole("button", { name: "Gryd Test" }).click();
  await expect(page.getByText("Warehouse & distribution")).toBeVisible();
  await expect(page.getByText("Gryd Test").first()).toBeVisible();
});

test("says so when there is no server", async ({ page }) => {
  await page.route("**/api/bff/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("The server couldn't be reached.")).toBeVisible();
});

test("the first administrator of a new organisation sets its workspace up", async ({ page }) => {
  const permissions = ["HR_DEPARTMENT_WRITE", "INVENTORY_LOCATION_WRITE", "AUTH_ROLE_WRITE"];
  let made: Record<string, any> | null = null;
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").pop()!;
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const me = { userId: "u1", email: "admin@example.invalid", name: "Test Admin", roles: ["ADMIN"], permissions, departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "workspace-setup") return (made = route.request().postDataJSON()), reply(200, { setUp: true });
    return reply(200, {
      organisation: "lodge",
      settings: made ? { name: made.name, short: made.shortName, template: made.template } : {},
      me,
      departments: (made?.departments ?? []).map((name: string, i: number) => ({ id: "d" + i, name })),
      locations: (made?.stores ?? []).map((name: string, i: number) => ({ id: "l" + i, name })),
      stocks: [],
      items: [],
      movements: [],
      waiting: [],
      mine: [],
    });
  });
  await page.goto("/");
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Set up your workspace." })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByRole("alert")).toHaveText("Enter the organisation's name.");

  await page.getByLabel("Organisation name").fill("Coastal Lodge");
  const plan = page.getByRole("region", { name: "What will be created" });
  await expect(plan).toContainText("Kitchen Store");
  await page.getByText("Warehouse & distribution", { exact: true }).click();
  await expect(plan).toContainText("Receiving dock");
  await page.getByRole("button", { name: "Create workspace" }).click();

  await expect(pages(page)).toBeVisible();
  await expect(page.getByText("Coastal Lodge").first()).toBeVisible();
  expect(made).toMatchObject({ name: "Coastal Lodge", shortName: "CL", template: "warehouse", currency: "GHS" });
  expect(made!.roles.find((r: { key: string }) => r.key === "recv").abilities).toContain("stock.receive");
});

const ADMIN = [
  "AUTH_USER_WRITE",
  "HR_EMPLOYMENT_WRITE",
  "INVENTORY_LOCATION_ADMIN",
  "INVENTORY_ITEM_WRITE",
  "INVENTORY_ITEM_UPDATE",
  "INVENTORY_RECORD_RECEIPT",
  "HR_DEPARTMENT_ACCESS_ALL",
];

test("an administrator adds staff through HR and adds a catalogue item", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const items: object[] = [];
  const people = [
    {
      userId: "u9",
      name: "Old Hand",
      email: "old@example.invalid",
      roleKey: "store",
      departmentId: null,
      jobTitle: null,
      employmentStatus: null,
      profileId: null,
      storeIds: ["l"],
    },
  ];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = { userId: "u1", email: "admin@example.invalid", name: "Test Admin", roles: ["ADMIN"], permissions: ADMIN, departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (body) sent.push({ path, ...body });
    if (path === "staff" && body) return reply(200, { invited: true });
    if (path === "staff") return reply(200, { roles: [{ key: "store", label: "Stores / Receiving" }], people, others: [] });
    if (path === "items") {
      const { sku, name, unit, factor, reorder, cost, home } = body!;
      items.push({ id: "i1", sku, name, department: "Kitchen", metadata: { unit, factor, reorder, cost, home } });
      return reply(200, { saved: true });
    }
    return reply(200, {
      organisation: "lodge",
      settings: { name: "Coastal Lodge", short: "CL", template: "hospitality" },
      me,
      departments: [{ id: "d1", name: "Kitchen" }],
      locations: [{ id: "l", name: "Main Store" }],
      stocks: [],
      items,
      movements: [],
      waiting: [],
      mine: [],
    });
  });
  await page.goto("/");
  await signIn(page);

  await pages(page).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Staff" }).click();
  await expect(page.getByRole("listitem", { name: "Old Hand" })).toContainText("No HR record");
  await page.getByRole("button", { name: "Add staff" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Enter their first and last name.");
  await dialog.getByLabel("First name").fill("Yaa");
  await dialog.getByLabel("Last name").fill("Test");
  await dialog.getByLabel("Email").fill("yaa@example.invalid");
  await dialog.getByLabel("Role").selectOption("store");
  await dialog.getByLabel("Department").selectOption("d1");
  await dialog.getByLabel("Reports to").selectOption("u9");
  await dialog.getByLabel("Main Store").check();
  expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({
    path: "staff",
    email: "yaa@example.invalid",
    roleKey: "store",
    departmentId: "d1",
    managerUserId: "u9",
    storeIds: ["l"],
  });

  await pages(page).getByRole("link", { name: "Stock" }).click();
  await page.getByRole("button", { name: "Add Stock Item" }).first().click();
  await expect(dialog.getByLabel("Track expiry dates")).toHaveCount(0);
  await dialog.getByLabel("Name").fill("Basmati rice");
  await dialog.getByLabel("SKU").fill("kit-bas");
  await dialog.getByLabel("Stock unit", { exact: true }).selectOption("kg");
  await dialog.getByLabel("Owned by").selectOption({ index: 1 });
  await dialog.getByLabel("Storage location").selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Add stock item" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "items", sku: "KIT-BAS", unit: "kg", factor: 1000, departmentId: "d1", home: "l" });
  await page.getByRole("tab", { name: /Catalogue/ }).click();
  await expect(page.getByRole("row", { name: /KIT-BAS/ })).toBeVisible();
});

test("the emailed link sets a password", async ({ page }) => {
  const sent: object[] = [];
  // The link is usable: checked before the form is shown.
  await page.route("**/api/bff/password-link**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: '{"valid":true}' }));
  await page.route("**/api/bff/password", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 200, contentType: "application/json", body: '{"set":true}' });
  });
  await page.goto("/reset-password?token=abc123&tenant=lodge");
  await expect(page.getByRole("heading", { name: "Choose your password." })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByLabel("New password").fill("long enough");
  await page.getByLabel("Type it again").fill("different one");
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page.getByRole("alert")).toHaveText("The two passwords don't match.");
  await page.getByLabel("Type it again").fill("long enough");
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page.getByRole("heading", { name: "Your password is set." })).toBeVisible();
  expect(sent).toEqual([{ token: "abc123", organisation: "lodge", password: "long enough" }]);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/#\/server$/);
});

test("an administrator ends employment, rehires, and gives an existing account access", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const kofi = { userId: "u2", name: "Kofi Test", email: "kofi@example.invalid", departmentId: "d1", jobTitle: "Storekeeper" };
  const working = { ...kofi, roleKey: "store", employmentStatus: "ACTIVE", profileId: "p1", storeIds: ["l"] };
  let employed = true;
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = { userId: "u1", email: "admin@example.invalid", name: "Test Admin", roles: ["ADMIN"], permissions: ADMIN, departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (body) sent.push({ path, ...body });
    if (path === "staff/change") return reply(200, { changed: true });
    if (path === "staff/suspend") return (working.employmentStatus = body!.suspended ? "SUSPENDED" : "ACTIVE"), reply(200, { suspended: body!.suspended });
    if (path === "staff/end") return (employed = false), reply(200, { ended: true });
    if (path === "staff/access") return (employed = true), reply(200, { given: true });
    if (path === "staff" && body) return reply(409, { code: "EMAIL_IN_USE", message: "Someone here already uses that email address." });
    if (path === "staff")
      return reply(200, {
        roles: [{ key: "store", label: "Stores / Receiving" }],
        people: employed ? [working] : [],
        others: employed ? [] : [{ ...kofi, employmentStatus: "TERMINATED", accountOn: false }],
      });
    return reply(200, {
      organisation: "lodge",
      settings: { name: "Coastal Lodge", short: "CL", template: "hospitality" },
      me,
      departments: [{ id: "d1", name: "Kitchen" }],
      locations: [{ id: "l", name: "Main Store" }],
      stocks: [],
      items: [],
      movements: [],
      waiting: [],
      mine: [],
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Staff" }).click();
  const dialog = page.getByRole("dialog");

  await page.getByRole("button", { name: "Change Kofi Test's role and stores" }).click();
  await expect(dialog.getByLabel("Main Store")).toBeChecked();
  await dialog.getByLabel("Main Store").uncheck();
  await dialog.getByLabel("Department").selectOption("");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "staff/change", userId: "u2", roleKey: "store", departmentId: null, storeIds: [] });

  await page.getByRole("button", { name: "Suspend Kofi Test" }).click();
  await expect(dialog).toContainText("role and stores are kept");
  expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Suspend" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "staff/suspend", profileId: "p1", suspended: true });
  await expect(page.getByRole("listitem", { name: "Kofi Test" })).toContainText("suspended");
  await page.getByRole("button", { name: "Lift Kofi Test's suspension" }).click();
  await dialog.getByRole("button", { name: "Lift suspension" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "staff/suspend", suspended: false });

  await page.getByRole("button", { name: "End Kofi Test's employment" }).click();
  await expect(dialog).toContainText("signed out at once");
  await dialog.getByLabel("Reason").fill("Moved away");
  await dialog.getByRole("button", { name: "End employment" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "staff/end", profileId: "p1", reason: "Moved away" });
  await expect(page.getByRole("listitem", { name: "Kofi Test" })).toContainText("Employment ended");

  await page.getByRole("button", { name: "Give Kofi Test access" }).click();
  await dialog.getByLabel("Role").selectOption("store");
  await dialog.getByRole("button", { name: "Give access" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Confirm that they are employed again.");
  await expect(dialog).toContainText("switches it back on");
  await dialog.getByLabel(/They are employed again/).check();
  expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Give access" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "staff/access", email: "kofi@example.invalid", roleKey: "store", rehire: true });

  await page.getByRole("button", { name: "Add staff" }).click();
  await dialog.getByLabel("First name").fill("Ama");
  await dialog.getByLabel("Last name").fill("Known");
  await dialog.getByLabel("Email").fill("ama@example.invalid");
  await dialog.getByLabel("Role").selectOption("store");
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  await dialog.getByRole("button", { name: "Give that account access instead" }).click();
  await expect(dialog).toContainText("Give ama@example.invalid access");
});

test("a transfer shows as one line and can be sent back, once someone approves", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const waiting: object[] = [];
  const at = new Date().toISOString();
  const half = { itemId: "i", quantity: 3000, reason: "Transfer: for the bar", at, actorId: "u2", actorName: "Yaw Boateng", referenceId: "t1" };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const permissions = ["INVENTORY_RECORD_TRANSFER", "INVENTORY_RECORD_RETURN", "HR_DEPARTMENT_ACCESS_ALL"];
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Test", roles: ["STOCKLY_STORE"], permissions, departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (body) sent.push({ path, ...body });
    if (path === "movements") return reply(200, { onHand: 1, alreadyRecorded: false });
    if (path === "reversals") {
      waiting.push({
        id: "a1",
        itemId: "i",
        locationId: "bar",
        toLocationId: "main",
        reverses: "m-out",
        quantity: 3000,
        reason: "Reversal: wrong store",
        status: "PENDING",
        requestedBy: "Kofi Test",
        requestedAt: at,
        mine: true,
        decisionNote: null,
      });
      return reply(200, { waiting: true });
    }
    return reply(200, {
      organisation: "elysium",
      settings: { name: "Elysium Test", short: "ET", template: "hospitality" },
      me,
      departments: [{ id: "d1", name: "Kitchen" }],
      locations: [
        { id: "main", name: "Main Store" },
        { id: "bar", name: "Bar Store" },
      ],
      stocks: [
        { itemId: "i", locationId: "main", onHand: 7000 },
        { itemId: "i", locationId: "bar", onHand: 3000 },
      ],
      items: [{ id: "i", sku: "KIT-RICE", name: "Rice", department: "Kitchen", metadata: { unit: "kg", factor: 1000, home: "main" } }],
      movements: [
        { ...half, id: "m-in", locationId: "bar", type: "INBOUND" },
        { ...half, id: "m-out", locationId: "main", type: "OUTBOUND" },
      ],
      waiting: [],
      mine: waiting,
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Stock" }).click();
  await page.getByRole("tab", { name: /Movement ledger/ }).click();
  const line = page.getByRole("row", { name: /Transfer/ });
  await expect(line).toHaveCount(1);
  await expect(line.getByRole("cell", { name: "Main Store" })).toBeVisible();
  await expect(line.getByRole("cell", { name: "Bar Store" })).toBeVisible();

  await page.getByRole("button", { name: "Record movement", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("What happened").selectOption("transfer");
  await dialog.getByLabel(/^From/).selectOption("main");
  await dialog.getByLabel(/^To/).selectOption("main");
  await dialog.getByLabel(/Measured quantity/).fill("2");
  await dialog.getByRole("button", { name: "Post movement" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Choose a different place to move it to.");
  await dialog.getByLabel(/^To/).selectOption("bar");
  await dialog.getByRole("button", { name: "Post movement" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "movements", kind: "TRANSFER", locationId: "main", toLocationId: "bar", quantity: 2000 });

  await line.getByRole("button", { name: /^Reverse/ }).click();
  await dialog.getByLabel("What was wrong").fill("wrong store");
  await dialog.getByRole("button", { name: "Send for approval" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "reversals", movementId: "m-out", reason: "wrong store" });
  await expect(page.getByRole("row", { name: /Reversal waiting/ })).toBeVisible();
});

test("counts a store: a draft, then a submission whose difference waits for approval", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const counts: Record<string, any>[] = [];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const permissions = ["INVENTORY_COUNT_SUBMIT", "HR_DEPARTMENT_ACCESS_ALL"];
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Test", roles: ["STOCKLY_STORE"], permissions, departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (body) sent.push({ path, ...body });
    if (path === "counts") {
      counts.length = 0;
      counts.push({
        id: body!.submit ? "c2" : "c1",
        number: "SC-0001",
        locationId: body!.locationId,
        status: body!.submit ? "SUBMITTED" : "DRAFT",
        blind: body!.blind,
        partial: body!.partial,
        createdBy: "u1",
        createdByName: "Kofi Test",
        savedAt: new Date().toISOString(),
        lines: body!.lines,
      });
      return reply(200, { saved: true });
    }
    return reply(200, {
      organisation: "elysium",
      settings: { name: "Elysium Test", short: "ET", template: "hospitality" },
      me,
      departments: [{ id: "d1", name: "Kitchen" }],
      locations: [{ id: "main", name: "Main Store" }],
      stocks: [{ itemId: "i", locationId: "main", onHand: 7000 }],
      items: [{ id: "i", sku: "KIT-RICE", name: "Rice", department: "Kitchen", metadata: { unit: "kg", factor: 1000, home: "main" } }],
      movements: [],
      waiting: [],
      mine: [],
      counts,
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Stock counts" }).click();
  await page.getByLabel("Rice counted").fill("6.5");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved.")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ path: "counts", submit: false, locationId: "main", lines: [{ itemId: "i", expected: 7000, counted: 6500 }] });
  await page.getByLabel("Rice counted").fill("6.5");
  await page.getByRole("button", { name: "Submit count" }).click();
  await expect(page.getByText("1 difference sent for review")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ submit: true, lines: [{ counted: 6500 }] });
  expect(sent.at(-1)!.requestId).not.toBe(sent[0].requestId);
  await expect(page.getByRole("row", { name: /SC-0001/ })).toBeVisible();
});

test("writes a recipe, has someone else activate it, and records a sale", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const recipes: Record<string, any>[] = [];
  let decides = false;
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const permissions = ["HR_DEPARTMENT_ACCESS_ALL", "INVENTORY_ITEM_WRITE", "INVENTORY_ITEM_UPDATE", "INVENTORY_RECORD_USE"];
    if (decides) permissions.push("APPROVAL_REQUEST_DECIDE");
    const me = { userId: decides ? "u2" : "u1", email: "k@example.invalid", name: "Kofi Test", roles: ["STOCKLY_SUP"], permissions, departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "sign-out") return reply(200, { signedOut: true });
    if (body) sent.push({ path, ...body });
    if (path === "recipes") {
      recipes.push({ ...body, id: "r1", active: false, editedBy: "u1", activatedBy: null, activatedAt: null });
      return reply(200, { saved: true });
    }
    if (path === "recipes/active") return (recipes[0].active = body!.active), reply(200, { active: body!.active });
    if (path === "recipes/use") return reply(200, { recorded: true });
    return reply(200, {
      organisation: "elysium",
      settings: { name: "Elysium Test", short: "ET", template: "hospitality" },
      me,
      departments: [{ id: "d1", name: "Kitchen" }],
      locations: [{ id: "main", name: "Kitchen Store" }],
      stocks: [{ itemId: "i", locationId: "main", onHand: 7000 }],
      items: [{ id: "i", sku: "KIT-RICE", name: "Rice", department: "Kitchen", metadata: { unit: "kg", factor: 1000, home: "main" } }],
      movements: [],
      waiting: [],
      mine: [],
      recipes,
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page)
    .getByRole("link", { name: /Recipes/ })
    .click();
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: /New recipe|Add recipe/ }).click();
  await dialog.getByLabel("Name").fill("Plain rice");
  await dialog.getByLabel("Component 1", { exact: true }).selectOption("i");
  await dialog.getByLabel("Quantity 1", { exact: true }).fill("0.15");
  await dialog.getByRole("button", { name: /Save/ }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "recipes", id: null, name: "Plain rice", kind: "menu", lines: [{ itemId: "i", quantity: 150 }] });

  // Someone else, who may activate it.
  decides = true;
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/");
  await signIn(page);
  await pages(page)
    .getByRole("link", { name: /Recipes/ })
    .click();
  await page.getByRole("button", { name: /Activate/ }).click();
  await expect(page.getByText("Live. Sales through it now deduct stock.")).toBeVisible();
  await page.getByRole("button", { name: "Record sale", exact: true }).click();
  await dialog.getByLabel("Portions sold").fill("4");
  await dialog.getByRole("button", { name: /^(Record|Deduct|Post)/ }).click();
  await expect(dialog.getByRole("alert")).toContainText("sale reference");
  await dialog.getByLabel("Sale reference").fill("POS-1");
  await dialog.getByRole("button", { name: /^(Record|Deduct|Post)/ }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "recipes/use", id: "r1", count: 4, reference: "POS-1" });
});

test("checks a room, which raises an issue, and resolves it with a note", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const issues: Record<string, any>[] = [];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const permissions = ["STOCKLY_CHECKLIST_VIEW", "STOCKLY_CHECKLIST_SUBMIT", "STOCKLY_ISSUE_REPORT", "STOCKLY_ISSUE_MANAGE"];
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Test", roles: ["STOCKLY_SUP"], permissions, departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (body) sent.push({ path, ...body });
    if (path === "rooms/check") {
      issues.push({
        id: "t1",
        number: "TKT-000001",
        area: "Mira 1",
        item: body!.lines[0].name,
        kind: "Missing / not observed",
        quantity: 1,
        detail: "Routine #1",
        source: "Check",
        status: "Open",
        createdBy: "u2",
        createdByName: "Abena Ofori",
        assigneeId: null,
        assigneeName: null,
        createdAt: new Date().toISOString(),
        history: [],
      });
      return reply(200, { done: true });
    }
    if (path === "rooms/issue-progress") return (issues[0].status = body!.status), reply(200, { done: true });
    if (body) return reply(200, { done: true });
    return reply(200, {
      organisation: "elysium",
      settings: { name: "Elysium Test", short: "ET", template: "hospitality" },
      me,
      departments: [],
      locations: [],
      stocks: [],
      items: [],
      movements: [],
      waiting: [],
      mine: [],
      rooms: {
        spaces: [{ id: "r1", name: "Mira 1", kind: "Guest room", template: "guest-room", archived: false }],
        inspections: [],
        issues,
        managers: [{ id: "u1", name: "Kofi Test" }],
      },
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: /Rooms/ }).click();
  await page
    .getByRole("link", { name: /Mira 1/ })
    .first()
    .click();
  await page.getByRole("button", { name: /^Start/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /^(Submit|Save)/ }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "rooms/check", spaceId: "r1" });
  expect(sent.at(-1)!.requestId).toBeTruthy();
  const finding = page.getByRole("row", { name: /Missing/ });
  await expect(finding).toBeVisible();
  await finding.getByRole("button", { name: /Resolve/ }).click();
  await expect(page.getByText("Add a note saying how it was resolved.")).toBeVisible();
  await finding.getByRole("textbox").fill("Replaced");
  await finding.getByRole("button", { name: /Resolve/ }).click();
  await expect(page.getByText("Issue resolved.")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ path: "rooms/issue-progress", id: "t1", status: "Resolved", note: "Replaced" });
});

async function standInWith(
  page: Page,
  workspace: Record<string, unknown>,
  permissions: string[],
  sent: Record<string, any>[],
  answer: (path: string, body: any) => unknown = () => ({ done: true }),
) {
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Test", roles: ["STOCKLY_SUP"], permissions, departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (body) {
      sent.push({ path, ...body });
      return reply(200, answer(path, body));
    }
    return reply(200, {
      organisation: "elysium",
      settings: { name: "Elysium Test", short: "ET", template: "hospitality" },
      me,
      departments: [],
      locations: [],
      stocks: [],
      items: [],
      movements: [],
      waiting: [],
      mine: [],
      ...workspace,
    });
  });
}

test("registers equipment, updates its condition, and asks to retire it", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const assets: Record<string, any>[] = [];
  await standInWith(page, { equipment: { assets, counts: [] } }, ["STOCKLY_EQUIPMENT_MANAGE"], sent, (path, body) => {
    if (path === "equipment/register")
      assets.push({
        id: "a1",
        code: body.code,
        name: body.name,
        place: body.place,
        serial: body.serial,
        condition: body.condition,
        installed: body.installed,
        category: body.category,
        cost: null,
        model: "",
        purchased: "",
        retired: null,
        retirement: null,
        history: [],
      });
    if (path === "equipment/status") assets[0].condition = body.condition;
    return { done: true };
  });
  await page.goto("/");
  await signIn(page);
  await pages(page)
    .getByRole("link", { name: /Equipment|Fleet/ })
    .click();
  await page
    .getByRole("button", { name: /Register|Add/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Lobby TV");
  await dialog.getByRole("button", { name: /^(Register|Save|Add)/ }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "equipment/register", name: "Lobby TV", installed: true });
  await expect(page.getByRole("row", { name: /Lobby TV/ })).toBeVisible();
});

test("moves linen between states, and a write-off waits for approval", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const linen = {
    states: [
      { key: "Clean store", home: true, writeOff: false },
      { key: "In rooms", home: false, writeOff: false },
      { key: "Lost (written off)", home: false, writeOff: true },
    ],
    types: [{ id: "t1", name: "Bath towel" }],
    items: [{ id: "i1", typeId: "t1", size: "Standard" }],
    events: [
      {
        id: "e1",
        number: 1,
        itemId: "i1",
        quantity: 20,
        from: null,
        to: "Clean store",
        reference: "",
        reason: "Verified opening count",
        status: "posted",
        createdBy: "u1",
        createdByName: "Kofi Test",
        createdAt: new Date().toISOString(),
        approvalId: null,
        decisionNote: null,
        approverName: null,
      },
    ],
  };
  await standInWith(page, { linen }, ["STOCKLY_LINEN_MOVE", "STOCKLY_LINEN_RECEIVE"], sent);
  await page.goto("/");
  await signIn(page);
  await pages(page)
    .getByRole("link", { name: /linen|pallets|returnable/i })
    .click();
  await expect(page.getByRole("row", { name: /Standard Move/ })).toContainText("20");
  await page
    .getByRole("row", { name: /Standard Move/ })
    .getByRole("button", { name: /^Move/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^To/).selectOption("In rooms");
  await dialog
    .getByLabel(/Quantity|Pieces|How many/i)
    .first()
    .fill("5");
  await dialog.getByRole("button", { name: /^(Move|Save|Record)/ }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "linen/move", itemId: "i1", from: "Clean store", to: "In rooms", quantity: 5 });
});

test("counts a linen state: a shortage is sent for approval, with the figure the counter saw", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const now = new Date().toISOString();
  const linen = {
    states: [
      { key: "Clean store", home: true, writeOff: false },
      { key: "Dirty", home: false, writeOff: false },
      { key: "Lost (written off)", home: false, writeOff: true },
    ],
    types: [{ id: "t1", name: "Bath towel" }],
    items: [{ id: "i1", typeId: "t1", size: "Standard" }],
    counts: [],
    events: [
      {
        id: "e1",
        number: 1,
        itemId: "i1",
        quantity: 20,
        from: null,
        to: "Dirty",
        reference: "",
        reason: "Verified opening count",
        status: "posted",
        createdBy: "u1",
        createdByName: "Kofi Test",
        createdAt: now,
        approvalId: null,
        decisionNote: null,
        approverName: null,
      },
    ],
  };
  await standInWith(page, { linen }, ["INVENTORY_COUNT_SUBMIT", "STOCKLY_LINEN_MOVE"], sent);
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Stock counts" }).click();
  await page.getByRole("tab", { name: /linen/i }).click();
  await page.getByLabel("Where you're counting").selectOption("Dirty");
  await page.getByLabel(/Bath towel.*counted/).fill("18");
  await page.getByRole("button", { name: "Submit count" }).click();
  await expect(page.getByText(/1 difference sent for review/)).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ path: "linen/count", state: "Dirty", submit: true, lines: [{ itemId: "i1", expected: 20, counted: 18 }] });
  expect(sent.at(-1)!.requestId).toBeTruthy();
});

test("changes the workspace name, money and wording, and what the server returns shows afterwards", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  let settings: Record<string, any> = { name: "Elysium Test", short: "ET", template: "hospitality" };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = {
      userId: "u1",
      email: "a@example.invalid",
      name: "Ama Admin",
      roles: ["STOCKLY_ADMIN"],
      permissions: ["AUTH_USER_WRITE", "HR_EMPLOYMENT_WRITE", "INVENTORY_LOCATION_ADMIN"],
      departmentName: null,
    };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "sign-out") return reply(200, { signedOut: true });
    if (path === "staff") return reply(200, { roles: [], people: [], others: [] });
    if (path === "settings/profile") {
      sent.push(body!);
      settings = { ...settings, ...body, short: body!.short };
      return reply(200, { done: true });
    }
    return reply(200, {
      organisation: "elysium",
      settings,
      me,
      departments: [],
      locations: [],
      stocks: [],
      items: [],
      movements: [],
      waiting: [],
      mine: [],
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("tab", { name: "General" })).toBeVisible();
  await page.getByLabel("Organisation name").fill("  ");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("The organisation needs a name.")).toBeVisible();
  expect(sent).toHaveLength(0);

  await page.getByLabel("Organisation name").fill("Elysium Hotel");
  await page.getByLabel("Short code").fill("eh");
  await page.getByLabel("Currency").selectOption("USD");
  await page.getByLabel("Stock ledger (menu)").fill("Bar and kitchen stock");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ name: "Elysium Hotel", short: "EH", currency: "USD" });
  expect(sent[0].labels.consumables).toBe("Bar and kitchen stock");
  await expect(page.getByRole("heading", { name: "Elysium Hotel" }).or(page.getByText("Elysium Hotel").first())).toBeVisible();
});

test("adds to a list and a store, and refuses a name already there, renames, and is told what keeps something", async ({ page }) => {
  const sent: { path: string; body: Record<string, any> }[] = [];
  let settings: Record<string, any> = {
    name: "Elysium Test",
    short: "ET",
    template: "hospitality",
    lists: { units: ["kg"], spaceKinds: ["Suite"], assetCategories: [], assetPlaces: [], issueAreas: [] },
  };
  const locations = [{ id: "main", name: "Main Store" }];
  let kitchen = "Kitchen";
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = {
      userId: "u1",
      email: "a@example.invalid",
      name: "Ama Admin",
      roles: ["STOCKLY_ADMIN"],
      permissions: ["AUTH_USER_WRITE", "HR_EMPLOYMENT_WRITE", "INVENTORY_LOCATION_ADMIN"],
      departmentName: null,
    };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "staff") return reply(200, { roles: [], people: [], others: [] });
    if (path.startsWith("settings/")) {
      sent.push({ path, body: body! });
      if (path === "settings/lists") settings = { ...settings, lists: body!.lists };
      if (path === "settings/store") locations.push({ id: "cellar", name: body!.name });
      if (path === "settings/store-rename") locations.find((l) => l.id === body!.id)!.name = body!.name;
      if (path === "settings/department-rename") kitchen = body!.name;
      if (path === "settings/store-remove") return reply(409, { code: "HAS_HISTORY", message: "Wine cellar has stock history, so it is kept." });
      if (path === "settings/department-remove") return reply(409, { code: "IN_USE", message: "Kitchen is used by 3 people." });
      if (path === "settings/list-rename" || path === "settings/list-remove") settings = { ...settings, lists: body!.lists };
      return reply(200, { done: true });
    }
    return reply(200, {
      organisation: "elysium",
      settings,
      me,
      departments: [{ id: "d1", name: kitchen }],
      locations,
      stocks: [],
      items: [],
      movements: [],
      waiting: [],
      mine: [],
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Places and lists" }).click();

  await page.getByLabel("New entry for Units of measure").fill("litre");
  await page.getByLabel("New entry for Units of measure").press("Enter");
  await expect(page.getByLabel("Units of measure: litre")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ path: "settings/lists", body: { lists: { units: ["kg", "litre"], spaceKinds: ["Suite"] } } });

  await page.getByLabel("New entry for Units of measure").fill("KG");
  await page.getByLabel("New entry for Units of measure").press("Enter");
  await expect(page.getByText("“KG” already exists.")).toBeVisible();
  expect(sent).toHaveLength(1);

  await page.getByRole("button", { name: "Remove kg" }).click();
  await expect(page.getByLabel("Units of measure: kg", { exact: true })).toHaveCount(0);
  expect(sent.at(-1)!.body.lists.units).toEqual(["litre"]);

  await page.getByLabel("New entry for Stock stores").fill("Cellar");
  await page.getByLabel("New entry for Stock stores").press("Enter");
  await expect(page.getByLabel("Stock stores: Cellar")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ path: "settings/store", body: { name: "Cellar" } });

  // A store can be renamed; one with history is kept, and the server says why.
  await page.getByLabel("Stock stores: Cellar").fill("Wine cellar");
  await page.getByLabel("Stock stores: Cellar").press("Enter");
  await expect(page.getByText("Renamed “Wine cellar”.")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ path: "settings/store-rename", body: { id: "cellar", name: "Wine cellar" } });
  await page.getByRole("button", { name: "Remove Wine cellar" }).click();
  await expect(page.getByText("Wine cellar has stock history, so it is kept.")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ path: "settings/store-remove", body: { id: "cellar" } });

  // A list entry is renamed with the lists as they will stand; a department by its id.
  await page.getByLabel("Units of measure: litre").fill("litres");
  await page.getByLabel("Units of measure: litre").press("Enter");
  await expect(page.getByText("Renamed “litres”. Records that used it follow.")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ path: "settings/list-rename", body: { list: "units", from: "litre", to: "litres", lists: { units: ["litres"] } } });
  await page.getByLabel("Departments: Kitchen").fill("Restaurant kitchen");
  await page.getByLabel("Departments: Kitchen").press("Enter");
  expect(sent.at(-1)).toMatchObject({ path: "settings/department-rename", body: { id: "d1", name: "Restaurant kitchen" } });
  await page.getByRole("button", { name: "Remove Restaurant kitchen" }).click();
  await expect(page.getByText("Kitchen is used by 3 people.")).toBeVisible();
});

test("changes what a role may do, adds one, and removes it again", async ({ page }) => {
  const sent: { path: string; body: Record<string, any> }[] = [];
  let roles = [
    { key: "kitchen", label: "Kitchen", abilities: ["stock.use"], people: 2 },
    { key: "boss", label: "Boss", abilities: ["settings.manage", "approval.decide", "stock.all_depts"], people: 1 },
  ];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = {
      userId: "u1",
      email: "a@example.invalid",
      name: "Ama Admin",
      roles: ["STOCKLY_BOSS"],
      permissions: ["AUTH_USER_WRITE", "HR_EMPLOYMENT_WRITE", "INVENTORY_LOCATION_ADMIN"],
      departmentName: null,
    };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "staff") return reply(200, { roles: [], people: [], others: [] });
    if (path === "roles") return reply(200, roles);
    if (path.startsWith("roles/")) {
      sent.push({ path, body: body! });
      if (path === "roles/remove" && body!.key === "kitchen")
        return reply(409, { code: "ROLE_IN_USE", message: "Staff still hold this role. Reassign them first." });
      if (path === "roles/remove") roles = roles.filter((r) => r.key !== body!.key);
      if (path === "roles/abilities") roles = roles.map((r) => (r.key === body!.key ? { ...r, abilities: body!.abilities } : r));
      if (path === "roles/add") roles = [...roles, { key: "night", label: body!.label, abilities: ["issue.report"], people: 0 }];
      return reply(200, { done: true });
    }
    return reply(200, {
      organisation: "elysium",
      settings: { name: "Elysium Test", short: "ET", template: "hospitality" },
      me,
      departments: [],
      locations: [],
      stocks: [],
      items: [],
      movements: [],
      waiting: [],
      mine: [],
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Roles" }).click();

  await page.getByLabel("Kitchen: Receive stock").click();
  await expect(page.getByLabel("Kitchen: Receive stock")).toBeChecked();
  expect(sent.at(-1)).toMatchObject({ path: "roles/abilities", body: { key: "kitchen", abilities: ["stock.use", "stock.receive"] } });
  // The approver's access to every department is held up by approving.
  await expect(page.getByLabel("Boss: Act on every department's stock")).toBeDisabled();

  await page.getByLabel("New role").fill("Night auditor");
  await page.getByLabel("Start from").selectOption("kitchen");
  await page.getByRole("button", { name: "Add role" }).click();
  await expect(page.getByLabel("Night auditor: Report issues")).toBeChecked();
  expect(sent.at(-1)).toMatchObject({ path: "roles/add", body: { label: "Night auditor", copyFrom: "kitchen" } });

  await page.getByRole("button", { name: "Remove" }).click();
  expect(sent.at(-1)).toMatchObject({ path: "roles/remove", body: { key: "night" } });
  await expect(page.getByLabel("Night auditor: Report issues")).toHaveCount(0);
});

test("sets what a movement asks for, and shows the rules the server holds", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  let moveRules: Record<string, any> = { use: { label: "Kitchen use", reason: false, approval: null } };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = {
      userId: "u1",
      email: "a@example.invalid",
      name: "Ama Admin",
      roles: ["STOCKLY_BOSS"],
      permissions: ["AUTH_USER_WRITE", "HR_EMPLOYMENT_WRITE", "INVENTORY_LOCATION_ADMIN", "INVENTORY_RECORD_USE"],
      departmentName: null,
    };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "staff") return reply(200, { roles: [], people: [], others: [] });
    if (path === "settings/rules") {
      sent.push(body!.rules);
      moveRules = { ...moveRules, ...body!.rules };
      return reply(200, { done: true });
    }
    return reply(200, {
      organisation: "elysium",
      settings: { name: "Elysium Test", short: "ET", template: "hospitality", moveRules },
      me,
      departments: [],
      locations: [],
      stocks: [],
      items: [],
      movements: [],
      waiting: [],
      mine: [],
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Movement rules" }).click();
  await expect(page.getByLabel("Kitchen use label")).toBeVisible();

  const row = page.getByRole("row", { name: /Kitchen use/ });
  await row.getByRole("checkbox").check();
  await row.getByLabel("Kitchen use approval").selectOption("above");
  await row.getByLabel("Kitchen use approval limit").fill("5");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Rule saved.")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0].use).toEqual({ label: "Kitchen use", reason: true, approval: { above: 5 } });
  // Every kind goes with it, so none is dropped.
  expect(Object.keys(sent[0]).sort()).toEqual(["receive", "return", "transfer", "use"]);
  expect(sent[0].transfer.approval).toBeNull();
});

test("the ledger shows how much of the history is loaded, loads older movements, and a report loads its own period", async ({ page }) => {
  const asked: string[] = [];
  const at = (day: number) => new Date(Date.UTC(2026, 11, day, 9)).toISOString();
  const all = Array.from({ length: 5 }, (_, i) => ({
    id: `m${i}`,
    itemId: "i",
    locationId: "main",
    type: "OUTBOUND",
    quantity: 100,
    reason: `Lunch ${i + 1}`,
    at: at(5 - i),
    actorId: "u1",
    actorName: "Esi Owusu",
    referenceId: null,
  }));
  await page.route("**/api/bff/**", (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const me = {
      userId: "u1",
      email: "e@example.invalid",
      name: "Esi Owusu",
      roles: ["STOCKLY_SUP"],
      permissions: ["INVENTORY_RECORD_USE", "HR_DEPARTMENT_ACCESS_ALL", "APPROVAL_REQUEST_DECIDE", "AUDIT_EVENT_READ"],
      departmentName: null,
    };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "workspace") {
      asked.push(url.search);
      // The first read carries the newest two of five; asking for a limit of 4000 (a 2,000 step on 2,000) carries everything; a range carries only its own.
      const limit = Number(url.searchParams.get("limit") ?? 2);
      const ranged = url.searchParams.has("from");
      const movements = ranged ? all.slice(0, 3) : limit > 2000 ? all : all.slice(0, 2);
      return reply(200, {
        organisation: "elysium",
        settings: { name: "Elysium Test", short: "ET", template: "hospitality" },
        me,
        departments: [{ id: "d1", name: "Kitchen" }],
        locations: [{ id: "main", name: "Kitchen Store" }],
        stocks: [{ itemId: "i", locationId: "main", onHand: 7000 }],
        items: [{ id: "i", sku: "KIT-RICE", name: "Rice", department: "Kitchen", metadata: { unit: "kg", factor: 1000, home: "main" } }],
        movements,
        movementsTotal: ranged ? 40 : 5,
        waiting: [],
        mine: [],
        audit: [],
        auditTotal: 0,
      });
    }
    return reply(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Stock", exact: true }).click();
  await page.getByRole("tab", { name: /Movement ledger/ }).click();
  await expect(page.getByText("Showing the newest 2 of 5 movements.")).toBeVisible();
  await expect(page.getByRole("row", { name: /Lunch 3/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Show 3 older" }).click();
  await expect(page.getByText("Showing the newest 5 of 5 movements.")).toBeVisible();
  await expect(page.getByRole("row", { name: /Lunch 5/ })).toHaveCount(1);
  expect(asked.at(-1)).toBe("?limit=4000");
  await expect(page.getByRole("button", { name: /older/ })).toHaveCount(0);

  // A report asks for its own period, and says so when the period holds more than came back.
  await pages(page)
    .getByRole("link", { name: /Reports/ })
    .click();
  await expect(page.getByText(/This period has 40 movements and the figures below cover the newest 3/)).toBeVisible();
  const ranged = asked.find((q) => q.includes("from="))!;
  expect(ranged).toMatch(/from=\d{4}-\d{2}-\d{2}T.*&to=\d{4}-\d{2}-\d{2}T.*&limit=50000/);
});

test("the approvals page lists till voids and refunds, decides other people's, and not one's own", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  let waiting = [
    {
      id: "a1",
      orderId: "o1",
      number: "R20261206-00007",
      kind: "REFUND",
      reason: "Cold food",
      amount: 45,
      method: "CARD",
      status: "PENDING",
      requestedBy: "Kofi Cashier",
      mine: false,
      decisionNote: null,
      detail: "1 × Jollof rice",
    },
    {
      id: "a2",
      orderId: "o2",
      number: "R20261206-00008",
      kind: "VOID",
      reason: "Wrong dish",
      amount: 20,
      method: null,
      status: "PENDING",
      requestedBy: "Esi Owusu",
      mine: true,
      decisionNote: null,
    },
    {
      id: "a3",
      orderId: "s1",
      number: "Pool Bar shift",
      kind: "SHIFT_DIFFERENCE",
      reason: "Cash taken to the bank by mistake",
      amount: -50,
      method: null,
      status: "PENDING",
      requestedBy: "Kofi Cashier",
      mine: false,
      decisionNote: null,
      detail: "Counted 50, expected 100.00 · Kofi Cashier",
    },
  ];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = {
      userId: "u1",
      email: "esi@example.invalid",
      name: "Esi Owusu",
      roles: ["STOCKLY_SUP"],
      permissions: ["APPROVAL_REQUEST_READ", "APPROVAL_REQUEST_DECIDE", "INVENTORY_RECORD_USE"],
      departmentName: null,
    };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, { ...me, workspaces: [] });
    if (path === "pos/undo/waiting") return reply(200, waiting);
    if (path === "pos/decide") {
      sent.push(body!);
      waiting = waiting.filter((w) => w.id !== body!.id);
      return reply(200, { decided: true });
    }
    return reply(200, {
      organisation: "elysium",
      settings: { name: "Elysium Test", short: "ET", template: "hospitality" },
      me,
      departments: [],
      locations: [{ id: "main", name: "Main Store" }],
      stocks: [],
      items: [],
      movements: [],
      waiting: [],
      mine: [],
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Approvals" }).click();
  const list = page.getByRole("list", { name: "Till requests" });
  await expect(list.getByRole("listitem", { name: "Refund R20261206-00007" })).toContainText("Kofi Cashier: “Cold food” · 1 × Jollof rice");
  await expect(list.getByRole("listitem", { name: "Void R20261206-00008" })).toContainText("Yours: someone else decides");
  await expect(list.getByRole("listitem", { name: "Void R20261206-00008" }).getByRole("button", { name: "Approve" })).toHaveCount(0);

  // A till that closed with its cash off by more than the limit asks too, in the same place.
  const difference = list.getByRole("listitem", { name: "Cash difference Pool Bar shift" });
  await expect(difference).toContainText("Short GH₵50.00 on Pool Bar shift");
  await expect(difference).toContainText("Counted 50, expected 100.00");
  await difference.getByRole("button", { name: "Approve" }).click();
  expect(sent.at(-1)).toEqual({ id: "a3", approve: true, note: "" });
  await expect(difference).toHaveCount(0);

  await list.getByRole("button", { name: "Reject" }).click();
  await expect(list.getByRole("button", { name: "Reject" }).last()).toBeDisabled();
  await list.getByLabel("Why?").fill("It was fine");
  await list.getByRole("button", { name: "Reject" }).last().click();
  expect(sent.at(-1)).toEqual({ id: "a1", approve: false, note: "It was fine" });
  await expect(list.getByRole("listitem", { name: "Refund R20261206-00007" })).toHaveCount(0);
});

test("the report's totals, losses and charts come from the server's sums, and the notice says so", async ({ page }) => {
  const asked: string[] = [];
  const sums = (used: number, losses: number) => ({
    received: 0,
    used,
    writeOffs: losses,
    shortfall: 0,
    surplus: 0,
    returned: 0,
    losses,
    lossRate: losses / (used + losses),
  });
  await page.route("**/api/bff/**", (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const me = {
      userId: "u1",
      email: "e@example.invalid",
      name: "Esi Owusu",
      roles: ["STOCKLY_SUP"],
      permissions: ["INVENTORY_RECORD_USE", "HR_DEPARTMENT_ACCESS_ALL", "APPROVAL_REQUEST_DECIDE", "AUDIT_EVENT_READ"],
      departmentName: null,
    };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path.startsWith("report")) {
      asked.push(url.search);
      return reply(200, {
        now: sums(98765, 4321),
        before: sums(50000, 1000),
        lossReasons: [{ reason: "Overripe", value: 4321 }],
        lossItems: [{ itemId: "i", name: "Tomatoes from the server", unit: "kg", value: 4321, qty: 13, mainReason: "Overripe" }],
        byDepartment: [{ department: "Kitchen", now: sums(98765, 4321), before: sums(50000, 1000) }],
        days: [],
      });
    }
    if (path === "workspace")
      return reply(200, {
        organisation: "elysium",
        settings: { name: "Elysium Test", short: "ET", template: "hospitality" },
        me,
        departments: [{ id: "d1", name: "Kitchen" }],
        locations: [{ id: "main", name: "Kitchen Store" }],
        stocks: [{ itemId: "i", locationId: "main", onHand: 7000 }],
        items: [{ id: "i", sku: "KIT-RICE", name: "Rice", department: "Kitchen", metadata: { unit: "kg", factor: 1000, home: "main" } }],
        movements: [],
        movementsTotal: 40,
        waiting: [],
        mine: [],
        audit: [],
        auditTotal: 0,
      });
    return reply(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page)
    .getByRole("link", { name: /Reports/ })
    .click();
  await expect(page.getByText(/98,765/).first()).toBeVisible();
  await expect(page.getByText(/4,321/).first()).toBeVisible();
  await expect(page.getByText("Tomatoes from the server")).toBeVisible();
  await expect(page.getByText(/added up by the server and cover all of them/)).toBeVisible();
  expect(asked[0]).toMatch(/from=\d{4}-\d{2}-\d{2}T.*&to=\d{4}-\d{2}-\d{2}T/);
  expect(asked[0]).toContain("zone=");
});

test("the workspace's Paystack keys are set in Payments: test and live, which is in use, and where Paystack posts", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  let setup: any = { keysInUse: "PLATFORM", activeMode: null, credentials: [] };
  const hint = (mode: string) => `sk_${mode.toLowerCase()}_...a1b2`;
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = {
      userId: "u1",
      email: "a@example.invalid",
      name: "Ama Admin",
      roles: ["STOCKLY_BOSS"],
      permissions: ["AUTH_USER_WRITE", "HR_EMPLOYMENT_WRITE", "INVENTORY_LOCATION_ADMIN"],
      departmentName: null,
    };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "staff") return reply(200, { roles: [], people: [], others: [] });
    if (path === "payments") return reply(200, { ...setup, webhookUrl: "https://api.example.invalid/api/v1/webhooks/paystack" });
    if (path.startsWith("payments/")) {
      const action = path.replace("payments/", "");
      sent.push({ action, ...body });
      const withMode = (mode: string, active: boolean) => ({ mode, publicKey: body!.publicKey ?? `pk_${mode.toLowerCase()}_stored`, secretKeyHint: hint(mode), active, updatedAt: new Date().toISOString() });
      if (action === "save") {
        const make = withMode(body!.mode, setup.credentials.length === 0 || body!.activate === true);
        setup = { keysInUse: "TENANT", activeMode: make.active ? body!.mode : setup.activeMode, credentials: [...setup.credentials.filter((c: any) => c.mode !== body!.mode), make].map((c: any) => (make.active && c.mode !== body!.mode ? { ...c, active: false } : c)) };
      }
      if (action === "activate") setup = { ...setup, activeMode: body!.mode, credentials: setup.credentials.map((c: any) => ({ ...c, active: c.mode === body!.mode })) };
      if (action === "deactivate") setup = { keysInUse: "PLATFORM", activeMode: null, credentials: setup.credentials.map((c: any) => ({ ...c, active: false })) };
      if (action === "test") return reply(200, { ...setup, ok: true, message: "Paystack accepted the key." });
      return reply(200, setup);
    }
    return reply(200, {
      organisation: "elysium",
      settings: { name: "Elysium Test", short: "ET", template: "hospitality" },
      me,
      departments: [],
      locations: [],
      stocks: [],
      items: [],
      movements: [],
      waiting: [],
      mine: [],
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Payments" }).click();

  await expect(page.getByText(/payments go through the platform's Paystack account/)).toBeVisible();
  await expect(page.getByLabel("Webhook address")).toHaveText("https://api.example.invalid/api/v1/webhooks/paystack");
  // The secret key is typed into a password box, and keys must match their mode before they can be saved.
  await expect(page.getByLabel("Secret key").first()).toHaveAttribute("type", "password");
  const testCard = page.getByRole("region", { name: "Test keys" });
  await testCard.getByLabel("Public key").fill("pk_live_wrongmode123");
  await testCard.getByLabel("Secret key").fill("sk_test_abcdef123456");
  await expect(testCard.getByRole("button", { name: "Save keys" })).toBeDisabled();
  await testCard.getByLabel("Public key").fill("pk_test_abcdef123456");
  await testCard.getByRole("button", { name: "Save keys" }).click();
  expect(sent.at(-1)).toEqual({ action: "save", mode: "TEST", publicKey: "pk_test_abcdef123456", secretKey: "sk_test_abcdef123456", activate: false });
  await expect(page.getByText(/this workspace's own Paystack account.*test.*keys/)).toBeVisible();
  await expect(testCard.getByText("In use")).toBeVisible();
  await expect(testCard.getByText("Secret key sk_test_...a1b2")).toBeVisible();
  // What was typed is gone, and the secret never comes back.
  await expect(testCard.getByLabel("Secret key")).toHaveValue("");
  await testCard.getByRole("button", { name: "Test connection" }).click();
  await expect(testCard.getByText("✓ Paystack accepted the key.")).toBeVisible();

  // Live keys ask for a second look before they are saved, and stay out of use until chosen.
  const liveCard = page.getByRole("region", { name: "Live keys" });
  await liveCard.getByLabel("Public key").fill("pk_live_abcdef123456");
  await liveCard.getByLabel("Secret key").fill("sk_live_abcdef123456");
  await liveCard.getByRole("button", { name: "Save live keys…" }).click();
  await expect(liveCard.getByText(/customers will be charged real money/)).toBeVisible();
  await liveCard.getByRole("button", { name: "Save keys" }).click();
  expect(sent.at(-1)).toMatchObject({ action: "save", mode: "LIVE", activate: false });
  await expect(liveCard.getByText("Not in use")).toBeVisible();
  await liveCard.getByRole("button", { name: "Use these keys" }).click();
  expect(sent.at(-1)).toEqual({ action: "activate", mode: "LIVE" });
  await expect(page.getByText(/this workspace's own Paystack account.*live.*keys/)).toBeVisible();
  await expect(testCard.getByText("Not in use")).toBeVisible();

  await page.getByRole("button", { name: "Stop using these keys" }).click();
  expect(sent.at(-1)).toEqual({ action: "deactivate" });
  await expect(page.getByText(/payments go through the platform's Paystack account/)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("someone who isn't an administrator is told so on the Payments tab", async ({ page }) => {
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const me = { userId: "u1", email: "a@example.invalid", name: "Ama Admin", roles: ["STOCKLY_BOSS"], permissions: ["AUTH_USER_WRITE", "HR_EMPLOYMENT_WRITE", "INVENTORY_LOCATION_ADMIN"], departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "staff") return reply(200, { roles: [], people: [], others: [] });
    if (path === "payments") return reply(403, { code: "NOT_ALLOWED", message: "Your role doesn't allow that." });
    return reply(200, { organisation: "elysium", settings: { name: "Elysium Test", short: "ET", template: "hospitality" }, me, departments: [], locations: [], stocks: [], items: [], movements: [], waiting: [], mine: [] });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Payments" }).click();
  await expect(page.getByText("Only a system administrator can see or change the payment keys.")).toBeVisible();
});

test("the Tax tab of the workspace settings sets up Ghana's taxes once, makes the group the default, and lets rates and groups be edited", async ({ page }) => {
  const sent: { path: string; body: any }[] = [];
  let rates: any[] = [];
  let groups: any[] = [];
  let chosen: string | null = null;
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = { userId: "u1", email: "a@example.invalid", name: "Ama Admin", roles: ["STOCKLY_BOSS"], permissions: ["AUTH_USER_WRITE", "HR_EMPLOYMENT_WRITE", "INVENTORY_LOCATION_ADMIN"], departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "staff") return reply(200, { roles: [], people: [], others: [] });
    if (path === "pos/tax" && !body) return reply(200, { group: chosen, groups: groups.map((g) => ({ code: g.code, name: g.name, taxes: g.rates.map((r: any) => ({ name: r.name, rate: 0, compound: false })) })) });
    if (path === "pos/tax") return sent.push({ path, body }), (chosen = body!.group), reply(200, { done: true });
    if (path === "pos/tax/rates") return reply(200, rates);
    if (path === "pos/tax/groups") return reply(200, groups);
    if (path === "pos/tax/rate") {
      sent.push({ path, body });
      rates = [...rates, { id: "r" + (rates.length + 1), code: "C" + rates.length, taxType: "SALES_TAX", country: "GH", effectiveTo: null, status: "ACTIVE", ...body }];
      return reply(200, { done: true });
    }
    if (path === "pos/tax/group") {
      sent.push({ path, body });
      groups = [...groups, { id: "g1", code: "GH-LEVIES-VAT", name: body!.name, active: true, rates: body!.rateIds.map((id: string) => ({ id, name: rates.find((r) => r.id === id).name })) }];
      return reply(200, { done: true });
    }
    return reply(200, { organisation: "elysium", settings: { name: "Elysium Test", short: "ET", template: "hospitality" }, me, departments: [], locations: [], stocks: [], items: [], movements: [], waiting: [], mine: [] });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Tax" }).click();

  await expect(page.getByText(/There are no tax groups yet/)).toBeVisible();
  await page.getByRole("button", { name: "Set up Ghana's taxes" }).click();
  await expect(page.getByText("“Ghana VAT and levies” is set up.")).toBeVisible();
  expect(sent.filter((x) => x.path === "pos/tax/rate").map((x) => [x.body.name, x.body.rate, x.body.compound, x.body.priority])).toEqual([
    ["NHIL", 2.5, false, 1],
    ["GETFund Levy", 2.5, false, 2],
    ["VAT", 15, true, 3],
  ]);
  expect(sent.find((x) => x.path === "pos/tax/group")!.body).toMatchObject({ name: "Ghana VAT and levies", rateIds: ["r1", "r2", "r3"] });
  // It is the default now, and the button is gone so it cannot be done twice.
  expect(sent.at(-1)).toEqual({ path: "pos/tax", body: { group: "GH-LEVIES-VAT" } });
  await expect(page.getByLabel("Tax group")).toHaveValue("GH-LEVIES-VAT");
  await expect(page.getByRole("button", { name: "Set up Ghana's taxes" })).toHaveCount(0);
  await expect(page.getByRole("listitem", { name: "VAT" })).toContainText("15%");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("an item's unit can change, but not between a measured and a counted unit once it has stock; the catalogue flags what the till sells", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const at = new Date().toISOString();
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = { userId: "u1", email: "admin@example.invalid", name: "Test Admin", roles: ["ADMIN"], permissions: ADMIN, departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "pos/retail" && !body)
      return reply(200, [
        { itemId: "w", sku: "BAR-WAT", selling: true, price: 5 },
        { itemId: "i", sku: "KIT-RICE", selling: false, price: null },
        ...(sent.some((x) => x.path === "items") ? [{ itemId: "n", sku: "BAR-JUI", selling: false, price: null }] : []),
      ]);
    if (body) sent.push({ path, ...body });
    if (path === "pos/retail") return reply(200, { done: true });
    if (path === "item-update") return reply(200, { saved: true });
    return reply(200, {
      organisation: "lodge",
      settings: { name: "Coastal Lodge", short: "CL", template: "hospitality" },
      me,
      departments: [{ id: "d1", name: "Kitchen" }],
      locations: [{ id: "l", name: "Main Store" }],
      stocks: [{ itemId: "i", locationId: "l", onHand: 5000 }],
      items: [
        { id: "i", sku: "KIT-RICE", name: "Rice", department: "Kitchen", metadata: { unit: "kg", factor: 1000, home: "l" } },
        { id: "w", sku: "BAR-WAT", name: "Water", department: "Kitchen", metadata: { unit: "bottle", factor: 1, home: "l" } },
      ],
      movements: [{ id: "m1", itemId: "i", locationId: "l", quantity: 5000, reason: "Opening", at, actorId: "u1", actorName: "Test Admin", type: "INBOUND" }],
      waiting: [],
      mine: [],
    });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Stock" }).click();
  await page.getByRole("tab", { name: /Catalogue/ }).click();
  await expect(page.getByRole("row", { name: /BAR-WAT/ })).toContainText("Sold at POS");
  await expect(page.getByRole("row", { name: /KIT-RICE/ })).toContainText("Stock only");
  await page.getByLabel("Sold at POS").selectOption("yes");
  await expect(page.getByRole("row", { name: /KIT-RICE/ })).toHaveCount(0);
  await page.getByLabel("Sold at POS").selectOption("");

  const dialog = page.getByRole("dialog");
  // Counted to counted is only a new word.
  await page.getByRole("button", { name: "Edit Water" }).click();
  await dialog.getByLabel("Stock unit", { exact: true }).selectOption("crate");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "item-update", id: "w", unit: "crate", factor: 1 });

  // Rice has stock: kg to bottle would change what 5 kg means.
  await page.getByRole("button", { name: "Edit Rice" }).click();
  await dialog.getByLabel("Stock unit", { exact: true }).selectOption("bottle");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog.getByRole("alert")).toContainText("only change to a unit counted the same way");
  // Measured to measured is fine.
  await dialog.getByLabel("Stock unit", { exact: true }).selectOption("L");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toMatchObject({ path: "item-update", id: "i", unit: "L", factor: 1000 });

  // The item dialog also says whether the till sells it. A price is needed to sell; selling saves with the item.
  await page.getByRole("button", { name: "Edit Rice" }).click();
  await expect(dialog.getByLabel("Sell at POS")).not.toBeChecked();
  await dialog.getByLabel("Sell at POS").check();
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Give it a price to sell it at the POS.");
  await dialog.getByLabel(/^Price/).fill("12.5");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toEqual({ path: "pos/retail", itemId: "i", selling: true, price: 12.5 });
  // Water is on sale already: unchecking takes it off.
  await page.getByRole("button", { name: "Edit Water" }).click();
  await expect(dialog.getByLabel("Sell at POS")).toBeChecked();
  await expect(dialog.getByLabel(/^Price/)).toHaveValue("5");
  await dialog.getByLabel("Sell at POS").uncheck();
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toEqual({ path: "pos/retail", itemId: "w", selling: false, price: 5 });

  // A new item is put on sale in the same step; the till's list is asked for its id.
  await page.getByRole("button", { name: "Add Stock Item" }).first().click();
  await dialog.getByLabel("Name").fill("Juice");
  await dialog.getByLabel("SKU").fill("bar-jui");
  await dialog.getByLabel("Stock unit", { exact: true }).selectOption("bottle");
  await dialog.getByLabel("Owned by").selectOption({ index: 1 });
  await dialog.getByLabel("Storage location").selectOption({ index: 1 });
  await dialog.getByLabel("Sell at POS").check();
  await dialog.getByLabel(/^Price/).fill("3");
  await dialog.getByRole("button", { name: "Add stock item" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toEqual({ path: "pos/retail", itemId: "n", selling: true, price: 3 });
});

test("the Payments tab reconciles what the tills took through Paystack: totals, where each payment went, and settling one that is on no sale", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const ref = (c: string) => "POS-C" + c.repeat(32);
  const at = new Date().toISOString();
  let rows: Record<string, any>[] = [
    { reference: ref("a"), amount: 85, method: "CARD", status: "PAID", startedAt: at, paidAt: at, cashier: "Kofi Cashier", tabId: null, state: "ON_SALE", label: "R20261208-00007", note: null },
    { reference: ref("b"), amount: 40, method: "MOBILE_MONEY", status: "PAID", startedAt: at, paidAt: at, cashier: "Esi Owusu", tabId: null, state: "UNCLAIMED", label: null, note: null },
    { reference: ref("c"), amount: 15, method: "CARD", status: "WAITING", startedAt: at, paidAt: null, cashier: "Esi Owusu", tabId: null, state: "UNCLAIMED", label: null, note: null },
    { reference: ref("d"), amount: 10, method: "CARD", status: "FAILED", startedAt: at, paidAt: null, cashier: "Kofi Cashier", tabId: null, state: "UNCLAIMED", label: null, note: null },
  ];
  const totals = () => {
    const paid = rows.filter((r) => r.status === "PAID");
    const sum = (list: Record<string, any>[]) => list.reduce((n, r) => n + r.amount, 0);
    const open = paid.filter((r) => r.state === "UNCLAIMED");
    return {
      started: rows.length, paidCount: paid.length, paid: sum(paid), onSales: sum(paid.filter((r) => r.state === "ON_SALE" || r.state === "ON_TAB")), unclaimed: sum(open), unclaimedCount: open.length,
      refunded: sum(paid.filter((r) => r.state === "REFUNDED")), handled: sum(paid.filter((r) => r.state === "HANDLED")), failed: rows.filter((r) => r.status === "FAILED").length, waiting: rows.filter((r) => r.status === "WAITING").length,
    };
  };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? (route.request().postDataJSON() as Record<string, any>) : null;
    const me = { userId: "u1", email: "a@example.invalid", name: "Ama Admin", roles: ["STOCKLY_BOSS"], permissions: ["AUTH_USER_WRITE", "HR_EMPLOYMENT_WRITE", "INVENTORY_LOCATION_ADMIN"], departmentName: null };
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return reply(200, me);
    if (path === "staff") return reply(200, { roles: [], people: [], others: [] });
    if (path === "payments") return reply(200, { keysInUse: "TENANT", activeMode: "TEST", credentials: [], webhookUrl: "https://api.example.invalid/api/v1/webhooks/paystack" });
    if (path.startsWith("pos/online-report")) return reply(200, { rows, totals: totals() });
    if (path.startsWith("pos/online-status")) return reply(200, { reference: "x", status: "waiting", amount: null });
    if (path === "pos/online-refund" || path === "pos/online-handled") {
      sent.push({ path, ...body });
      rows = rows.map((r) => (r.reference === body!.reference ? { ...r, state: path === "pos/online-refund" ? "REFUNDED" : "HANDLED", label: path === "pos/online-refund" ? "Refunded on Paystack" : "Handled by hand", note: body!.note ?? null } : r));
      return reply(200, { done: true });
    }
    return reply(200, { organisation: "elysium", settings: { name: "Elysium Test", short: "ET", template: "hospitality" }, me, departments: [], locations: [], stocks: [], items: [], movements: [], waiting: [], mine: [] });
  });
  await page.goto("/");
  await signIn(page);
  await pages(page).getByRole("link", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Payments" }).click();

  const online = page.getByRole("region", { name: "Online payments" });
  const totalsBox = online.getByLabel("Totals");
  await expect(totalsBox).toContainText("Paid through Paystack");
  await expect(totalsBox).toContainText("GH₵125.00");
  await expect(totalsBox).toContainText("2 payments");
  await expect(totalsBox).toContainText("GH₵40.00");
  await expect(totalsBox).toContainText("1 to deal with");
  await expect(totalsBox).toContainText("1 failed · 1 waiting");
  // Where each went.
  await expect(online.getByRole("listitem", { name: /GH₵85.00/ })).toContainText("On sale R20261208-00007");
  await expect(online.getByRole("listitem", { name: /GH₵40.00/ })).toContainText("Paid, not on a sale");
  await expect(online.getByRole("listitem", { name: /GH₵15.00/ })).toContainText("Waiting for the customer");
  await expect(online.getByRole("listitem", { name: /GH₵10.00/ })).toContainText("Failed, nothing taken");
  // Only the one that is on no sale can be settled; one still open can be checked.
  await expect(online.getByRole("listitem", { name: /GH₵85.00/ }).getByRole("button")).toHaveCount(0);
  await expect(online.getByRole("listitem", { name: /GH₵15.00/ }).getByRole("button", { name: "Check now" })).toBeVisible();
  expect((await new AxeBuilder({ page }).include("[aria-label='Online payments']").analyze()).violations).toEqual([]);

  await online.getByRole("listitem", { name: /GH₵40.00/ }).getByRole("button", { name: "Mark handled" }).click();
  await online.getByLabel("How was it dealt with?").fill("Repaid in cash");
  await online.getByRole("button", { name: "Mark handled" }).last().click();
  expect(sent.at(-1)).toEqual({ path: "pos/online-handled", reference: ref("b"), note: "Repaid in cash" });
  await expect(online.getByRole("listitem", { name: /GH₵40.00/ })).toContainText("Handled by hand · Repaid in cash");
  await expect(totalsBox).toContainText("0 to deal with");
  await expect(totalsBox).toContainText("GH₵40.00");
});

test("Forgot password asks for a link, says the same whatever the address, and an expired emailed link offers a new one", async ({ page }) => {
  const asked: Record<string, any>[] = [];
  await page.route("**/api/bff/forgot", (route) => {
    asked.push(route.request().postDataJSON());
    return route.fulfill({ status: 200, contentType: "application/json", body: '{"sent":true}' });
  });
  await page.route("**/api/bff/me", (route) => route.fulfill({ status: 401, contentType: "application/json", body: '{"code":"SIGNED_OUT","message":"Sign in to continue."}' }));
  await page.goto("/");
  await page.getByLabel("Email or username").fill("esi@example.invalid");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  // What was typed on the sign-in form is carried over, and an address that isn't one is not sent.
  await expect(page.getByLabel("Email")).toHaveValue("esi@example.invalid");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByLabel("Email").fill("not an address");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("alert")).toHaveText("Enter a valid email address.");
  expect(asked).toHaveLength(0);
  await page.getByLabel("Email").fill("Esi@Example.invalid");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("heading", { name: "Link on its way." })).toBeVisible();
  // It never says whether there is an account.
  await expect(page.getByText(/If there is an account for/)).toContainText("Esi@Example.invalid");
  expect(asked).toEqual([{ email: "Esi@Example.invalid" }]);
  await page.getByRole("button", { name: "Back to sign in" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to Stockly." })).toBeVisible();

  // POS and an expired link send people here with the form already open.
  await page.goto("/#/?forgot=1");
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();

  // An emailed link that has run out is said so before a password is typed.
  await page.route("**/api/bff/password-link**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: '{"valid":false}' }));
  await page.goto("/reset-password?token=old&tenant=lodge");
  await expect(page.getByRole("heading", { name: "This link has run out." })).toBeVisible();
  await expect(page.getByLabel("New password")).toHaveCount(0);
  await page.getByRole("button", { name: "Send me a new link" }).click();
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
});

test("an emailed 'confirm your email' link says whether it worked, has run out, or couldn't be checked, and can be tried again", async ({ page }) => {
  const asked: Record<string, any>[] = [];
  let boomOnce = true;
  await page.route("**/api/bff/verify-email", (route) => {
    const sent = route.request().postDataJSON();
    asked.push(sent);
    const status = sent.token === "good" ? "success" : sent.token === "old" ? "expired" : boomOnce ? ((boomOnce = false), "error") : "success";
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status }) });
  });
  await page.goto("/verify-email?token=good&tenant=lodge");
  await expect(page.getByRole("heading", { name: "Your email is confirmed." })).toBeVisible();
  expect(asked).toEqual([{ token: "good", organisation: "lodge" }]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();

  await page.goto("/verify-email?token=old&tenant=lodge");
  await expect(page.getByRole("heading", { name: "This link has run out." })).toBeVisible();
  await expect(page.getByText("Ask your administrator to send you a new one.")).toBeVisible();

  // Couldn't be asked: try again, and it goes through.
  await page.goto("/verify-email?token=retry&tenant=lodge");
  await expect(page.getByRole("heading", { name: "We couldn't check your link." })).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Your email is confirmed." })).toBeVisible();

  // No token: nothing is asked.
  asked.length = 0;
  await page.goto("/verify-email");
  await expect(page.getByRole("heading", { name: "This link has run out." })).toBeVisible();
  expect(asked).toEqual([]);
});

test("Keep me signed in is asked for only when ticked", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") return sent.push(route.request().postDataJSON()), reply(401, { code: "BAD_CREDENTIALS", message: "Wrong email or password." });
    return reply(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/");
  await expect(page.getByLabel("Keep me signed in on this device")).not.toBeChecked();
  await page.getByLabel("Email or username").fill("esi@example.invalid");
  await page.getByLabel("Password").fill("x");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText("Wrong email or password.");
  await page.getByLabel("Keep me signed in on this device").check();
  await page.getByLabel("Password").fill("y");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[0]).not.toHaveProperty("remember");
  expect(sent[1]).toMatchObject({ remember: true });
});
