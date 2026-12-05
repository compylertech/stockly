// Operations gate: a failed inspection raises findings that can be resolved.
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

async function signIn(page: Page, user: string) {
  await page.locator("label", { hasText: user }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("aside nav a").first()).toBeVisible();
}

async function open(page: Page, user: string, path: string, workspace = /Elysium/) {
  await page.goto("/");
  await page.getByRole("button", { name: workspace }).click();
  await signIn(page, user);
  await page.goto(`/#/app/${path}`);
}

async function switchTo(page: Page, user: string, path: string) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, user);
  await page.goto(`/#/app/${path}`);
}

function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  return problems;
}

test("a failed inspection raises findings that another person resolves", async ({ page }) => {
  const problems = watchConsole(page);
  const dialog = page.getByRole("dialog");
  await open(page, "Abena Ofori", "checklists");
  const room = page.getByRole("listitem", { name: "Mira 2" });
  await expect(room).toContainText("Checked");

  await room.getByRole("button", { name: "View checklist" }).click();
  await dialog.getByLabel("TV remote found").fill("0");
  await dialog.getByRole("button", { name: "Iron intact" }).click();
  await dialog.getByRole("button", { name: "AC unit working" }).click();
  await expect(dialog).toContainText("3 findings will be raised");
  await dialog.getByRole("button", { name: "Submit inspection" }).click();
  await expect(dialog).toBeHidden();
  await expect(room).toContainText("Issue reported · 3");

  // Housekeeping can report but not resolve.
  const remote = page.getByRole("row", { name: "Mira 2 TV remote: Missing / not observed" });
  await expect(page.getByRole("row", { name: "Mira 2 Iron: Damaged" })).toBeVisible();
  await expect(remote.getByRole("button", { name: "Resolve" })).toHaveCount(0);

  await switchTo(page, "Efua Sarpong", "checklists");
  await remote.getByLabel("Assign Mira 2 TV remote").selectOption({ label: "Kojo Nkrumah" });
  await expect(remote).toContainText("Assigned to Kojo Nkrumah");
  await remote.getByRole("button", { name: "Resolve" }).click();
  await expect(page.getByText("Add a note saying how it was resolved.")).toBeVisible();
  await remote.getByLabel("Note for Mira 2 TV remote").fill("Found in drawer");
  await remote.getByRole("button", { name: "Resolve" }).click();
  await expect(room).toContainText("Issue reported · 2");
  await page.getByRole("tab", { name: /^Resolved/ }).click();
  await expect(remote).toContainText("Found in drawer");
  expect(problems).toEqual([]);
});

test("add a room with a new template, then archive it", async ({ page }) => {
  await open(page, "Efua Sarpong", "checklists");
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Add room" }).click();
  await dialog.getByLabel("Room name").fill("Mira 5");
  await dialog.getByLabel("Checklist template").selectOption("__new");
  await dialog.getByLabel("Item 1", { exact: true }).fill("Kettle");
  await dialog.getByRole("button", { name: "Add room" }).click();
  const room = page.getByRole("listitem", { name: "Mira 5" });
  await expect(room).toContainText("Mira 5 checklist · 1 items");
  await room.getByRole("button", { name: "Archive Mira 5" }).click();
  await expect(room).toBeHidden();
});

test("linen: move, write off with approval, receive and create a type", async ({ page }) => {
  const problems = watchConsole(page);
  const dialog = page.getByRole("dialog");
  await open(page, "Efua Sarpong", "reusables");
  const bedsheet = page.getByRole("region", { name: "Bedsheet" });
  await expect(bedsheet).toContainText("100 owned · reconciles");

  await page.getByRole("button", { name: "Receive Bedsheet King" }).click();
  await dialog.getByLabel("Pieces received").fill("4");
  await dialog.getByRole("button", { name: "Receive" }).click();
  await expect(bedsheet).toContainText("104 owned · reconciles");

  await page.getByRole("button", { name: "Move Bedsheet King" }).click();
  await dialog.getByLabel("To", { exact: true }).selectOption("Lost (written off)");
  await dialog.getByLabel("Pieces").fill("1000");
  await dialog.getByLabel("Reason (required)").fill("Burnt");
  await dialog.getByRole("button", { name: "Send for approval" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Only");
  await dialog.getByLabel("Pieces").fill("1");
  await dialog.getByRole("button", { name: "Send for approval" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("row", { name: /Burnt/ })).toContainText("Waiting");

  await page.getByRole("button", { name: "Create type" }).click();
  await dialog.getByLabel("Type name").fill("Bath mat");
  await dialog.getByLabel("Size 1", { exact: true }).fill("Standard");
  await dialog.getByLabel("Opening count 1").fill("12");
  await dialog.getByRole("button", { name: "Create type" }).click();
  await expect(page.getByRole("region", { name: "Bath mat" })).toContainText("1 size · 12 owned");

  // A view-only role sees why it cannot move anything.
  await switchTo(page, "Ama Mensah", "reusables");
  await expect(page.getByText("As general manager you can view positions here.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Move linen" })).toBeDisabled();
  expect(problems).toEqual([]);
});

test("linen cycle: to rooms, dirty, washed, back, then an approved write-off", async ({ page }) => {
  const problems = watchConsole(page);
  const dialog = page.getByRole("dialog");
  await open(page, "Abena Ofori", "reusables");
  const queen = page.getByRole("region", { name: "Bedsheet" }).getByRole("row", { name: /Queen/ });
  const position = async () => {
    const [clean, rooms, dirty, washing, damaged, lost, owned] = (await queen.locator("td").allInnerTexts()).slice(1).map(Number);
    return { clean, rooms, dirty, washing, damaged, lost, owned };
  };
  const move = async (from: string, to: string, pieces: number, reason = "") => {
    await page.getByRole("button", { name: "Move Bedsheet Queen" }).click();
    await dialog.getByLabel("From").selectOption(from);
    await dialog.getByLabel("To", { exact: true }).selectOption(to);
    await dialog.getByLabel("Pieces").fill(String(pieces));
    if (reason) await dialog.getByLabel("Reason (required)").fill(reason);
    await dialog.getByRole("button", { name: reason ? "Send for approval" : "Record movement" }).click();
    await expect(dialog).toBeHidden();
  };
  const start = await position();

  await move("Clean store", "In rooms", 5);
  expect(await position()).toEqual({ ...start, clean: start.clean - 5, rooms: start.rooms + 5 });
  await move("In rooms", "Dirty", 5);
  expect(await position()).toEqual({ ...start, clean: start.clean - 5, dirty: 5 });
  await queen.getByRole("button", { name: "Wash all dirty (5)" }).click();
  await expect(queen.getByRole("button", { name: "Return washed (5)" })).toBeVisible();
  expect(await position()).toEqual({ ...start, clean: start.clean - 5, washing: 5 });
  await queen.getByRole("button", { name: "Return washed (5)" }).click();
  await expect(queen.getByRole("button", { name: /Return washed/ })).toHaveCount(0);
  expect(await position()).toEqual(start);

  // A write-off moves nothing until someone else approves it, and never changes what is owned.
  await move("In rooms", "Lost (written off)", 2, "Torn in wash");
  expect(await position()).toEqual(start);
  await switchTo(page, "Efua Sarpong", "approvals");
  const request = page.getByRole("listitem", { name: /Linen write-off: 2 pcs Bedsheet · Queen/ });
  await request.getByRole("button", { name: "Approve" }).click();
  await expect(request).toBeHidden();
  await page.goto("/#/app/reusables");
  expect(await position()).toEqual({ ...start, rooms: start.rooms - 2, lost: start.lost + 2 });
  expect(problems).toEqual([]);
});

test("equipment: register, update and retire", async ({ page }) => {
  const problems = watchConsole(page);
  const dialog = page.getByRole("dialog");
  await open(page, "Kojo Nkrumah", "assets");
  await page.getByRole("button", { name: "Register equipment" }).click();
  await dialog.getByLabel("Name").fill("Pedestal fan");
  await dialog.getByLabel("Category").selectOption("Fan");
  await expect(dialog).toContainText("FAN-001");
  await dialog.getByRole("button", { name: "Register" }).click();
  await expect(dialog).toBeHidden();

  await page.getByLabel("Search equipment").fill("FAN-001");
  await page.getByRole("button", { name: "Update FAN-001" }).click();
  await dialog.getByLabel("Condition").selectOption("Damaged");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /FAN-001/ })).toContainText("Damaged");

  // Damaging it opened a repair issue, which someone else closes before it can be retired.
  await switchTo(page, "Efua Sarpong", "checklists");
  const issue = page.getByRole("row", { name: /Pedestal fan \(FAN-001\): Damaged/ });
  await issue.getByLabel(/^Note for/).fill("Beyond repair");
  await issue.getByRole("button", { name: "Resolve" }).click();
  await expect(issue).toBeHidden();
  await switchTo(page, "Kojo Nkrumah", "assets");
  await page.getByLabel("Search equipment").fill("FAN-001");
  await page.getByRole("button", { name: "Retire FAN-001" }).click();
  await dialog.getByRole("button", { name: "Send for approval" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Say why");
  await dialog.getByLabel("Reason").selectOption("Disposed");
  await dialog.getByRole("button", { name: "Send for approval" }).click();
  await expect(page.getByRole("row", { name: /FAN-001/ })).toContainText("Retirement waiting");
  await expect(page.getByRole("button", { name: "Retire FAN-001" })).toBeDisabled();

  await switchTo(page, "Efua Sarpong", "approvals");
  const request = page.getByRole("listitem", { name: /Equipment retirement: 1 asset Pedestal fan/ });
  await request.getByRole("button", { name: "Approve" }).click();
  await expect(request).toBeHidden();
  await expect(page.getByText("Equipment retirement · Pedestal fan (FAN-001)")).toBeVisible();
  await page.goto("/#/app/assets");
  await page.getByRole("tab", { name: /^Retired/ }).click();
  await expect(page.getByRole("row", { name: /FAN-001/ })).toContainText("Disposed");
  expect(problems).toEqual([]);
});

test("the warehouse uses its own labels", async ({ page }) => {
  await open(page, "Adwoa Boakye", "reusables", /Volta/);
  await expect(page.getByRole("heading", { level: 1, name: "Pallets & crates" })).toBeVisible();
  await page.goto("/#/app/checklists");
  await expect(page.getByRole("heading", { level: 1, name: "Zones & safety checks" })).toBeVisible();
  await page.goto("/#/app/assets");
  await expect(page.getByRole("heading", { level: 1, name: "Fleet & equipment" })).toBeVisible();
});

for (const width of [390, 768, 1440])
  test(`operations pages fit at ${width} px with no console errors`, async ({ page }) => {
    const problems = watchConsole(page);
    await open(page, "Efua Sarpong", "dashboard");
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["reusables", "checklists", "assets"]) {
      await page.goto(`/#/app/${path}`);
      await expect(page.locator("main")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-${path}.png`, fullPage: true });
    }
    if (process.env.SHOTS && width === 1440) {
      await page.goto("/#/app/checklists");
      await page.getByRole("listitem", { name: "Mira 1" }).getByRole("button", { name: "View checklist" }).click();
      await page.screenshot({ path: `${process.env.SHOTS}/checklist-dialog.png` });
    }
    expect(problems).toEqual([]);
  });
