// WCAG 2.1 A and AA checks (axe) on every screen, tab and dialog.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

async function check(page: Page, where: string, found: string[]) {
  // Let colour transitions settle so contrast is measured on the final state.
  await page.waitForTimeout(250);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  for (const v of violations)
    found.push(`${where}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target.join(" ")} :: ${v.nodes[0].failureSummary?.split("\n")[1]?.trim()}`);
}

async function signIn(page: Page, user: string) {
  await page.goto("/");
  await page.evaluate(() => (localStorage.clear(), localStorage.setItem("stockly-demo", "1")));
  await page.reload();
  await page.getByRole("button", { name: /Elysium/ }).click();
  await page.locator("label", { hasText: user }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("aside nav a").first()).toBeVisible();
}

const dialogCheck = async (page: Page, name: string | RegExp, where: string, found: string[]) => {
  await page.getByRole("button", { name }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await check(page, where, found);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
};

test("sign-in, staff picker and wizard", async ({ page }) => {
  const found: string[] = [];
  await page.goto("/");
  await check(page, "workspaces", found);
  await page.getByRole("button", { name: "Create a workspace" }).click();
  await check(page, "wizard 1", found);
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Organisation name").fill("A11y Inn");
  await dialog.getByRole("button", { name: "Continue" }).click();
  await check(page, "wizard 2", found);
  await dialog.getByRole("button", { name: "Continue" }).click();
  await check(page, "wizard 3", found);
  await dialog.getByLabel("Your name").fill("Ama Owusu");
  await dialog.getByRole("button", { name: "Create workspace" }).click();
  await check(page, "empty overview", found);
  for (const path of ["stock", "checklists", "assets", "reusables", "recipes", "counts", "reports"]) {
    await page.goto(`/#/app/${path}`);
    await check(page, `empty ${path}`, found);
  }
  await page.getByRole("button", { name: /^Switch workspace/ }).click();
  await page.getByRole("button", { name: /Elysium/ }).click();
  await check(page, "staff picker", found);
  expect(found).toEqual([]);
});

test("every page and tab", async ({ page }) => {
  test.setTimeout(120_000);
  const found: string[] = [];
  await signIn(page, "Efua Sarpong");
  const tabbed: Record<string, string[]> = {
    dashboard: [],
    stock: ["Movement ledger", "Catalogue"],
    recipes: [],
    reusables: [],
    checklists: ["Resolved", "Inspection history"],
    assets: ["Retired"],
    counts: ["Laundry & linen", "Equipment"],
    approvals: [],
    reports: ["Departments", "People", "Stock & value", "Audit trail"],
    settings: ["Places and lists", "Checklists", "Movement rules", "Roles", "Team"],
  };
  for (const [path, tabs] of Object.entries(tabbed)) {
    await page.goto(`/#/app/${path}`);
    await check(page, path, found);
    for (const tab of tabs) {
      await page.getByRole("tab", { name: new RegExp(`^${tab}`) }).first().click();
      await check(page, `${path} / ${tab}`, found);
    }
  }
  await page.goto("/#/app/reports");
  await page.getByRole("tab", { name: "Departments" }).click();
  await page.getByRole("row", { name: /^Kitchen/ }).click();
  await check(page, "team report", found);
  await page.getByRole("tab", { name: "People" }).click();
  await page.getByRole("row", { name: /Esi Owusu/ }).click();
  await check(page, "person report", found);
  await page.getByRole("button", { name: /alerts$/ }).click();
  await check(page, "alerts menu", found);
  expect(found).toEqual([]);
});

test("dialogs", async ({ page }) => {
  test.setTimeout(120_000);
  const found: string[] = [];
  await signIn(page, "Efua Sarpong");
  await dialogCheck(page, "Report issue", "report issue", found);
  await page.goto("/#/app/stock");
  await dialogCheck(page, "Record movement", "movement", found);
  await dialogCheck(page, "Add Stock Item", "add stock item", found);
  await page.goto("/#/app/recipes");
  await dialogCheck(page, "New recipe", "recipe", found);
  await dialogCheck(page, "Record sale", "record sale", found);
  await page.goto("/#/app/approvals");
  await dialogCheck(page, "Reject", "reject", found);
  await page.goto("/#/app/reusables");
  await dialogCheck(page, "Create type", "new type", found);
  await dialogCheck(page, "Move linen", "move linen", found);
  await dialogCheck(page, /^Receive /, "receive linen", found);
  await dialogCheck(page, "Add size", "add size", found);
  await dialogCheck(page, "Rename", "rename type", found);
  await page.goto("/#/app/checklists");
  await dialogCheck(page, "Inspect", "checklist", found);
  await dialogCheck(page, "Add room", "add room", found);
  await page.goto("/#/app/checklists/r1");
  await check(page, "room page", found);
  await dialogCheck(page, /^Supply room$/, "supply room", found);
  await page.goto("/#/app/assets");
  await dialogCheck(page, "Register equipment", "register", found);
  await dialogCheck(page, /^Details of/, "asset details", found);
  await dialogCheck(page, /^Update A-/, "asset update", found);
  await dialogCheck(page, /^Retire A-/, "retire", found);
  // Staff and workspace dialogs need an administrator.
  await signIn(page, "Dela Kumah");
  await page.goto("/#/app/settings?tab=team");
  await dialogCheck(page, "Add staff", "add staff", found);
  await page.goto("/#/app/settings");
  await dialogCheck(page, "Delete workspace", "delete workspace", found);
  expect(found).toEqual([]);
});

test("every page on a phone, with the drawer open", async ({ page }) => {
  test.setTimeout(120_000);
  const found: string[] = [];
  await signIn(page, "Efua Sarpong");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["dashboard", "stock", "recipes", "reusables", "checklists", "checklists/r1", "assets", "counts", "approvals", "reports", "settings"]) {
    await page.goto(`/#/app/${path}`);
    await check(page, `phone ${path}`, found);
  }
  await page.getByRole("button", { name: "Open menu" }).click();
  await check(page, "phone drawer", found);
  expect(found).toEqual([]);
});
