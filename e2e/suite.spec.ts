// The shell hosts both apps, switches between them and survives one failing to load.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.use({ viewport: { width: 1440, height: 900 } });

function watchConsole(page: Page) {
  const problems: string[] = [];
  // The till asks who is signed in, and a person who is not gets a 401: that is the answer, not a fault.
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && !/status of 401/.test(m.text()) && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  return problems;
}

async function signIn(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Elysium/ }).click();
  await page.locator("label", { hasText: "Efua Sarpong" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("aside nav a").first()).toBeVisible();
}

async function switchApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Switch app" }).click();
  await page
    .getByRole("navigation", { name: "Apps" })
    .getByRole("link", { name: new RegExp(`^${name}`) })
    .click();
}

test("switch to POS and back, keeping the session and Stockly's layout", async ({ page }) => {
  const problems = watchConsole(page);
  await signIn(page);
  const wideOnly = page.getByRole("button", { name: "Report issue" }).getByText("Report issue");
  await expect(wideOnly).toBeVisible();

  const icon = page.locator('link[rel="icon"]');
  await expect(icon).toHaveAttribute("href", "/favicon-stockly.svg");
  await switchApp(page, "POS");
  await expect(page.getByRole("heading", { name: "Sign in to the till" })).toBeVisible();
  await expect(page).toHaveURL(/#\/pos$/);
  await expect(page.locator("aside")).toHaveCount(0);
  // Each app has its own icon in the tab.
  await expect(icon).toHaveAttribute("href", "/favicon-pos.svg");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await switchApp(page, "Stockly");
  await expect(page).toHaveURL(/#\/app\/dashboard$/);
  await expect(page.locator("aside nav a").first()).toBeVisible();
  await expect(icon).toHaveAttribute("href", "/favicon-stockly.svg");
  // POS's styles are now in the page too and must not undo Stockly's responsive ones.
  await expect(wideOnly).toBeVisible();

  await page.goBack();
  await expect(page.getByRole("heading", { name: "Sign in to the till" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("the switcher is accessible and fits a phone", async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole("button", { name: "Switch app" }).click();
  await expect(page.getByRole("navigation", { name: "Apps" })).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("the switcher names the workspace, tints the current app, moves by arrow keys and returns focus", async ({ page }) => {
  await signIn(page);
  const grid = page.getByRole("button", { name: "Switch app" });
  await grid.click();
  const panel = page.getByRole("navigation", { name: "Apps" });
  await expect(panel.getByRole("link", { name: /^Stockly/ })).toHaveAttribute("aria-current", "page");
  await expect(panel.getByRole("link", { name: /^Stockly/ })).toContainText("Inventory");
  await expect(panel.getByRole("link", { name: /^POS/ })).toContainText("Point of sale");
  expect((await panel.boundingBox())!.width).toBeLessThanOrEqual(300);
  await expect(panel.getByRole("link", { name: /^Stockly/ })).toBeFocused();
  // Stockly is the last tile (Frontdesk, POS, Tickets, Stockly), so back is Tickets.
  await page.keyboard.press("ArrowLeft");
  await expect(panel.getByRole("link", { name: /^Tickets/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(grid).toBeFocused();
});

test("switching lands on the screen last used in the other app", async ({ page }) => {
  await signIn(page);
  await page.goto("/#/app/stock");
  await expect(page.locator("aside nav a").first()).toBeVisible();
  await switchApp(page, "POS");
  await expect(page).toHaveURL(/#\/pos$/);
  await switchApp(page, "Stockly");
  await expect(page).toHaveURL(/#\/app\/stock$/);
});

test.describe("without the offline cache", () => {
  // The cache would serve POS from disk, so there would be nothing to fail.
  test.use({ serviceWorkers: "block" });

  test("an app that fails to load leaves the others usable", async ({ page }) => {
    await page.route("**/remotes/pos/**", (route) => route.abort());
    await page.goto("/#/pos");
    await expect(page.getByRole("alert")).toContainText("POS couldn't be loaded");
    await switchApp(page, "Stockly");
    await expect(page.getByRole("heading", { name: "Choose a template." })).toBeVisible();
  });
});
