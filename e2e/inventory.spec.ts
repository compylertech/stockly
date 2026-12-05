// Inventory gate: receive → issue → count → approve changes balances correctly.
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

async function signIn(page: Page, user: string) {
  await page.locator("label", { hasText: user }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("aside nav a").first()).toBeVisible();
}

async function switchTo(page: Page, user: string) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, user);
}

async function open(page: Page, user: string) {
  await page.goto("/");
  await page.getByRole("button", { name: /Elysium/ }).click();
  await signIn(page, user);
}

async function riceOnHand(page: Page) {
  await page.goto("/#/app/stock");
  await page.getByLabel("Search").fill("KIT-RICE");
  const cell = page.getByRole("row", { name: /KIT-RICE/ }).locator("td").nth(4);
  return Number((await cell.innerText()).replace(/[^\d.]/g, ""));
}

function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  return problems;
}

test("receive, issue, count and approve", async ({ page }) => {
  const problems = watchConsole(page);
  const dialog = page.getByRole("dialog");
  await open(page, "Kofi Asante");
  const start = await riceOnHand(page);

  // Receive (store keeper).
  await page.getByRole("button", { name: "Record movement", exact: true }).click();
  await dialog.getByLabel("What happened").selectOption("receive");
  await dialog.getByLabel("Item").selectOption("i1");
  await dialog.getByLabel("To store").selectOption("l2");
  await dialog.getByLabel(/Measured quantity/).fill("10");
  await dialog.getByLabel("Reference").fill("GRN-E2E");
  await dialog.getByRole("button", { name: "Post movement" }).click();
  await expect(dialog).toBeHidden();
  expect(await riceOnHand(page)).toBeCloseTo(start + 10, 3);

  // Issue (kitchen), including the negative-stock refusal.
  await switchTo(page, "Esi Owusu");
  await riceOnHand(page);
  await page.getByRole("button", { name: "Record movement of Rice (long grain)" }).click();
  await expect(dialog.getByLabel("What happened")).toHaveValue("issue");
  await dialog.getByLabel(/Measured quantity/).fill("100000");
  await dialog.getByRole("button", { name: "Post movement" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Stock can't go negative");
  await dialog.getByLabel(/Measured quantity/).fill("2.5");
  await dialog.getByRole("button", { name: "Post movement" }).click();
  await expect(dialog).toBeHidden();
  const afterIssue = await riceOnHand(page);
  expect(afterIssue).toBeCloseTo(start + 7.5, 3);

  // The ledger shows the new line at the top.
  await page.getByRole("tab", { name: /Movement ledger/ }).click();
  await expect(page.locator("tbody tr").first()).toContainText("−2.5 kg");

  // Count: one kilo short. Nothing changes until approved.
  await page.goto("/#/app/counts");
  await page.getByRole("button", { name: "Count Kitchen Store now" }).click();
  const counted = page.getByLabel("Rice (long grain) counted");
  const system = Number(await counted.getAttribute("placeholder"));
  await counted.fill(String(system - 1));
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(counted).toHaveValue(String(system - 1));
  await expect(page.getByLabel("Cooking oil counted")).toHaveValue("");
  await page.getByRole("button", { name: "Submit count" }).click();
  await expect(page.getByRole("button", { name: "Resume" })).toBeHidden();
  expect(await riceOnHand(page)).toBeCloseTo(afterIssue, 3);

  // Approve (supervisor).
  await switchTo(page, "Efua Sarpong");
  await page.goto("/#/app/approvals");
  const request = page.getByRole("listitem", { name: /Count adjustment · decrease: 1 kg Rice/ });
  await request.getByRole("button", { name: "Approve" }).click();
  await expect(request).toBeHidden();
  expect(await riceOnHand(page)).toBeCloseTo(afterIssue - 1, 3);
  expect(problems).toEqual([]);
});

test("rejecting asks for a note; your own request cannot be decided", async ({ page }) => {
  await open(page, "Efua Sarpong");
  await page.goto("/#/app/stock");
  await page.getByRole("button", { name: "Record movement of Rice (long grain)" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("What happened").selectOption("waste");
  await dialog.getByLabel("Item").selectOption("i1");
  await dialog.getByLabel(/Measured quantity/).fill("1");
  await dialog.getByLabel("Reason (required)").fill("Spilled");
  await dialog.getByRole("button", { name: "Send for approval" }).click();

  await page.goto("/#/app/approvals");
  await page.getByRole("button", { name: "Next page" }).first().isVisible();
  const own = page.getByRole("listitem", { name: /1 kg Rice/ });
  await expect(own).toContainText("Needs another approver");
  await expect(own.getByRole("button", { name: "Approve" })).toBeDisabled();

  const other = page.getByRole("listitem", { name: /Tomatoes/ });
  await other.getByRole("button", { name: "Reject" }).click();
  await dialog.getByRole("button", { name: "Reject" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Say why you're rejecting it.");
  await dialog.getByLabel("Note").fill("Need a photo");
  await dialog.getByRole("button", { name: "Reject" }).click();
  await expect(other).toBeHidden();
  await expect(page.getByText("“Need a photo”")).toBeVisible();
});

test("record a recipe sale with a preview", async ({ page }) => {
  const problems = watchConsole(page);
  await open(page, "Esi Owusu");
  const onHand = async () => {
    await page.goto("/#/app/stock");
    const out: Record<string, number> = {};
    for (const sku of ["KIT-RICE", "KIT-OIL", "KIT-TOM"]) {
      await page.getByLabel("Search").fill(sku);
      out[sku] = Number((await page.getByRole("row", { name: new RegExp(sku) }).locator("td").nth(4).innerText()).replace(/[^\d.]/g, ""));
    }
    return out;
  };
  const before = await onHand();
  await page.goto("/#/app/recipes");
  await page.getByRole("row", { name: /Jollof rice/ }).getByRole("button", { name: "Record sale" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Portions sold").fill("4");
  await expect(dialog.getByRole("row", { name: /Rice \(long grain\)/ })).toContainText("0.6 kg · Kitchen Store");
  await dialog.getByLabel("Sale reference").fill("POS-E2E");
  await dialog.getByRole("button", { name: "Record sale" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("row", { name: /Tomato stew/ })).toContainText("Awaiting activation");
  // Four portions come out of stock: 0.15 kg rice, 0.02 L oil and 0.08 kg tomatoes each.
  const after = await onHand();
  expect(before["KIT-RICE"] - after["KIT-RICE"]).toBeCloseTo(0.6, 3);
  expect(before["KIT-OIL"] - after["KIT-OIL"]).toBeCloseTo(0.08, 3);
  expect(before["KIT-TOM"] - after["KIT-TOM"]).toBeCloseTo(0.32, 3);
  expect(problems).toEqual([]);
});

test("a new empty workspace opens on the setup checklist", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create a workspace" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Organisation name").fill("Harbour Inn");
  await dialog.getByRole("button", { name: "Continue" }).click();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await dialog.getByLabel("Your name").fill("Ama Owusu");
  await dialog.getByRole("button", { name: "Create workspace" }).click();
  const checklist = page.getByRole("region", { name: "Setup checklist" });
  await expect(checklist).toContainText("0 of 7 done");
});

test("a count sheet holds only your own department's items", async ({ page }) => {
  await open(page, "Esi Owusu");
  await page.goto("/#/app/counts");
  await expect(page.getByLabel("Department")).toHaveValue("Kitchen");
  await expect(page.getByLabel("Department")).toBeDisabled();
  await page.getByLabel("Store", { exact: true }).selectOption({ label: "Bar Store" });
  await expect(page.getByLabel(/Club Beer.*counted/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Count Bar Store now" })).toHaveCount(0);
});

for (const width of [390, 768, 1440])
  test(`inventory pages fit at ${width} px with no console errors`, async ({ page }) => {
    const problems = watchConsole(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, "Efua Sarpong");
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["dashboard", "stock", "stock?tab=ledger", "stock?tab=catalogue", "recipes", "counts", "approvals"]) {
      await page.goto(`/#/app/${path}`);
      await expect(page.locator("main")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-${path.replace(/\W+/g, "-")}.png`, fullPage: true });
    }
    expect(problems).toEqual([]);
  });
