// A wrong entry is cancelled by an opposite one that another person approves.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.use({ viewport: { width: 1440, height: 900 } });

async function signIn(page: Page, user: string) {
  await page.locator("label", { hasText: user }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("aside nav a").first()).toBeVisible();
}

async function riceOnHand(page: Page) {
  await page.goto("/#/app/stock");
  await page.getByLabel("Search").fill("KIT-RICE");
  const cell = page.getByRole("row", { name: /KIT-RICE/ }).locator("td").nth(4);
  return Number((await cell.innerText()).replace(/[^\d.]/g, ""));
}

test("reverse a wrong receipt, with a second person approving", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  const dialog = page.getByRole("dialog");
  await page.goto("/");
  await page.getByRole("button", { name: /Elysium/ }).click();
  await signIn(page, "Kofi Asante");
  const start = await riceOnHand(page);

  await page.getByRole("button", { name: "Record movement", exact: true }).click();
  await dialog.getByLabel("What happened").selectOption("receive");
  await dialog.getByLabel("Item").selectOption("i1");
  await dialog.getByLabel("To store").selectOption("l2");
  await dialog.getByLabel(/Measured quantity/).fill("1000");
  await dialog.getByRole("button", { name: "Post movement" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("tab", { name: /Movement ledger/ }).click();
  const wrong = page.locator("tbody tr").first();
  await wrong.getByRole("button", { name: /^Reverse #/ }).click();
  expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Send for approval" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Say what was wrong with the entry.");
  await dialog.getByLabel("What was wrong").fill("Typed 1000 for 100");
  await dialog.getByRole("button", { name: "Send for approval" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("tbody tr").first()).toContainText("Reversal of #");
  await expect(page.locator("tbody tr").nth(1)).toContainText("Reversal waiting");
  expect(await riceOnHand(page)).toBeCloseTo(start + 1000, 3);

  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "Efua Sarpong");
  await page.goto("/#/app/approvals");
  const request = page.getByRole("listitem", { name: /Reversal of .*1,000 kg Rice/ });
  await request.getByRole("button", { name: "Approve" }).click();
  await expect(request).toBeHidden();
  expect(await riceOnHand(page)).toBeCloseTo(start, 3);
  await page.getByRole("tab", { name: /Movement ledger/ }).click();
  await expect(page.locator("tbody tr").nth(1)).toContainText("Reversed · #");
  await expect(page.locator("tbody tr").nth(1).getByRole("button", { name: /^Reverse #/ })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("a workspace of your own has no Switch to", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Elysium/ }).click();
  await signIn(page, "Efua Sarpong");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Back to templates" }).click();
  await page.getByRole("button", { name: "Create a workspace" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Organisation name").fill("Harbour Inn");
  await dialog.getByRole("button", { name: "Continue" }).click();
  await dialog.getByText("Pre-filled stock, staff").click();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await dialog.getByLabel("Your name").fill("Ama Owusu");
  await dialog.getByRole("button", { name: "Create workspace" }).click();
  await page.goto("/#/app/settings?tab=team");
  await expect(page.getByRole("button", { name: "Remove access" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Switch to" })).toHaveCount(0);
});
