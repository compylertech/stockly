// Foundation gate: every sample user in both workspaces sees exactly their pages.
import { expect, test, type Page } from "@playwright/test";

const ALL = ["Overview", "Stock", "Recipes & kits", "Laundry & linen", "Rooms & inspections", "Equipment", "Stock counts", "Approvals", "Reports & audit", "Workspace settings"];
const KITCHEN = ["Overview", "Stock", "Recipes & kits", "Stock counts"];
const HOUSEKEEPING = ["Overview", "Laundry & linen", "Rooms & inspections"];

const V = ["Overview", "Stock", "Kits & bundles", "Pallets & crates", "Zones & safety checks", "Fleet & equipment", "Stock counts", "Approvals", "Reports & audit", "Workspace settings"];
const pick = (list: string[], mask: string) => list.filter((_, i) => mask[i] === "1");
const without = (...names: string[]) => ALL.filter((n) => !names.includes(n));

const SIDEBARS: Record<string, string[]> = {
  "Ama Mensah": ALL,
    "Efua Sarpong": ALL,
    "Kofi Asante": ["Overview", "Stock", "Recipes & kits", "Laundry & linen", "Stock counts", "Reports & audit"],
    "Esi Owusu": KITCHEN,
    "Yaw Boateng": ["Overview", "Stock", "Stock counts"],
    "Akua Darko": ["Overview", "Stock", "Laundry & linen", "Stock counts"],
    "Abena Ofori": HOUSEKEEPING,
    "Kwame Adjei": ["Overview", "Stock", "Rooms & inspections", "Stock counts"],
    "Kojo Nkrumah": ["Overview", "Rooms & inspections", "Equipment", "Stock counts"],
    "Dela Kumah": without("Approvals"),
    "Nana Yeboah": KITCHEN,
    "Mawuli Tetteh": ["Overview", "Stock", "Stock counts"],
  "Adjoa Mensah": HOUSEKEEPING,
};

async function sidebar(page: Page, workspace: string, user: string) {
  await page.goto("/");
  await page.evaluate(() => (localStorage.clear(), localStorage.setItem("stockly-demo", "1")));
  await page.reload();
  await page.getByRole("button", { name: new RegExp(workspace) }).click();
  await page.locator("label", { hasText: user }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  const links = page.locator("aside nav a");
  await expect(links.first()).toBeVisible();
  // Drop the pending-approvals badge from the text.
  return (await links.allInnerTexts()).map((t) => t.replace(/\s*\d+\s*$/, "").trim());
}

test.use({ viewport: { width: 1440, height: 900 } });

test.describe("Elysium sidebars (PRD section 8)", () => {
  for (const [user, expected] of Object.entries(SIDEBARS))
    test(user, async ({ page }) => {
      expect(await sidebar(page, "Elysium", user)).toEqual(expected);
    });
});

const VOLTA: Record<string, string> = {
  "Kwesi Appiah": "1111111111",
  "Adwoa Boakye": "1111111111",
  "Yaw Darko": "1111001010",
  "Kofi Owusu": "1111101000",
  "Akosua Frimpong": "1100101000",
  "Nana Asare": "1000100000",
  "Ebo Quaye": "1100111000",
  "Selorm Agbeko": "1111111011",
  "Kwabena Osei": "1111101000",
  "Esi Amponsah": "1100101000",
};

test.describe("Volta sidebars", () => {
  for (const [user, mask] of Object.entries(VOLTA))
    test(user, async ({ page }) => {
      expect(await sidebar(page, "Volta", user)).toEqual(pick(V, mask));
    });
});

test("a warehouse's kits page offers kits only, never recipes for dishes", async ({ page }) => {
  await sidebar(page, "Volta", "Kwesi Appiah");
  await page.goto("/#/app/recipes");
  await expect(page.getByRole("button", { name: "New kit" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Recipes/ })).toHaveCount(0);
  await expect(page.getByText("Theoretical vs actual")).toHaveCount(0);
  await expect(page.getByText("Dishes and drinks")).toHaveCount(0);
});

test("a page the user may not see redirects to Overview", async ({ page }) => {
  await sidebar(page, "Elysium", "Abena Ofori");
  for (const path of ["stock", "approvals", "settings", "reports"]) {
    await page.goto(`/#/app/${path}`);
    await expect(page).toHaveURL(/#\/app\/dashboard$/);
  }
});

test("no console errors across sign-in and every settings tab", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await sidebar(page, "Elysium", "Dela Kumah");
  await page.goto("/#/app/settings");
  const tabs = [
    ["General", "Terminology"],
    ["Places and lists", "Units of measure"],
    ["Checklists", "Standard guest room"],
    ["Movement rules", "Count adjustment"],
    ["Roles", "Submit stock counts"],
    ["Team", "Show people without access"],
  ];
  for (const [name, content] of tabs) {
    const tab = page.getByRole("tab", { name: new RegExp(`^${name}`) });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toContainText(content);
  }
  expect(problems).toEqual([]);
});

test("create-workspace wizard validates, then opens an empty workspace", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create a workspace" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Enter the organisation's name.");
  await dialog.getByLabel("Organisation name").fill("Coastal Lodge Takoradi");
  await dialog.getByRole("button", { name: "Continue" }).click();
  await dialog.getByRole("button", { name: "Continue" }).click();
  // Still open: reaching step three must not submit it.
  await expect(dialog.getByLabel("Your name")).toBeVisible();
  await dialog.getByLabel("Your name").fill("Ama Owusu");
  await dialog.getByRole("button", { name: "Create workspace" }).click();
  await expect(page).toHaveURL(/#\/app\/dashboard$/);
  await expect(page.locator("aside")).toContainText("Coastal Lodge Takoradi");
  await page.reload();
  await expect(page.locator("aside")).toContainText("Ama Owusu");
});

test("dialog traps focus, closes on Escape and returns focus", async ({ page }) => {
  await page.goto("/");
  const opener = page.getByRole("button", { name: "Create a workspace" });
  await opener.click();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(opener).toBeFocused();
});

test("on a phone the sidebar is a drawer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Elysium/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("aside")).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.locator("aside nav")).toBeVisible();
  await page.goto("/#/app/settings");
  for (const path of ["settings", "dashboard"]) {
    await page.goto(`/#/app/${path}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});
