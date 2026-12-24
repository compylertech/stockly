// Room page and room supplies (add-on PRD test plan).
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

async function signIn(page: Page, user: string) {
  await page.locator("label", { hasText: user }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("aside nav a").first()).toBeVisible();
}

async function open(page: Page, user: string, path: string) {
  await page.goto("/");
  await page.getByRole("button", { name: /Elysium/ }).click();
  await signIn(page, user);
  await page.goto(`/#/app/${path}`);
}

function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  return problems;
}

const amount = async (page: Page) => Number((await page.getByRole("group", { name: "Supplied, last 30 days" }).locator(".font-display").innerText()).replace(/[^\d]/g, ""));

test("room names on the grid and Overview open the room page", async ({ page }) => {
  const problems = watchConsole(page);
  await open(page, "Efua Sarpong", "checklists");
  await page.getByRole("link", { name: "Mira 2", exact: true }).click();
  await expect(page).toHaveURL(/#\/app\/checklists\/r2$/);
  await expect(page.getByRole("heading", { level: 2, name: "Mira 2" })).toBeVisible();
  await page.getByRole("link", { name: "All rooms" }).click();
  await page.getByRole("link", { name: "Open Mira 1" }).click();
  await expect(page).toHaveURL(/\/r1$/);
  await page.goto("/#/app/dashboard");
  await expect(page.getByRole("heading", { name: "Room readiness" })).toBeVisible();
  await page.getByRole("link", { name: "Solarium" }).click();
  await expect(page).toHaveURL(/\/r4$/);
  await expect(page.getByText("Nothing supplied yet")).toBeVisible();
  expect(problems).toEqual([]);
});

test("housekeeping supplies a room and the page follows", async ({ page }) => {
  const problems = watchConsole(page);
  const dialog = page.getByRole("dialog");
  await open(page, "Abena Ofori", "checklists/r1");
  await expect(page.getByRole("row", { name: /^Amenity kit/ })).toContainText("Present");
  await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
  const before = await amount(page);

  await page.getByRole("button", { name: "Supply room" }).click();
  await expect(dialog.getByLabel("Item", { exact: true })).toHaveValue("i13");
  await expect(dialog).toContainText("18 kit in stock · GHS 19 each · assembled kit");
  await expect(dialog.getByLabel("Item", { exact: true }).locator("option")).not.toContainText(["Chlorine bleach"]);

  await dialog.getByLabel("Qty", { exact: true }).fill("99");
  await dialog.getByRole("button", { name: "Record supply" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Assemble more in Recipes & kits first.");

  await dialog.getByLabel("Qty", { exact: true }).fill("1");
  await dialog.getByRole("button", { name: "Add item" }).click();
  await dialog.getByLabel("Item 2").selectOption({ label: "Dental kit" });
  await expect(dialog).toContainText("Cost GHS 24");
  await dialog.getByRole("button", { name: "Record supply" }).click();
  await expect(dialog).toBeHidden();
  expect(await amount(page)).toBe(before + 24);
  const supplies = page.getByRole("heading", { name: "Supplies" }).locator("xpath=ancestor::section");
  await expect(supplies.getByRole("row", { name: /Room amenity kit RM-MIRA1-\d{8}-1 1 kit/ })).toBeVisible();

  await page.getByRole("button", { name: "Supply room" }).click();
  await expect(dialog).toContainText("17 kit in stock");
  expect(problems).toEqual([]);
});

test("For room appears for an issue only, and the ledger shows the room", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  await open(page, "Efua Sarpong", "stock?tab=ledger");
  await page.getByRole("button", { name: "Record movement", exact: true }).click();
  const room = dialog.getByLabel("For room (optional)");
  for (const [type, shown] of [["waste", 0], ["transfer", 0], ["receive", 0], ["issue", 1]] as const) {
    await dialog.getByLabel("What happened").selectOption(type);
    await expect(room).toHaveCount(shown);
  }
  await dialog.getByLabel("Item").selectOption("i12");
  await room.selectOption("r2");
  await dialog.getByLabel(/Measured quantity/).fill("1");
  await dialog.getByRole("button", { name: "Post movement" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("tbody tr").first()).toContainText("Main Store");
  await expect(page.locator("tbody tr").first().getByRole("cell", { name: "Mira 2" })).toBeVisible();
});

test("report issue is preset to the room, archived rooms are read-only, unknown ids go back", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  await open(page, "Efua Sarpong", "checklists/r3");
  await page.getByRole("button", { name: "Report issue" }).last().click();
  await expect(dialog.getByLabel("Where")).toHaveValue("Mira 3");
  await page.keyboard.press("Escape");

  await page.goto("/#/app/checklists");
  await page.getByRole("button", { name: "Archive Mira 4" }).click();
  await page.goto("/#/app/checklists/r5");
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Supply room" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);

  await page.goto("/#/app/checklists/unknown");
  await expect(page).toHaveURL(/#\/app\/checklists$/);
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Esi Owusu");
  await page.goto("/#/app/checklists/r1");
  await expect(page).toHaveURL(/#\/app\/dashboard$/);
});

for (const width of [390, 768, 1440])
  test(`room page fits at ${width} px`, async ({ page }) => {
    const problems = watchConsole(page);
    await open(page, "Abena Ofori", "dashboard");
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/#/app/checklists/r1");
    await expect(page.getByRole("heading", { level: 2, name: "Mira 1" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (process.env.SHOTS) {
      await page.screenshot({ path: `${process.env.SHOTS}/room-${width}.png`, fullPage: true });
      if (width === 1440) {
        await page.getByRole("button", { name: "Supply room" }).click();
        await page.screenshot({ path: `${process.env.SHOTS}/supply.png` });
      }
    }
    expect(problems).toEqual([]);
  });
