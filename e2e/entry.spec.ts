// The way in: sign in first, then (only if there is a choice) the workspace; and Demo mode as the other way in. The BFF is stood in for.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { ACCOUNTS } from "./fixtures/accounts";

// A real sign-in is the first screen: Demo mode starts off.
test.use({ storageState: { cookies: [], origins: [] } });

type Account = (typeof ACCOUNTS)[keyof typeof ACCOUNTS];

/** A server where the person signs in as one of the fixture accounts. */
async function server(page: Page, account: Account, seen: { path: string; body?: any }[] = []) {
  let active = "";
  let signedIn = false;
  const workspaces = (): any[] => account.workspaces.map((w) => ({ ...w, active: w.code === active }));
  const me = () => ({
    userId: "u1",
    email: account.email,
    name: "Ama Mensah",
    roles: ["STOCKLY_ADMIN"],
    permissions: ["INVENTORY_RECORD_USE"],
    departmentName: null,
    workspaces: workspaces(),
  });
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : undefined;
    seen.push({ path, body });
    const reply = (status: number, data: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(data) });
    if (path === "me") return signedIn ? reply(200, me()) : reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-out") return (signedIn = false), reply(200, { signedOut: true });
    if (path === "sign-in") {
      if (body.email !== account.email || body.password !== account.password)
        return reply(401, { code: "BAD_CREDENTIALS", message: "Wrong email or password." });
      if (!account.workspaces.length) return reply(200, { choose: [] });
      if (account.workspaces.length > 1 && !body.organisation) return reply(200, { choose: account.workspaces });
      active = body.organisation ?? account.workspaces[0].code;
      signedIn = true;
      return reply(200, me());
    }
    if (path === "workspaces") return reply(200, { active, workspaces: workspaces() });
    if (path === "switch") return (active = body.organisation), reply(200, me());
    if (path === "workspace") {
      const here = account.workspaces.find((w) => w.code === active)!;
      return reply(200, {
        organisation: active,
        workspaces: workspaces(),
        settings: { name: here.name, short: here.name.slice(0, 2).toUpperCase(), template: here.template },
        me: me(),
        departments: [],
        locations: [],
        stocks: [],
        items: [],
        movements: [],
        waiting: [],
        mine: [],
      });
    }
    return reply(404, { code: "NOT_FOUND", message: "No such address." });
  });
}

const fill = async (page: Page, who: Account, password: string = who.password) => {
  await page.getByLabel("Email or username").fill(who.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

test("the first screen is a sign-in, with the generic hero and Demo mode off", async ({ page }) => {
  await server(page, ACCOUNTS.single);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in to Stockly." })).toBeVisible();
  await expect(page.getByLabel("Email or username")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Forgot password?" })).toBeVisible();
  await expect(page.getByRole("link", { name: /staff account/i })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Choose a workspace." })).toHaveCount(0);

  // The panel on the right is the generic one, and the footer is the usual.
  const hero = page.getByRole("complementary", { name: "About Stockly" });
  await expect(hero).toContainText("Inventory & asset control");
  await expect(hero).toContainText("Every item,");
  await expect(hero).toContainText("Accounted for.");
  for (const label of ["Workspaces", "Industry templates", "Shared engine"]) await expect(hero).toContainText(label);
  await expect(page.getByText(`© ${new Date().getFullYear()} Stockly`)).toBeVisible();
  await expect(page.getByText("EN-GB · Africa/Accra")).toBeVisible();
  // The Demo mode switch is commented out for production, so the first screen has none.
  await expect(page.getByRole("switch", { name: "Demo mode" })).toHaveCount(0);
  // Forgot password opens the form that asks for an emailed link (its own test is in server.spec).
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("a wrong password is refused, and a person with one workspace goes straight to its Overview", async ({ page }) => {
  await server(page, ACCOUNTS.single);
  await page.goto("/");
  await fill(page, ACCOUNTS.single, "wrong");
  await expect(page.getByRole("alert")).toHaveText("Wrong email or password.");
  await expect(page.getByLabel("Password")).toHaveValue("");
  await fill(page, ACCOUNTS.single);
  await expect(page).toHaveURL(/#\/app\/dashboard$/);
  await expect(page.getByRole("navigation", { name: "Pages" })).toBeVisible();
  // One workspace: nothing to switch to, and no demo badge on a real account.
  await expect(page.getByRole("button", { name: "Switch workspace" })).toHaveCount(0);
  await expect(page.getByText("Demo", { exact: true })).toHaveCount(0);
});

test("a person with two workspaces chooses one, sees their role on each, and can switch without signing out", async ({ page }) => {
  const seen: { path: string; body?: any }[] = [];
  await server(page, ACCOUNTS.both, seen);
  await page.goto("/");
  await fill(page, ACCOUNTS.both);

  const choose = page.getByRole("region", { name: "Choose a workspace" });
  await expect(choose.getByRole("heading", { name: "Choose a workspace." })).toBeVisible();
  const cards = choose.getByRole("button", { name: /Elysium|Gryd/ });
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("Elysium Suites & Apartments");
  await expect(cards.nth(0)).toContainText("Hospitality · General Manager");
  await expect(cards.nth(1)).toContainText("Gryd Distribution");
  await expect(cards.nth(1)).toContainText("Warehouse & distribution · Receiving clerk");
  // Only administrators are offered "Create a workspace": neither role here is.
  await expect(choose.getByRole("button", { name: "Create a workspace" })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await cards.nth(1).click();
  await expect(page).toHaveURL(/#\/app\/dashboard$/);
  expect(seen.filter((s) => s.path === "sign-in").at(-1)!.body).toMatchObject({ organisation: "gryd" });

  // Switching goes back to the picker, with no password and no sign-out, and the other workspace opens.
  await page.getByRole("button", { name: "Switch workspace", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Choose a workspace." })).toBeVisible();
  await expect(page.getByText("· open now")).toBeVisible();
  await page.getByRole("button", { name: /Elysium/ }).click();
  await expect(page).toHaveURL(/#\/app\/dashboard$/);
  expect(seen.filter((s) => s.path === "switch").map((s) => s.body)).toEqual([{ organisation: "elysium" }]);
  expect(seen.map((s) => s.path)).not.toContain("sign-out");
  expect(seen.filter((s) => s.path === "sign-in")).toHaveLength(2);
});

test("a person who has not been added to a workspace is told so", async ({ page }) => {
  await server(page, ACCOUNTS.nowhere);
  await page.goto("/");
  await fill(page, ACCOUNTS.nowhere);
  await expect(page.getByRole("region", { name: "No workspaces" })).toContainText("You haven't been added to a workspace yet.");
  await page.getByRole("button", { name: "Use a different account" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to Stockly." })).toBeVisible();
});

test("an administrator is offered Create a workspace on the picker", async ({ page }) => {
  await server(page, {
    ...ACCOUNTS.both,
    workspaces: [{ ...ACCOUNTS.both.workspaces[0], role: "Administrator" }, ACCOUNTS.both.workspaces[1]],
  } as unknown as Account);
  await page.goto("/");
  await fill(page, ACCOUNTS.both);
  await page.getByRole("button", { name: "Create a workspace" }).click();
  await expect(page.getByRole("note")).toContainText("platform");
});

// Skipped while the Demo mode switch is commented out (apps/stockly/src/pages/SignIn.tsx). Restore the switch and these two together.
test.skip("Demo mode swaps the sign-in for templates, then staff profiles, and survives a reload", async ({ page }) => {
  await server(page, ACCOUNTS.single);
  await page.goto("/");
  const demo = page.getByRole("switch", { name: "Demo mode" });
  await demo.click();
  await expect(demo).toBeChecked();
  await expect(page.getByLabel("Email or username")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Choose a template." })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("switch", { name: "Demo mode" })).toBeChecked();
  await expect(page.getByRole("heading", { name: "Choose a template." })).toBeVisible();

  // Two templates, in the card style of the workspaces; the hero stays generic until one is chosen.
  await expect(page.getByRole("button", { name: /Elysium Suites & Apartments/ })).toContainText("Hospitality template");
  await expect(page.getByRole("button", { name: /Volta Distribution Ltd/ })).toContainText("Warehouse & distribution template");
  const hero = page.getByRole("complementary", { name: "About Stockly" });
  await expect(hero).toContainText("Industry templates");

  await page.getByRole("button", { name: /Elysium Suites & Apartments/ }).click();
  await expect(page.getByRole("heading", { name: "Sign in to your workspace." })).toBeVisible();
  await expect(hero).toContainText("Hospitality");
  await expect(hero).toContainText("Lines tracked");
  await expect(hero).toContainText("Registered assets");
  // Back to the templates, and the other one: the hero follows the template.
  await page.getByRole("button", { name: "Back to templates" }).click();
  await expect(page.getByRole("heading", { name: "Choose a template." })).toBeVisible();
  await page.getByRole("button", { name: /Volta Distribution Ltd/ }).click();
  await expect(hero).toContainText("Warehouse & distribution");

  await page.locator("label", { hasText: "Kwesi Appiah" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/#\/app\/dashboard$/);
  // A demo session says so, and is not a real account.
  await expect(page.getByText("Demo", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Switch workspace", exact: true })).toHaveCount(0);

  // Signing out returns to the entry screen with Demo mode as it was: still on, at the staff profiles of the same template.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("switch", { name: "Demo mode" })).toBeChecked();
  await expect(page.getByRole("heading", { name: "Sign in to your workspace." })).toBeVisible();
  await page.getByRole("button", { name: "Back to templates" }).click();
  await expect(page.getByRole("heading", { name: "Choose a template." })).toBeVisible();
});

test.skip("switching Demo mode off puts the demo selection away and returns to the sign-in", async ({ page }) => {
  await server(page, ACCOUNTS.single);
  await page.goto("/");
  await page.getByRole("switch", { name: "Demo mode" }).click();
  await page.getByRole("button", { name: /Elysium Suites & Apartments/ }).click();
  await expect(page.getByRole("heading", { name: "Sign in to your workspace." })).toBeVisible();
  await page.getByRole("switch", { name: "Demo mode" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to Stockly." })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "About Stockly" })).toContainText("Industry templates");
  // Back on, it starts again from the templates, not from the staff profiles.
  await page.getByRole("switch", { name: "Demo mode" }).click();
  await expect(page.getByRole("heading", { name: "Choose a template." })).toBeVisible();

  // A demo session left behind does not stand in for a sign-in once Demo mode is off.
  await page.getByRole("button", { name: /Volta/ }).click();
  await page.locator("label", { hasText: "Kwesi Appiah" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.evaluate(() => localStorage.removeItem("stockly-demo"));
  await page.goto("/#/app/dashboard");
  await page.reload();
  await expect(page.getByRole("navigation", { name: "Pages" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sign in to Stockly." })).toBeVisible();
});
