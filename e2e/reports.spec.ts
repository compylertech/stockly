// Reporting gate: figures reconcile with the ledger for a chosen period.
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });

async function open(page: Page, user: string, workspace = /Elysium/) {
  await page.goto("/");
  await page.getByRole("button", { name: workspace }).click();
  await page.locator("label", { hasText: user }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("aside nav a").first()).toBeVisible();
  await page.goto("/#/app/reports");
}

function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  return problems;
}

/** Sums the stored ledger directly, sharing no code with the app. */
function fromLedger(page: Page, from: string, to: string) {
  return page.evaluate(
    ([from, to]) => {
      const s = JSON.parse(localStorage.getItem("stockly-ws-v4-elysium")!);
      const t0 = Date.parse(from + "T00:00:00Z");
      const t1 = Date.parse(to + "T00:00:00Z") + 864e5;
      const cost = new Map<string, number>(s.items.map((i: { id: string; cost: number }) => [i.id, i.cost]));
      cost.set("i13", 19); // the amenity kit, from its components
      type M = { status: string; ts: number; type: string; from: string; item: string; qty: number };
      const moves = (s.mv as M[]).filter((m) => m.status === "posted" && m.ts >= t0 && m.ts < t1);
      const sum = (keep: (m: M) => boolean) => moves.filter(keep).reduce((n, m) => n + m.qty * cost.get(m.item)!, 0);
      return {
        used: sum((m) => ["issue", "sale", "recipe"].includes(m.type)),
        losses: sum((m) => m.type === "waste" || (m.type === "adjust" && !!m.from)),
      };
    },
    [from, to],
  );
}

const number = (text: string) => Number(text.replace(/[^\d.-]/g, ""));
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

test("tiles, department table and CSV agree with the ledger for a chosen period", async ({ page }) => {
  const problems = watchConsole(page);
  await open(page, "Ama Mensah");
  const from = daysAgo(24);
  const to = daysAgo(4);
  await page.getByLabel("Period").selectOption("custom");
  await page.getByLabel("From").fill(from);
  await page.getByLabel("To", { exact: true }).fill(to);
  await expect(page.getByText("compared with the 21 days before")).toBeVisible();
  const ledger = await fromLedger(page, from, to);
  expect(ledger.used).toBeGreaterThan(0);

  const tile = async (name: string) => number(await page.getByRole("group", { name }).locator(".font-display").innerText());
  expect(await tile("Stock used")).toBe(Math.round(ledger.used));
  expect(await tile("Losses")).toBe(Math.round(ledger.losses));

  const csv = async () => {
    await page.getByRole("button", { name: "Copy as CSV" }).click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    return text.split("\n").map((line) => [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1]));
  };
  const column = (rows: string[][], header: string) => rows.slice(1).reduce((n, r) => n + Number(r[rows[0].indexOf(header)]), 0);

  const summary = await csv();
  expect(column(summary, "Used (GHS)")).toBeCloseTo(ledger.used, 1);

  await page.getByRole("tab", { name: "Departments" }).click();
  const departments = await csv();
  expect(column(departments, "Used")).toBeCloseTo(ledger.used, 1);
  expect(column(departments, "Write-offs") + column(departments, "Count shortfall")).toBeCloseTo(ledger.losses, 1);
  expect(problems).toEqual([]);
});

test("every tab, drill-downs and chart tooltips", async ({ page }) => {
  const problems = watchConsole(page);
  await open(page, "Efua Sarpong");
  // "Open" on an attention item goes to the team or person it names.
  const attention = page.getByRole("region", { name: "Needs attention" });
  await attention.getByRole("button", { name: /^Open / }).first().click();
  await expect(page.getByText(/Team report|Individual report/)).toBeVisible();
  await page.getByRole("tab", { name: "Summary" }).click();
  // Five to a page, and nothing is cut off the end of the list.
  await expect(attention.getByRole("listitem")).toHaveCount(5);
  await expect(attention).toContainText("Page 1 of");
  await attention.getByRole("button", { name: "Next page" }).click();
  await expect(attention).toContainText("Page 2 of");
  await attention.getByLabel("Per page").selectOption("25");
  await expect(attention).toContainText("still open");
  await expect(attention).toContainText("at or below reorder level");
  await attention.getByLabel("Per page").selectOption("5");
  const chart = page.getByRole("region", { name: "Stock used per day" }).getByRole("img");
  await chart.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("region", { name: "Stock used per day" }).getByRole("status")).toContainText("Stock used");
  await page.getByLabel("Period").selectOption("90");
  await expect(page.getByRole("region", { name: "Losses per week" })).toBeVisible();

  await page.getByRole("tab", { name: "Departments" }).click();
  await page.getByRole("row", { name: /^Kitchen/ }).click();
  await expect(page.getByRole("heading", { name: "Kitchen" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Why stock was lost" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();

  await page.getByRole("tab", { name: "People" }).click();
  await page.getByRole("row", { name: /Esi Owusu/ }).press("Enter");
  await expect(page.getByRole("region", { name: "Observations" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();

  await page.getByRole("tab", { name: "Stock & value" }).click();
  await expect(page.getByRole("region", { name: "Money flow this period" })).toContainText("Returned to supplier");
  await page.getByRole("tab", { name: "Audit trail" }).click();
  await page.getByLabel("Search audit").fill("zzz-nothing");
  await expect(page.getByText("No activity in this range")).toBeVisible();
  expect(problems).toEqual([]);
});

test("without oversight rights only your own report and entries show", async ({ page }) => {
  await open(page, "Kofi Asante");
  await page.getByRole("tab", { name: "My report" }).click();
  await expect(page.getByRole("heading", { name: "Kofi Asante" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Audit trail" }).click();
  await expect(page.getByText("Your own entries")).toBeVisible();
  const names = await page.locator('[role="tabpanel"] li span.font-medium').allInnerTexts();
  expect(names.length).toBeGreaterThan(0);
  expect(new Set(names)).toEqual(new Set(["Kofi Asante"]));
  await page.getByRole("tab", { name: "Departments" }).click();
  await page.getByRole("row", { name: /^Kitchen/ }).click();
  await expect(page.getByRole("region", { name: "Who recorded the team's stock" })).not.toContainText("Esi Owusu");
});

test("a new workspace shows empty messages, not empty axes", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Create a workspace" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Organisation name").fill("Harbour Inn");
  await dialog.getByRole("button", { name: "Continue" }).click();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await dialog.getByLabel("Your name").fill("Ama Owusu");
  await dialog.getByRole("button", { name: "Create workspace" }).click();
  await page.goto("/#/app/reports");
  await expect(page.getByText("No stock used in this period.")).toBeVisible();
  await expect(page.getByText("Nothing out of line in this period.")).toBeVisible();
  for (const tab of ["Departments", "People", "Stock & value", "Audit trail"]) await page.getByRole("tab", { name: tab }).click();
  expect(problems).toEqual([]);
});

for (const width of [390, 768, 1440])
  test(`reports fit at ${width} px with no console errors`, async ({ page }) => {
    const problems = watchConsole(page);
    await open(page, "Efua Sarpong");
    await page.setViewportSize({ width, height: 900 });
    for (const tab of ["Summary", "Departments", "People", "Stock & value", "Audit trail"]) {
      await page.getByRole("tab", { name: tab }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), tab).toBeLessThanOrEqual(width);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-${tab.replace(/\W+/g, "-")}.png`, fullPage: true });
    }
    await page.getByRole("tab", { name: "Departments" }).click();
    await page.getByRole("row", { name: /^Kitchen/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-team.png`, fullPage: true });
    await page.getByRole("tab", { name: "People" }).click();
    await page.getByRole("row", { name: /Esi Owusu/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-person.png`, fullPage: true });
    expect(problems).toEqual([]);
  });
