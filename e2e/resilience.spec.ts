// Failure and concurrency: two tabs, blocked storage and a broken record.
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

async function signIn(page: Page, user: string) {
  await page.goto("/");
  // The app loads after the page does, so wait for it before looking.
  await expect(page.getByRole("heading", { name: /Choose a workspace|Sign in to your workspace/ })).toBeVisible();
  if (await page.getByRole("button", { name: /Elysium/ }).isVisible()) await page.getByRole("button", { name: /Elysium/ }).click();
  await page.locator("label", { hasText: user }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("aside nav a").first()).toBeVisible();
}

async function issueRice(page: Page, quantity: string, reference: string) {
  await page.getByRole("button", { name: "Record movement", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("What happened").selectOption("issue");
  await dialog.getByLabel("Item").selectOption("i1");
  await dialog.getByLabel(/Measured quantity/).fill(quantity);
  await dialog.getByLabel("Reference").fill(reference);
  await dialog.getByRole("button", { name: "Post movement" }).click();
  return dialog;
}

test("two tabs don't overwrite each other, and each keeps its own user", async ({ context }) => {
  const first = await context.newPage();
  await signIn(first, "Esi Owusu");
  await first.goto("/#/app/stock");
  const second = await context.newPage();
  await second.goto("/#/app/dashboard");
  await second.getByRole("button", { name: "Sign out" }).click();
  await signIn(second, "Efua Sarpong");
  await second.goto("/#/app/stock");

  await expect(await issueRice(first, "1", "TAB-ONE")).toBeHidden();
  // The second tab sees the first tab's reference and refuses to use it again.
  const refused = await issueRice(second, "2", "TAB-ONE");
  await expect(refused.getByRole("alert")).toContainText("already recorded");
  await refused.getByLabel("Reference").fill("TAB-TWO");
  await refused.getByRole("button", { name: "Post movement" }).click();
  await expect(refused).toBeHidden();

  await first.getByRole("tab", { name: /Movement ledger/ }).click();
  await expect(first.locator("tbody")).toContainText("TAB-TWO");
  await expect(first.locator("tbody")).toContainText("TAB-ONE");
  await expect(first.locator("aside")).toContainText("Esi Owusu");
});

test("says so when the browser can't save", async ({ page }) => {
  await signIn(page, "Esi Owusu");
  await page.goto("/#/app/stock");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await issueRice(page, "1", "NO-SPACE");
  await expect(page.getByText("This browser couldn't save the change.")).toBeVisible();
});

test("a broken record shows an error screen with a way out", async ({ page }) => {
  await signIn(page, "Esi Owusu");
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("stockly-ws-v4-elysium")!);
    state.mv = null;
    localStorage.setItem("stockly-ws-v4-elysium", JSON.stringify(state));
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await page.getByRole("button", { name: "Choose a workspace" }).click();
  await expect(page.getByRole("button", { name: /Volta/ })).toBeVisible();
});
