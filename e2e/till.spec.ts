// The till, with the BFF stood in for. The server's own rules are tested in project-x and in services/bff-stock.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const OPEN_SHIFT = {
  id: "s1",
  till: "Bar till",
  cashier: "Kofi Cashier",
  openedAt: new Date().toISOString(),
  closedAt: null,
  openingFloat: 50,
  sales: 0,
  total: 0,
  cash: 0,
  card: 0,
  mobileMoney: 0,
  expectedCash: 50,
  countedCash: null,
  difference: null,
  note: null,
  lateSales: 0,
};

/** What the Sales list asks the server for: a page of rows for the given sales. */
const searchOf = (sales: Record<string, any>[]) => ({
  rows: sales.map((x) => ({
    id: x.id, number: x.number, at: x.soldAt, till: "Bar till", items: (x.lines ?? []).map((l: any) => `${l.count} × ${l.name}`).join(", "),
    methods: (x.payments ?? []).map((m: any) => m.method), total: x.total, status: x.status ?? "COMPLETED", refunded: x.refunded ?? 0,
  })),
  total: sales.length, page: 0, size: 10,
  kpis: { takings: 0, sales: sales.length, tills: 1, average: 0, averageBefore: 0, refunds: 0, refundCount: 0, voidCount: 0 },
});
const REFUND_BUTTON = (page: import("@playwright/test").Page) => page.getByRole("complementary", { name: "Receipt" }).getByRole("button", { name: "Refund" });

const menu = [
  { id: "d1", name: "Jollof rice", department: "Kitchen", price: 45 },
  { id: "d2", name: "Club beer", department: "Bar", price: 20.5 },
  { id: "d3", name: "Fried plantain", department: "Kitchen", price: null },
];

test("sells two dishes for cash, shows change, and cannot be double-sent", async ({ page }) => {
  const sold: Record<string, any>[] = [];
  const prices: Record<string, any>[] = [];
  let reply: (route: any) => void = () => {};
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: ["POS_SELL", "POS_MANAGE"] };
    if (path === "me") return json(200, me);
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, menu);
    if (path === "pos/sales" && route.request().method() === "GET") return json(200, []);
    if (path === "pos/price") return prices.push(body), (menu[2].price = body.price), json(200, { done: true });
    if (path === "pos/sales") {
      sold.push(body);
      if (sold.length === 1) return json(409, { code: "INSUFFICIENT_STOCK", message: "Not enough Rice there" });
      return json(200, {
        id: "o1",
        number: "R20261206-00001",
        total: 110.5,
        paid: 120,
        change: 9.5,
        soldAt: new Date().toISOString(),
        cashier: "Kofi Cashier",
        lines: [
          { name: "Jollof rice", count: 2, unitPrice: 45, total: 90 },
          { name: "Club beer", count: 1, unitPrice: 20.5, total: 20.5 },
        ],
        payments: [{ method: "CASH", amount: 120 }],
        alreadyRecorded: false,
      });
    }
    void reply;
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await expect(page.getByRole("button", { name: "Add Jollof rice" })).toBeVisible();
  // A dish without a price can't be sold; a manager can give it one.
  await expect(page.getByRole("button", { name: "Add Fried plantain" })).toHaveCount(0);

  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "More Jollof rice" }).click();
  await page.getByRole("button", { name: "Add Club beer" }).click();
  await expect(page.getByLabel("Total", { exact: true })).toHaveText(/110\.50/);
  const complete = page.getByRole("button", { name: /Complete sale/ });
  await page.getByLabel(/Cash received/).fill("100");
  await expect(complete).toBeDisabled();
  await page.getByLabel(/Cash received/).fill("120");
  await expect(page.getByText("Change", { exact: true }).locator("xpath=following-sibling::span")).toHaveText(/9\.50/);

  // The server refuses the first try: nothing is lost, and the cashier can try again.
  await complete.click();
  await expect(page.getByRole("alert")).toHaveText("Not enough Rice there");
  await expect(page.getByLabel("Jollof rice count")).toHaveText("2");
  await complete.click();
  await expect(page.getByRole("article", { name: /Receipt R20261206-00001/ })).toBeVisible();
  await expect(page.getByRole("article", { name: /Receipt / }).getByText("2 Jollof rice")).toBeVisible();
  expect(sold).toHaveLength(2);
  // Same attempt, same id: sending again after a lost answer is safe. Prices are never sent.
  expect(sold[1].requestId).toBe(sold[0].requestId);
  expect(sold[1]).toMatchObject({
    lines: [
      { recipeId: "d1", count: 2 },
      { recipeId: "d2", count: 1 },
    ],
    payments: [{ method: "CASH", amount: 120 }],
  });
  expect(JSON.stringify(sold[1])).not.toMatch(/price/i);

  await page.getByRole("button", { name: "New sale" }).click();
  await page.getByLabel("Price for Fried plantain").fill("12.5");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Add Fried plantain" })).toBeVisible();
  expect(prices).toEqual([{ id: "d3", price: 12.5 }]);
});

test("someone whose role may not sell is told so", async ({ page }) => {
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    if (path === "me")
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ userId: "u", email: "e", name: "Esi", permissions: [] }) });
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
  await page.goto("/#/pos");
  await expect(page.getByText(/your role isn't allowed to sell/)).toBeVisible();
});

test("keeps selling when the server can't be reached, survives a reload, and sends the sales when it can", async ({ page }) => {
  const menu = [{ id: "d1", name: "Jollof rice", department: "Kitchen", price: 45 }];
  const sent: Record<string, any>[] = [];
  let down = false;
  let refuse = false;
  await page.route("**/api/bff/**", (route) => {
    if (down) return route.abort("connectionrefused");
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: ["POS_SELL"] };
    if (path === "me") return json(200, me);
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, menu);
    if (path === "pos/sales" && route.request().method() === "GET") return json(200, []);
    if (path === "pos/sales") {
      const body = route.request().postDataJSON();
      sent.push(body);
      if (refuse) return json(409, { code: "INSUFFICIENT_STOCK", message: "Not enough Rice there" });
      return json(200, {
        id: "o" + sent.length,
        number: "R20261206-0000" + sent.length,
        total: 90,
        paid: 100,
        change: 10,
        soldAt: body.soldAt,
        cashier: "Kofi Cashier",
        lines: [],
        payments: [],
        alreadyRecorded: false,
      });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await expect(page.getByRole("button", { name: "Add Jollof rice" })).toBeVisible();

  // The server goes away. The sale is made anyway, under the till's own number.
  down = true;
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "More Jollof rice" }).click();
  await page.getByLabel(/Cash received/).fill("100");
  await page.getByRole("button", { name: /Complete sale/ }).click();
  const receipt = page.getByRole("article", { name: /Receipt / });
  await expect(receipt).toBeVisible();
  await expect(page.getByRole("dialog").getByText(/Saved on this till/)).toBeVisible();
  await expect(receipt.getByText("2 Jollof rice")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /1 sale to send/ })).toBeVisible();
  expect(sent).toHaveLength(0);

  // A reload with the server still away: the till knows who is signed in and what the menu was.
  await page.reload();
  await expect(page.getByText(/Offline\. This is the menu and prices as they were/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Jollof rice" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /1 sale to send/ })).toBeVisible();
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Sales", exact: true }).click();
  await expect(page.getByRole("list", { name: "Sales waiting" })).toContainText("2 × Jollof rice");

  // The server is back: the sale goes, once, with its time and the price the customer was shown.
  down = false;
  await expect(page.getByRole("status").filter({ hasText: "Online · all sales sent" })).toBeVisible({ timeout: 15_000 });
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ offline: true, lines: [{ recipeId: "d1", count: 2, price: 45 }], payments: [{ method: "CASH", amount: 100 }] });
  expect(sent[0].localReceipt).toMatch(/^[A-Z0-9]{4}-0001$/);
  expect(Date.now() - Date.parse(sent[0].soldAt)).toBeLessThan(120_000);
  await expect(page.getByRole("list", { name: "Sales waiting" })).toHaveCount(0);

  // A sale the server won't take (no stock by the time it arrives) is kept and shown for a person to look at.
  down = true;
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Till", exact: true }).click();
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: /Complete sale/ }).click();
  await page.getByRole("button", { name: "New sale" }).click();
  refuse = true;
  down = false;
  await expect(page.getByRole("button", { name: /1 sale not sent · Retry/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Sales", exact: true }).click();
  await expect(page.getByRole("list", { name: "Sales waiting" })).toContainText("Not enough Rice there");
});

test("opens a shift, sells, and closes it by counting against what should be there, with a reason when it is off", async ({ page }) => {
  let shift: any = null;
  const calls: Record<string, any>[] = [];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: ["POS_SELL"] };
    if (path === "me") return json(200, me);
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/tills") return json(200, [{ id: "t1", name: "Bar till", active: true }]);
    if (path === "pos/shift") return json(200, { shift });
    if (path === "pos/shift/open") {
      calls.push({ path, ...body });
      shift = { ...OPEN_SHIFT, openingFloat: body.openingFloat, expectedCash: 80, differenceLimit: 20 };
      return json(200, { shift });
    }
    if (path === "pos/shift/close") {
      calls.push({ path, ...body });
      const difference = body.countedCash - 80;
      if (difference !== 0 && !body.note) return json(409, { code: "NOTE_REQUIRED", message: "The count is short by 5.00. Say why." });
      const closed = {
        ...shift,
        closedAt: new Date().toISOString(),
        sales: 2,
        total: 30,
        cash: 30,
        expectedCash: 80,
        countedCash: body.countedCash,
        difference,
        note: body.note,
      };
      shift = null;
      return json(200, { shift: closed });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  // Nothing can be sold until a shift is open.
  await expect(page.getByRole("dialog", { name: "Open a shift" })).toBeVisible();
  await page.getByLabel("Number of GH₵50").fill("1");
  await page.getByRole("button", { name: /^Open shift/ }).click();
  await expect(page.getByText(/Bar till/).first()).toBeVisible();
  expect(calls[0]).toEqual({ path: "pos/shift/open", tillId: "t1", openingFloat: 50, counts: { "50": 1 }, note: null });

  await page.getByRole("button", { name: "Close shift" }).click();
  const closing = page.getByRole("dialog", { name: /Close shift/ });
  // What the sales say should be there is beside the count, and moves as it is counted.
  await expect(closing.getByRole("region", { name: "Shift summary" })).toContainText("Expected in drawer");
  await closing.getByLabel("Number of GH₵50", { exact: true }).fill("1");
  await closing.getByLabel("Number of GH₵20", { exact: true }).fill("1");
  await closing.getByLabel("Number of GH₵5", { exact: true }).fill("1");
  await expect(closing.getByRole("region", { name: "Shift summary" })).toContainText("Short");
  await expect(closing.getByRole("button", { name: "Close shift" })).toBeDisabled();
  await closing.getByLabel("Note on the difference").fill("Gave a refund from the drawer");
  await closing.getByRole("button", { name: "Close shift" }).click();
  const summary = page.getByRole("article", { name: /Shift on Bar till/ });
  await expect(summary).toContainText("Expected in drawer");
  await expect(summary).toContainText("Short GH");
  await expect(summary).toContainText("Gave a refund from the drawer");
  expect(calls.at(-1)).toMatchObject({ path: "pos/shift/close", id: "s1", countedCash: 75, note: "Gave a refund from the drawer", counts: { "50": 1, "20": 1, "5": 1 }, leaveFloat: true });
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("dialog", { name: "Open a shift" })).toBeVisible();
});

test("opening a shift: counts the float by note and coin, shows who has each till, and asks why when it differs from the last close", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  let shift: any = null;
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: ["POS_SELL"], roleLabels: ["Bar staff"] });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/tills")
      return json(200, [
        { id: "t1", name: "Pool Bar", active: true, openBy: null, openSince: null, lastClose: { at: "2026-12-06T18:05:00Z", leftInDrawer: 200 } },
        { id: "t2", name: "Main Bar", active: true, openBy: "Mawuli Tetteh", openSince: "2026-12-07T16:00:00Z", lastClose: null },
      ]);
    if (path === "pos/shift") return json(200, { shift });
    if (path === "pos/shift/open") {
      calls.push(body);
      shift = { ...OPEN_SHIFT, openingFloat: body.openingFloat, expectedCash: body.openingFloat };
      return json(200, { shift });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  const dialog = page.getByRole("dialog", { name: "Open a shift" });
  await expect(dialog).toBeVisible();
  // The busy till says who has it and cannot be picked; the free one is chosen already.
  await expect(dialog.getByRole("radio", { name: /Main Bar/ })).toBeDisabled();
  await expect(dialog.getByText("Mawuli Tetteh")).toBeVisible();
  await expect(dialog.getByRole("radio", { name: /Pool Bar/ })).toBeChecked();
  await expect(dialog.getByText(/was closed .* with GH₵200\.00 left in the drawer/)).toBeVisible();
  await expect(dialog.getByText("Bar staff · signed in")).toBeVisible();

  await dialog.getByLabel("Number of GH₵100").fill("1");
  await dialog.getByLabel("Number of GH₵50").fill("2");
  await expect(dialog.getByText("Matches last close")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Open shift · GH₵200.00" })).toBeEnabled();

  // A different float needs a reason before the shift can open.
  await dialog.getByLabel("Number of GH₵50").fill("1");
  await expect(dialog.getByText("GH₵50.00 different")).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^Open shift/ })).toBeDisabled();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // Closing with something typed asks first.
  await page.keyboard.press("Escape");
  await expect(dialog.getByText("Discard what you entered?")).toBeVisible();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await dialog.getByLabel("Why is it different?").fill("Took GH₵50 for change at the bar");
  await dialog.getByRole("button", { name: /^Open shift/ }).click();
  await expect(dialog).toBeHidden();
  expect(calls).toEqual([{ tillId: "t1", openingFloat: 150, counts: { "100": 1, "50": 1 }, note: "Took GH₵50 for change at the bar" }]);
});

test("closing far off the count goes to a supervisor, and the float can be taken out of the drawer", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  const shift = { ...OPEN_SHIFT, openingFloat: 100, expectedCash: 100, standingFloat: 100, differenceLimit: 20, cashSalesCount: 4, cashSales: 0, mobileMoney: 60, mobileMoneyCount: 2, cardCount: 1, card: 25 };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: ["POS_SELL"] });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/shift") return json(200, { shift });
    if (path === "pos/shift/close") {
      calls.push(body);
      return json(200, { shift: { ...shift, closedAt: new Date().toISOString(), countedCash: body.countedCash, difference: body.countedCash - 100, note: body.note, approval: "PENDING", leftInDrawer: 0 } });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await page.getByRole("button", { name: "Close shift" }).click();
  const closing = page.getByRole("dialog", { name: /Close shift/ });
  await expect(closing.getByText("Short or over by more than GH₵20.00 goes to a supervisor for approval.")).toBeVisible();
  await expect(closing.getByRole("region", { name: "Not in the drawer" })).toContainText("Mobile money (2)");
  await expect(closing.getByRole("region", { name: "Not in the drawer" })).toContainText("Card (1)");
  await closing.getByLabel("Number of GH₵50", { exact: true }).fill("1");
  await expect(closing.getByText("Leave GH₵50.00 in the drawer as tomorrow's float")).toBeVisible();
  await expect(closing.getByRole("region", { name: "Shift summary" })).toContainText("Short GH₵50.00");
  await closing.getByLabel("Leave GH₵50.00 in the drawer").uncheck();
  await closing.getByLabel("Note on the difference").fill("Took cash to the bank");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await closing.getByRole("button", { name: "Close shift" }).click();

  expect(calls).toEqual([{ id: "s1", countedCash: 50, note: "Took cash to the bank", counts: { "50": 1 }, leaveFloat: false }]);
  const report = page.getByRole("dialog", { name: "Shift closed" });
  await expect(report.getByText("The difference has gone to a supervisor for approval.")).toBeVisible();
  await expect(report.getByRole("button", { name: "Print report" })).toBeVisible();
  await expect(report.getByRole("article")).toContainText("Short GH₵50.00");
});

test("cancelling the open-shift dialog leaves a way back to it", async ({ page }) => {
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: ["POS_SELL"] });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/tills") return json(200, [{ id: "t1", name: "Bar till", active: true }]);
    if (path === "pos/shift") return json(200, { shift: null });
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await page.getByRole("dialog", { name: "Open a shift" }).getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Nothing can be sold until a till has an open shift.")).toBeVisible();
  await page.getByRole("button", { name: "Open a shift" }).click();
  await expect(page.getByRole("dialog", { name: "Open a shift" })).toBeVisible();
});

test("asks to void a sale, and an approver decides other people's requests but not their own", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const sale = {
    id: "o1",
    number: "R20261206-00001",
    total: 90,
    paid: 100,
    change: 10,
    soldAt: new Date().toISOString(),
    cashier: "Kofi Cashier",
    lines: [{ name: "Jollof rice", count: 2, unitPrice: 45, total: 90 }],
    payments: [{ method: "CASH", amount: 100 }],
    alreadyRecorded: false,
    status: "COMPLETED",
  };
  let waiting = [
    {
      id: "a1",
      orderId: "o9",
      number: "R20261206-00009",
      kind: "REFUND",
      reason: "Cold food",
      amount: 45,
      method: "CARD",
      status: "PENDING",
      requestedBy: "Esi Owusu",
      mine: false,
      decisionNote: null,
    },
    {
      id: "a2",
      orderId: "o8",
      number: "R20261206-00008",
      kind: "VOID",
      reason: "Wrong dish",
      amount: 20,
      method: null,
      status: "PENDING",
      requestedBy: "Kofi Manager",
      mine: true,
      decisionNote: null,
    },
  ];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    const me = {
      userId: "u1",
      email: "k@example.invalid",
      name: "Kofi Manager",
      permissions: ["POS_SELL", "POS_MANAGE", "APPROVAL_REQUEST_DECIDE", "APPROVAL_REQUEST_READ"],
    };
    if (path === "me") return json(200, me);
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/sales/search") return json(200, searchOf([sale]));
    if (path === "pos/sale") return json(200, sale);
    if (path === "pos/sales") return json(200, [sale]);
    if (path === "pos/undo/waiting") return json(200, waiting);
    if (path === "pos/undo/mine")
      return json(
        200,
        waiting.filter((w) => w.mine),
      );
    if (path === "pos/undo") return sent.push({ path, ...body }), json(200, { asked: true });
    if (path === "pos/decide") {
      sent.push({ path, ...body });
      waiting = waiting.filter((w) => w.id !== body.id);
      return json(200, { decided: true });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Sales", exact: true }).click();

  // Someone else's request can be decided; one's own cannot.
  const list = page.getByRole("list", { name: "Waiting for a decision" });
  await expect(list).toContainText("Refund R20261206-00009");
  await expect(list).toContainText("Your own request: someone else has to decide it.");
  await expect(list.getByRole("button", { name: "Reject" })).toBeDisabled();
  await list.getByLabel("Note for R20261206-00009").fill("Not our fault");
  await list.getByRole("button", { name: "Reject" }).click();
  await expect(list).not.toContainText("R20261206-00009");
  expect(sent.at(-1)).toEqual({ path: "pos/decide", id: "a1", approve: false, note: "Not our fault" });

  // Asking to take a sale back: a refund says how the money goes, and a reason is needed.
  await page.getByRole("button", { name: /R20261206-00001/ }).click();
  await REFUND_BUTTON(page).click();
  const ask = page.getByRole("button", { name: "Ask for approval" });
  await expect(ask).toBeDisabled();
  await page.getByRole("radio", { name: /Refund/ }).check();
  await page.getByLabel("Pay back by").selectOption("CARD");
  await page.getByLabel("Why?").fill("Cold food");
  await ask.click();
  await expect(page.getByText("Asked for approval to take back R20261206-00001.")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ path: "pos/undo", orderId: "o1", kind: "REFUND", method: "CARD", reason: "Cold food" });
  expect(sent.at(-1)!.requestId).toMatch(/^[0-9a-f-]{36}$/);
});

test("a manager chooses the tax group and reads the tax collected, and a receipt shows each tax", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  let group: string | null = null;
  const taxed = {
    id: "o1",
    number: "R20261206-00001",
    total: 121.9,
    paid: 130,
    change: 8.1,
    soldAt: new Date().toISOString(),
    cashier: "Kofi Manager",
    lines: [{ name: "Jollof rice", count: 1, unitPrice: 121.9, total: 121.9 }],
    payments: [{ method: "CASH", amount: 130 }],
    alreadyRecorded: false,
    status: "COMPLETED",
    net: 100,
    tax: 21.9,
    taxes: [
      { name: "NHIL", rate: 2.5, amount: 2.5 },
      { name: "VAT", rate: 15, amount: 15.9 },
    ],
  };
  await page.route("**/api/bff/**", (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Manager", permissions: ["POS_SELL", "POS_MANAGE"] };
    if (path === "me") return json(200, me);
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, [{ id: "d1", name: "Jollof rice", department: "Kitchen", price: 121.9 }]);
    if (path === "pos/sales" && route.request().method() === "POST") return json(200, taxed);
    if (path === "pos/sales") return json(200, []);
    if (path === "pos/tax" && !body) {
      return json(200, {
        group,
        groups: [
          {
            code: "GH",
            name: "Ghana VAT and levies",
            taxes: [
              { name: "NHIL", rate: 2.5, compound: false },
              { name: "VAT", rate: 15, compound: true },
            ],
          },
        ],
      });
    }
    if (path === "pos/tax") return sent.push(body), (group = body.group), json(200, { done: true });
    if (path === "pos/tax/report") {
      sent.push({ report: url.search });
      return json(200, {
        from: "2026-12-01",
        to: "2026-12-31",
        sales: 3,
        gross: 365.7,
        net: 300,
        taxes: [
          { name: "NHIL", rate: 2.5, collected: 7.5, refunded: 2.5, due: 5 },
          { name: "VAT", rate: 15, collected: 47.7, refunded: 15.9, due: 31.8 },
        ],
      });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByLabel(/Cash received/).fill("130");
  await page.getByRole("button", { name: /Complete sale/ }).click();
  const receipt = page.getByRole("article", { name: /Receipt / });
  await expect(receipt).toContainText("Price before tax");
  await expect(receipt).toContainText("NHIL (2.5%)");
  await expect(receipt).toContainText("VAT (15%)");
  await expect(receipt).toContainText("Total, tax included");

  await page.getByRole("button", { name: "New sale" }).click();
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Tax", exact: true }).click();
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await page.getByLabel("Tax group").selectOption("GH");
  await expect(page.getByText(/NHIL 2.5%, VAT 15% \(on top of the taxes before it\)/)).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved. New sales use it from now on.")).toBeVisible();
  expect(sent.at(-1)).toEqual({ group: "GH" });

  await page.getByLabel("From").fill("2026-12-01");
  await page.getByLabel("To").fill("2026-12-31");
  await page.getByRole("button", { name: "Show" }).click();
  const row = page.getByRole("row", { name: /VAT/ });
  await expect(row).toContainText("47.70");
  await expect(row).toContainText("31.80");
  expect(sent.at(-1)).toEqual({ report: "?from=2026-12-01&to=2026-12-31" });
});

test("refunds part of a sale: chooses how many of each, sees what it comes to, and cannot void it afterwards", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const line = (id: string, name: string, count: number, unit: number, refunded = 0) => ({ id, name, count, unitPrice: unit, total: count * unit, refunded });
  const fresh = {
    id: "o1",
    number: "R20261206-00001",
    total: 135,
    paid: 135,
    change: 0,
    soldAt: new Date().toISOString(),
    cashier: "Kofi Cashier",
    lines: [line("i1", "Jollof rice", 2, 45), line("i2", "Club beer", 3, 15)],
    payments: [{ method: "CASH", amount: 135 }],
    alreadyRecorded: false,
    status: "COMPLETED",
  };
  let sale: Record<string, any> = fresh;
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: ["POS_SELL", "POS_REFUND", "POS_VOID"] };
    if (path === "me") return json(200, me);
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/sales/search") return json(200, searchOf([sale]));
    if (path === "pos/sale") return json(200, sale);
    if (path === "pos/sales") return json(200, [sale]);
    if (path === "pos/undo/mine") return json(200, []);
    if (path === "pos/undo") return sent.push(body), json(200, { asked: true });
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Sales", exact: true }).click();
  await page.getByRole("button", { name: /R20261206-00001/ }).click();
  await REFUND_BUTTON(page).click();
  await page.getByRole("radio", { name: /Refund/ }).check();

  // Everything by default; the total follows the counts.
  await expect(page.getByLabel("Refund total")).toHaveText(/135\.00/);
  await page.getByRole("button", { name: "Fewer Jollof rice to refund" }).click();
  await page.getByRole("button", { name: "Fewer Club beer to refund" }).click();
  await page.getByRole("button", { name: "Fewer Club beer to refund" }).click();
  await expect(page.getByLabel("Refund total")).toHaveText(/60\.00/);
  await expect(page.getByRole("button", { name: "More Jollof rice to refund" })).toBeEnabled();
  await page.getByLabel("Why?").fill("Cold food");
  await page.getByRole("button", { name: "Ask for approval" }).click();
  await expect(page.getByText("Asked for approval to take back R20261206-00001.")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({
    kind: "REFUND",
    orderId: "o1",
    lines: [
      { itemId: "i1", count: 1 },
      { itemId: "i2", count: 1 },
    ],
  });

  // After part of it went back: what was refunded shows, a void is off the table, and only what is left can be refunded.
  sale = { ...fresh, refunded: 60, lines: [line("i1", "Jollof rice", 2, 45, 1), line("i2", "Club beer", 3, 15, 1)] };
  await page.reload();
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Sales", exact: true }).click();
  await expect(page.getByText("Refunded 60.00")).toBeVisible();
  await page.getByRole("button", { name: /R20261206-00001/ }).click();
  await expect(page.getByText("1 refunded").first()).toBeVisible();
  await REFUND_BUTTON(page).click();
  await expect(page.getByRole("radio", { name: /Void/ })).toBeDisabled();
  await page.getByRole("radio", { name: /Refund/ }).check();
  await expect(page.getByLabel("Refund total")).toHaveText(/75\.00/);
  await expect(page.getByRole("button", { name: "More Club beer to refund" })).toBeDisabled();
});

test("a manager puts a stock item on sale at the till, changes its price and takes it off; the till labels it retail", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  let items = [
    { itemId: "i1", sku: "BAR-WAT", name: "Bottled water", unit: "bottle", department: "Bar", onHand: 48, selling: false, price: null as number | null },
    { itemId: "i2", sku: "BAR-BEER", name: "Club beer", unit: "bottle", department: "Bar", onHand: 120, selling: true, price: 20 as number | null },
    { itemId: "i3", sku: "KIT-RICE", name: "Rice", unit: "kg", department: "Kitchen", onHand: 9, selling: false, price: null as number | null },
  ];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Manager", permissions: ["POS_SELL", "POS_MANAGE"] };
    if (path === "me") return json(200, me);
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, [
        { id: "d9", name: "Club beer", department: "Bar", price: 20, retail: true },
        // Once on sale and since taken off: the till doesn't show it.
        { id: "d8", name: "Old lager", department: "Bar", price: 18, retail: true, waiting: true },
      ]);
    if (path === "pos/retail" && !body) return json(200, items);
    if (path === "pos/retail") {
      sent.push(body);
      items = items.map((i) => (i.itemId === body.itemId ? { ...i, selling: body.selling, price: body.selling ? body.price : i.price } : i));
      return json(200, { done: true });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await expect(page.getByText("RETAIL · BAR").first()).toBeVisible();
  await expect(page.getByText("Old lager")).toHaveCount(0);
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Retail items", exact: true }).click();

  // Those on sale come first. An item needs a price before it can be put on sale.
  const list = page.getByRole("list").filter({ has: page.getByRole("listitem", { name: "Bottled water" }) });
  await expect(list.getByRole("listitem").first()).toHaveAccessibleName("Club beer");
  const water = page.getByRole("listitem", { name: "Bottled water" });
  await expect(water.getByRole("button", { name: "Put on sale" })).toBeDisabled();
  await water.getByLabel("Price for Bottled water").fill("12.5");
  await water.getByRole("button", { name: "Put on sale" }).click();
  await expect(page.getByText("Bottled water is on sale at the till.")).toBeVisible();
  expect(sent.at(-1)).toEqual({ itemId: "i1", selling: true, price: 12.5 });
  await expect(list.getByRole("listitem").first()).toHaveAccessibleName("Bottled water");

  // Changing a price shows Save price; taking off sale keeps the price in case it is put back.
  const beer = page.getByRole("listitem", { name: "Club beer" });
  await beer.getByLabel("Price for Club beer").fill("22");
  await beer.getByRole("button", { name: "Save price" }).click();
  expect(sent.at(-1)).toEqual({ itemId: "i2", selling: true, price: 22 });
  await beer.getByRole("button", { name: "Take off sale" }).click();
  await expect(page.getByText("Club beer is off sale.")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ itemId: "i2", selling: false });

  await page.getByLabel("Search items").fill("rice");
  await expect(page.getByRole("listitem", { name: "Rice" })).toBeVisible();
  await expect(page.getByRole("listitem", { name: "Bottled water" })).toHaveCount(0);
});

test("a manager adds, changes and retires tax rates, and builds a group from them", async ({ page }) => {
  const sent: { path: string; body: Record<string, any> }[] = [];
  let rates: Record<string, any>[] = [
    {
      id: "r1",
      code: "VAT",
      name: "VAT",
      taxType: "VAT",
      country: "GH",
      rate: 15,
      compound: true,
      priority: 4,
      effectiveFrom: "2026-01-01",
      effectiveTo: null,
      status: "ACTIVE",
    },
  ];
  let groups: Record<string, any>[] = [{ id: "g1", code: "GH", name: "Ghana", active: true, rates: [{ id: "r1", name: "VAT" }] }];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    const me = { userId: "u1", email: "k@example.invalid", name: "Kofi Manager", permissions: ["POS_SELL", "POS_MANAGE", "TAX_CONFIG_READ", "TAX_GROUP_READ"] };
    if (path === "me") return json(200, me);
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/tax" && !body) return json(200, { group: null, groups: [] });
    if (path === "pos/tax/rates") return json(200, rates);
    if (path === "pos/tax/groups") return json(200, groups);
    if (path === "pos/tax/rate") {
      sent.push({ path, body });
      if (body.id) rates = rates.map((r) => (r.id === body.id ? { ...r, ...body, status: body.status } : r));
      else rates = [...rates, { ...body, id: "r2", code: "NHIL-AB12", taxType: "SALES_TAX", country: "GH", status: body.status }];
      return json(200, { done: true });
    }
    if (path === "pos/tax/group") {
      sent.push({ path, body });
      if (body.id)
        groups = groups.map((g) =>
          g.id === body.id ? { ...g, rates: rates.filter((r) => body.rateIds.includes(r.id)).map((r) => ({ id: r.id, name: r.name })) } : g,
        );
      else groups = [...groups, { id: "g2", code: "X", name: body.name, active: true, rates: [] }];
      return json(200, { done: true });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Tax", exact: true }).click();

  await page.getByRole("button", { name: "Add a rate" }).click();
  const form = page.getByRole("form", { name: "New rate" });
  await expect(form.getByRole("button", { name: "Add rate" })).toBeDisabled();
  // Two rates cannot share a name, or a group could not tell them apart.
  await form.getByLabel("Name").fill("vat");
  await form.getByLabel("Rate (%)").fill("2.5");
  await expect(form.getByText("There is already a rate with that name.")).toBeVisible();
  await expect(form.getByRole("button", { name: "Add rate" })).toBeDisabled();
  await form.getByLabel("Name").fill("NHIL");
  await expect(form.getByText("There is already a rate with that name.")).toHaveCount(0);
  await form.getByLabel("Order it is worked out in").fill("1");
  await form.getByLabel("In force from").fill("2026-01-01");
  await form.getByRole("button", { name: "Add rate" }).click();
  await expect(page.getByText("NHIL added.")).toBeVisible();
  expect(sent.at(-1)).toEqual({
    path: "pos/tax/rate",
    body: { name: "NHIL", rate: 2.5, compound: false, priority: 1, effectiveFrom: "2026-01-01", effectiveTo: null, status: "ACTIVE" },
  });
  await expect(page.getByRole("listitem", { name: "NHIL" })).toContainText("Order 1");

  // Changing a rate sends its id; unticking "In use" retires it.
  await page.getByRole("button", { name: "Edit VAT" }).click();
  const edit = page.getByRole("form", { name: "Edit VAT" });
  await edit.getByLabel("Rate (%)").fill("17.5");
  await edit.getByLabel(/In use/).uncheck();
  await edit.getByRole("button", { name: "Save rate" }).click();
  await expect(page.getByText("VAT saved.")).toBeVisible();
  expect(sent.at(-1)!.body).toMatchObject({ id: "r1", rate: 17.5, status: "INACTIVE", compound: true });
  await expect(page.getByRole("listitem", { name: "VAT" })).toContainText("inactive");

  // A group is made of rates; changing its rates saves only when they changed.
  const ghana = page.getByRole("group", { name: "Group Ghana" });
  await expect(ghana.getByRole("button", { name: /Save Ghana/ })).toHaveCount(0);
  await ghana.getByLabel("NHIL").check();
  await ghana.getByRole("button", { name: "Save Ghana" }).click();
  await expect(page.getByText("Ghana saved.")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ path: "pos/tax/group", body: { id: "g1", rateIds: expect.arrayContaining(["r1", "r2"]) } });
  const fresh = page.getByRole("form", { name: "New group" });
  await expect(fresh.getByRole("button", { name: "Add group" })).toBeDisabled();
  await fresh.getByLabel("New group").fill("Hotel taxes");
  await fresh.getByLabel("NHIL").check();
  await fresh.getByRole("button", { name: "Add group" }).click();
  await expect(page.getByText("Hotel taxes added.")).toBeVisible();
  expect(sent.at(-1)).toEqual({ path: "pos/tax/group", body: { name: "Hotel taxes", rateIds: ["r2"] } });
});

test("someone without the tax rights does not see the rates screen", async ({ page }) => {
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi", permissions: ["POS_SELL", "POS_MANAGE"] });
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/tax") return json(200, { group: null, groups: [] });
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Tax", exact: true }).click();
  await expect(page.getByRole("region", { name: "Tax on sales" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Tax rates and groups" })).toHaveCount(0);
});

test("a whole sale can be refunded with its ingredients put back in stock, and the request says so", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  const sale = {
    id: "o1",
    number: "R20261206-00001",
    total: 90,
    paid: 90,
    change: 0,
    soldAt: new Date().toISOString(),
    cashier: "Kofi Cashier",
    lines: [{ id: "i1", name: "Jollof rice", count: 2, unitPrice: 45, total: 90, refunded: 0 }],
    payments: [{ method: "CASH", amount: 90 }],
    alreadyRecorded: false,
    status: "COMPLETED",
  };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi", permissions: ["POS_SELL", "POS_REFUND", "POS_VOID"] });
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/sales/search") return json(200, searchOf([sale]));
    if (path === "pos/sale") return json(200, sale);
    if (path === "pos/sales") return json(200, [sale]);
    if (path === "pos/undo/mine") return json(200, []);
    if (path === "pos/undo") return sent.push(body), json(200, { asked: true });
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Sales", exact: true }).click();
  await page.getByRole("button", { name: /R20261206-00001/ }).click();
  await REFUND_BUTTON(page).click();
  await page.getByRole("radio", { name: /Refund/ }).check();
  const putBack = page.getByLabel(/Put the ingredients back in stock/);
  await expect(putBack).toBeEnabled();
  await putBack.check();
  await page.getByLabel("Why?").fill("Never made");
  await page.getByRole("button", { name: "Ask for approval" }).click();
  await expect(page.getByText("Asked for approval to take back R20261206-00001.")).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ kind: "REFUND", restock: true, reason: "Never made" });

  // Taking one of the two off the refund makes it part of a line: the option goes off by itself.
  await page.getByRole("button", { name: /R20261206-00001/ }).click();
  await REFUND_BUTTON(page).click();
  await page.getByRole("radio", { name: /Refund/ }).check();
  await page.getByLabel(/Put the ingredients back in stock/).check();
  await page.getByRole("button", { name: "Fewer Jollof rice to refund" }).click();
  await expect(page.getByLabel(/Put the ingredients back in stock/)).toBeDisabled();
  await expect(page.getByLabel(/Put the ingredients back in stock/)).not.toBeChecked();
});

test("the till stops at what is left, offline too, and a sale that arrives after the stock has gone is shown as short", async ({ page }) => {
  const menu = [{ id: "d1", name: "Jollof rice", department: "Kitchen", price: 45, available: 3 }];
  let down = false;
  const short = "Jollof rice: Rice short by 50";
  await page.route("**/api/bff/**", (route) => {
    if (down) return route.abort("connectionrefused");
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: ["POS_SELL"] });
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, menu);
    if (path === "pos/sales/search")
      return json(200, searchOf([{ id: "o1", number: "R1", total: 90, soldAt: new Date().toISOString(), lines: [], payments: [] }]));
    if (path === "pos/sale") return json(200, { id: "o1", number: "R1", total: 90, paid: 90, change: 0, soldAt: new Date().toISOString(), cashier: "Kofi", lines: [], payments: [], alreadyRecorded: false, status: "COMPLETED", stockShort: short });
    if (path === "pos/sales" && route.request().method() === "GET")
      return json(200, [
        {
          id: "o1",
          number: "R1",
          total: 90,
          paid: 90,
          change: 0,
          soldAt: new Date().toISOString(),
          cashier: "Kofi",
          lines: [],
          payments: [],
          alreadyRecorded: false,
          status: "COMPLETED",
          stockShort: short,
        },
      ]);
    if (path === "pos/sales")
      return json(200, {
        id: "o1",
        number: "R20261206-00001",
        total: 90,
        paid: 90,
        change: 0,
        soldAt: new Date().toISOString(),
        cashier: "Kofi",
        lines: [],
        payments: [],
        alreadyRecorded: false,
        stockShort: short,
      });
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await expect(page.getByText("3 left")).toBeVisible();
  const add = page.getByRole("button", { name: "Add Jollof rice" });
  await add.click();
  await page.getByRole("button", { name: "More Jollof rice" }).click();
  await add.click();
  // Three are in the sale and three were left: no more can be added.
  await expect(add).toBeDisabled();

  // Offline, two are sold: the till remembers that only one is left.
  await page.getByRole("button", { name: "Fewer Jollof rice" }).click();
  down = true;
  await page.getByLabel(/Cash received/).fill("90");
  await page.getByRole("button", { name: /Complete sale/ }).click();
  await page.getByRole("button", { name: "New sale" }).click();
  await page.reload();
  await expect(page.getByText("1 left")).toBeVisible();

  // The server takes it and says the stock was short: it shows on the sale.
  down = false;
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Sales", exact: true }).click();
  await page.getByRole("button", { name: "R1", exact: true }).click();
  await expect(page.getByText("Stock short")).toBeVisible();
});

// --- POS-005: the quick-sale till ---------------------------------------------------------------------------------

const QUICK_MENU = [
  { id: "d1", name: "Jollof rice", department: "Kitchen", price: 85, available: 12, code: "JOL" },
  { id: "d2", name: "Tomato stew", department: "Kitchen", price: 70, available: 4, code: "STW" },
  { id: "d3", name: "Waakye", department: "Kitchen", price: 60, available: 0, code: "WAK" },
  { id: "d4", name: "Kelewele", department: "Kitchen", price: null, waiting: true, code: "KEL" },
  { id: "r1", name: "Club Beer 330 ml", department: "Bar", price: 25, retail: true, available: 38, code: "5000112" },
  { id: "r2", name: "Tonic water", department: "Bar", price: 15, retail: true, available: 9, code: "TON" },
];

const HELD_TAB = "11111111-1111-4111-8111-111111111111";

async function quickTill(
  page: import("@playwright/test").Page,
  options: { permissions?: string[]; sold?: Record<string, any>[]; discountLimit?: number; tabCalls?: Record<string, any>[]; paystack?: { started: Record<string, any>[]; answers: string[]; unclaimed?: Record<string, any>[]; settled?: Record<string, any>[] } } = {},
) {
  const sold = options.sold ?? [];
  const tabCalls = options.tabCalls ?? [];
  const held: Record<string, any>[] = [];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    if (path === "me")
      return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: options.permissions ?? ["POS_SELL"] });
    if (path === "pos/shift") return json(200, { shift: { ...OPEN_SHIFT, discountLimit: options.discountLimit ?? 10 } });
    if (path === "pos/menu") return json(200, QUICK_MENU);
    if (path === "pos/tax")
      return json(200, { group: "GH", groups: [{ code: "GH", name: "Hotel", taxes: [{ name: "VAT", rate: 15, compound: false }] }] });
    if (path === "pos/tabs") return json(200, held);
    if (path === "pos/floor")
      return json(200, { areas: [{ id: "a1", name: "Restaurant", tables: [{ id: "t7", label: "T7", seats: 4, status: "FREE", tab: null }, { id: "t8", label: "T8", seats: 2, status: "ORDERING", tab: null }] }], kpis: {} });
    if (path === "pos/tab/hold") {
      tabCalls.push({ action: "hold", ...body });
      held.push({ id: HELD_TAB, number: "Q-0001", label: "Held", total: 85, status: "OPEN", held: true });
      return json(200, { id: HELD_TAB });
    }
    if (path === "pos/tab/move") {
      tabCalls.push({ action: "move", ...body });
      held.length = 0;
      return json(200, { done: true });
    }
    if (options.paystack && path === "pos/online-payments" && !body) return json(200, { enabled: true });
    if (options.paystack && path === "pos/online-payments") {
      options.paystack.started.push(body);
      return json(200, { reference: "POS-C" + "b".repeat(32), url: "https://checkout.paystack.com/test#" });
    }
    if (options.paystack && path === "pos/online-unclaimed") return json(200, options.paystack.unclaimed ?? []);
    if (options.paystack && (path === "pos/online-refund" || path === "pos/online-handled")) {
      options.paystack.settled?.push({ path, ...body });
      options.paystack.unclaimed = (options.paystack.unclaimed ?? []).filter((r) => r.reference !== body.reference);
      return json(200, { done: true });
    }
    if (options.paystack && path.startsWith("pos/online-status")) return json(200, { reference: "POS-C" + "b".repeat(32), status: options.paystack.answers.shift() ?? "paid", amount: null });
    if (path === "pos/sales" && route.request().method() === "GET") return json(200, []);
    if (path === "pos/sales") {
      sold.push(body);
      return json(200, {
        id: "o1",
        number: "R20261207-00001",
        total: 0,
        paid: 0,
        change: 0,
        soldAt: new Date().toISOString(),
        cashier: "Kofi Cashier",
        lines: [],
        payments: [],
        alreadyRecorded: false,
      });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await expect(page.getByRole("button", { name: "Add Jollof rice" })).toBeVisible();
  return sold;
}

test("the menu has filter chips with counts, stock hints, and says why a card can't be added", async ({ page }) => {
  await quickTill(page);
  const filters = page.getByRole("group", { name: "Filter the menu" });
  await expect(filters.getByRole("button", { name: "All · 6" })).toBeVisible();
  await expect(filters.getByRole("button", { name: "Kitchen · 4" })).toBeVisible();
  await expect(filters.getByRole("button", { name: "Retail · 2" })).toBeVisible();

  await expect(page.getByText("12 left")).toBeVisible();
  await expect(page.getByText("4 left")).toHaveClass(/B54708/);
  await expect(page.getByText("Out of stock")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Waakye" })).toBeDisabled();
  await expect(page.getByText("Waiting for an approver to activate it")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Kelewele" })).toHaveCount(0);

  await filters.getByRole("button", { name: "Retail · 2" }).click();
  await expect(page.getByRole("button", { name: "Add Club Beer 330 ml" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Jollof rice" })).toHaveCount(0);
  await filters.getByRole("button", { name: "All · 6" }).click();

  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await expect(page.getByText("2 in order")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("a scanner's code and Enter put the item in the sale; the sale panel works out tax, change and the quick amounts", async ({ page }) => {
  const sold = await quickTill(page);
  const search = page.getByRole("searchbox", { name: "Search menu or scan a code" });
  await search.fill("5000112");
  await search.press("Enter");
  await expect(search).toHaveValue("");
  await search.fill("jol");
  await search.press("Enter");
  await expect(page.getByLabel("Total", { exact: true })).toHaveText("GH₵110.00");
  await expect(page.getByLabel("Club Beer 330 ml count")).toHaveText("1");
  // 15% inside GH₵110.00: 110 - 110/1.15 = 14.35.
  await expect(page.getByText("Includes VAT and levies")).toBeVisible();
  await expect(page.getByText("GH₵14.35")).toBeVisible();

  await expect(page.getByRole("group", { name: "Quick amounts" }).getByRole("button")).toHaveText(["Exact", "GH₵120", "GH₵150", "GH₵200"]);
  await page.getByRole("button", { name: "GH₵150" }).click();
  await expect(page.getByLabel(/Cash received/)).toHaveValue("150");
  await expect(page.getByText("Change", { exact: true }).locator("xpath=following-sibling::span")).toHaveText("GH₵40.00");
  await page.getByRole("button", { name: /Complete sale/ }).click();
  await expect(page.getByRole("article", { name: /Receipt/ })).toBeVisible();
  expect(sold[0]).toMatchObject({ lines: [{ recipeId: "r1", count: 1 }, { recipeId: "d1", count: 1 }], payments: [{ method: "CASH", amount: 150 }], discount: null, customer: null });
});

test("a discount comes off with its reason and its tax is worked out on what is charged; a cashier is stopped over the limit", async ({ page }) => {
  const sold = await quickTill(page);
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "Add Tomato stew" }).click();
  await page.getByRole("button", { name: "Discount", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Discount" });
  // 20% of GH₵155.00 is over the 10% a cashier may give.
  await dialog.getByLabel("Percent off").fill("20");
  await dialog.getByLabel("Reason").fill("Regular customer");
  await expect(dialog.getByRole("alert")).toContainText("needs a manager");
  await expect(dialog.getByRole("button", { name: "Apply discount" })).toBeDisabled();
  await dialog.getByLabel("Percent off").fill("10");
  await dialog.getByRole("button", { name: "Apply discount" }).click();

  // GH₵155.00 less 15.50 is 139.50, which holds 18.20 of VAT.
  await expect(page.getByLabel("Total", { exact: true })).toHaveText("GH₵139.50");
  await expect(page.getByText("Discount · Regular customer")).toBeVisible();
  await expect(page.getByText("GH₵18.20")).toBeVisible();
  await page.getByRole("button", { name: "Card", exact: true }).click();
  await page.getByRole("button", { name: /Complete sale/ }).click();
  await expect(page.getByRole("article", { name: /Receipt/ })).toBeVisible();
  expect(sold[0]).toMatchObject({ discount: { kind: "PERCENT", value: 10, reason: "Regular customer" }, payments: [{ method: "CARD", amount: 139.5 }] });
});

test("card and mobile money go to Paystack's checkout, wait for it to be paid, and only then record the sale with its reference", async ({ page, context }) => {
  const paystack = { started: [] as Record<string, any>[], answers: ["waiting", "paid"] };
  const sold = await quickTill(page, { paystack });
  // The checkout opens in a new tab, which is shut once it is paid.
  const opened: string[] = [];
  context.on("page", (tab) => opened.push(tab.url()));
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "Card", exact: true }).click();
  await expect(page.getByText("Card is paid on Paystack's checkout")).toBeVisible();
  await page.getByRole("button", { name: /Pay with Paystack/ }).click();
  const dialog = page.getByRole("dialog", { name: /with Paystack/ });
  await expect(dialog).toContainText("open in a new tab");
  expect(paystack.started).toEqual([{ amount: 85, method: "CARD" }]);
  expect(sold).toHaveLength(0);
  // Still waiting after the first answer; then Paystack says it was paid, and the sale is recorded against that payment.
  await expect(page.getByRole("article", { name: /Receipt/ })).toBeVisible({ timeout: 15_000 });
  expect(sold).toHaveLength(1);
  expect(sold[0]).toMatchObject({ payments: [{ method: "CARD", amount: 85, reference: "POS-C" + "b".repeat(32) }] });
  expect(opened.length).toBeGreaterThan(0);

  // Mobile money asks for no number: Paystack's page takes it.
  await page.getByRole("button", { name: /New sale/ }).click();
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "MoMo", exact: true }).click();
  await expect(page.getByLabel("Payer's mobile number")).toHaveCount(0);
  await page.getByRole("button", { name: /Pay with Paystack/ }).click();
  await expect(page.getByRole("article", { name: /Receipt/ })).toBeVisible({ timeout: 15_000 });
  expect(paystack.started.at(-1)).toEqual({ amount: 85, method: "MOBILE_MONEY" });
  expect(sold.at(-1)).toMatchObject({ payments: [{ method: "MOBILE_MONEY", reference: "POS-C" + "b".repeat(32) }] });
});

test("the till wears its own orange, not the Stockly green", async ({ page }) => {
  await quickTill(page);
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  const colour = (name: RegExp) => page.getByRole("button", { name }).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await colour(/Complete sale/)).toBe("rgb(181, 71, 8)");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

const RECEIVED = (over: Record<string, any> = {}) => ({
  reference: "POS-C" + "d".repeat(32), amount: 85, method: "CARD", status: "PAID", startedAt: new Date().toISOString(), paidAt: new Date().toISOString(),
  cashier: "Kofi Cashier", tabId: null, state: "UNCLAIMED", label: null, note: null, ...over,
});

test("a payment Paystack took that is on no sale is shown on the till, and can be used for a sale of the same amount", async ({ page }) => {
  const paystack = { started: [] as Record<string, any>[], answers: [], unclaimed: [RECEIVED()] };
  const sold = await quickTill(page, { paystack });
  await expect(page.getByRole("status").filter({ hasText: "1 Paystack payment (GH₵85.00) received but not on a sale." })).toBeVisible();
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "Card", exact: true }).click();
  // The same amount as the payment received: it can be used instead of taking the customer's money again.
  await page.getByRole("button", { name: /Use the payment already received/ }).click();
  await expect(page.getByRole("article", { name: /Receipt/ })).toBeVisible();
  expect(paystack.started).toHaveLength(0);
  expect(sold[0]).toMatchObject({ payments: [{ method: "CARD", amount: 85, reference: "POS-C" + "d".repeat(32) }] });
});

test("a payment of another amount is not offered for a sale; it is not lost either", async ({ page }) => {
  await quickTill(page, { paystack: { started: [], answers: [], unclaimed: [RECEIVED({ amount: 20 })] } });
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "Card", exact: true }).click();
  await expect(page.getByRole("button", { name: /Use the payment already received/ })).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "received but not on a sale" })).toContainText("GH₵20.00");
});

test("a cashier sees the payments waiting and can only check them; a manager can refund one or mark it handled with a note", async ({ page }) => {
  const settled: Record<string, any>[] = [];
  const other = "POS-C" + "e".repeat(32);
  const paystack = { started: [] as Record<string, any>[], answers: [], settled, unclaimed: [RECEIVED(), RECEIVED({ reference: other, amount: 30, method: "MOBILE_MONEY" })] };
  await quickTill(page, { paystack, permissions: ["POS_SELL", "POS_MANAGE"] });
  await page.getByRole("status").filter({ hasText: "received but not on a sale" }).getByRole("button", { name: "Review" }).click();
  const dialog = page.getByRole("dialog", { name: "Paystack payments to deal with" });
  await expect(dialog.getByRole("listitem")).toHaveCount(2);
  await expect(dialog.getByText("Paid, not on a sale").first()).toBeVisible();
  expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([]);

  await dialog.getByRole("listitem", { name: /GH₵85.00/ }).getByRole("button", { name: "Refund" }).click();
  await dialog.getByLabel(/Note/).fill("Customer left");
  await dialog.getByRole("button", { name: "Refund on Paystack" }).click();
  await expect(dialog.getByRole("status")).toContainText("is being refunded on Paystack");
  expect(settled.at(-1)).toEqual({ path: "pos/online-refund", reference: "POS-C" + "d".repeat(32), note: "Customer left" });

  await dialog.getByRole("listitem", { name: /GH₵30.00/ }).getByRole("button", { name: "Mark handled" }).click();
  await expect(dialog.getByRole("button", { name: "Mark handled" }).last()).toBeDisabled();
  await dialog.getByLabel("How was it dealt with?").fill("Repaid in cash");
  await dialog.getByRole("button", { name: "Mark handled" }).last().click();
  expect(settled.at(-1)).toEqual({ path: "pos/online-handled", reference: other, note: "Repaid in cash" });
  await expect(dialog.getByText("Nothing is waiting")).toBeVisible();
});

test("without the manager's right a cashier can't refund or mark a payment handled", async ({ page }) => {
  await quickTill(page, { paystack: { started: [], answers: [], unclaimed: [RECEIVED()] } });
  await page.getByRole("status").filter({ hasText: "received but not on a sale" }).getByRole("button", { name: "Review" }).click();
  const dialog = page.getByRole("dialog", { name: "Paystack payments to deal with" });
  await expect(dialog.getByRole("listitem")).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: "Refund" })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Mark handled" })).toHaveCount(0);
  await expect(dialog).toContainText("A manager can refund it to the customer.");
});

test("cancelling the Paystack checkout records nothing, and Cash never goes to it", async ({ page }) => {
  const paystack = { started: [] as Record<string, any>[], answers: ["waiting", "waiting", "waiting", "waiting"] };
  const sold = await quickTill(page, { paystack });
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "Card", exact: true }).click();
  await page.getByRole("button", { name: /Pay with Paystack/ }).click();
  await page.getByRole("dialog", { name: /with Paystack/ }).getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog", { name: /with Paystack/ })).toHaveCount(0);
  expect(sold).toHaveLength(0);
  await page.getByRole("button", { name: "Cash", exact: true }).click();
  await expect(page.getByRole("button", { name: /Complete sale/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Pay with Paystack/ })).toHaveCount(0);
});

test("a manager may give a bigger discount", async ({ page }) => {
  await quickTill(page, { permissions: ["POS_SELL", "POS_MANAGE"] });
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "Discount", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Discount" });
  await dialog.getByRole("button", { name: "Amount" }).click();
  await dialog.getByLabel(/Amount off/).fill("30");
  await dialog.getByLabel("Reason").fill("Manager's guest");
  await dialog.getByRole("button", { name: "Apply discount" }).click();
  await expect(page.getByLabel("Total", { exact: true })).toHaveText("GH₵55.00");
});

test("a sale is put on hold as a tab with no table, and can be put on a table", async ({ page }) => {
  const tabCalls: Record<string, any>[] = [];
  await quickTill(page, { tabCalls });
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "Hold" }).click();
  expect(tabCalls.at(-1)).toEqual({ action: "hold", lines: [{ itemId: "d1", qty: 1 }] });
  await expect(page.getByText("Add something from the menu.")).toBeVisible();
  await expect(page.getByText("1 sale on hold")).toBeVisible();

  await page.getByRole("button", { name: "Add Tomato stew" }).click();
  await page.getByRole("button", { name: "Put on a table" }).click();
  const picker = page.getByRole("dialog", { name: "Put on a table" });
  // Only free tables are offered.
  await expect(picker.getByRole("button", { name: "Table T7" })).toBeVisible();
  await expect(picker.getByRole("button", { name: "Table T8" })).toHaveCount(0);
  await picker.getByRole("button", { name: "Table T7" }).click();
  await expect(page).toHaveURL(new RegExp(`#/pos/tabs/${HELD_TAB}$`));
  expect(tabCalls.at(-2)).toEqual({ action: "hold", lines: [{ itemId: "d2", qty: 1 }] });
  expect(tabCalls.at(-1)).toEqual({ action: "move", id: HELD_TAB, tableId: "t7" });
});

test("a sale can be cleared with a confirmation, and given a customer and a mobile money number", async ({ page }) => {
  const sold = await quickTill(page);
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByText("Clear this sale?")).toBeVisible();
  await page.getByRole("button", { name: "Keep" }).click();
  await expect(page.getByLabel("Jollof rice count")).toHaveText("1");

  await page.getByRole("button", { name: "Customer", exact: true }).click();
  const who = page.getByRole("dialog", { name: "Customer" });
  await who.getByLabel("Name").fill("Mr Owusu");
  await who.getByLabel("Phone number").fill("024 555 0182");
  await who.getByRole("button", { name: "Save customer" }).click();

  await page.getByRole("button", { name: "MoMo", exact: true }).click();
  const complete = page.getByRole("button", { name: /Complete sale/ });
  await expect(complete).toBeDisabled();
  await page.getByLabel("Payer's mobile number").fill("024 555 0182");
  await complete.click();
  await expect(page.getByRole("article", { name: /Receipt/ })).toBeVisible();
  expect(sold[0]).toMatchObject({ customer: { name: "Mr Owusu", phone: "024 555 0182" }, payments: [{ method: "MOBILE_MONEY", amount: 85, reference: "024 555 0182" }] });
});

// --- POS-006: the floor plan ---------------------------------------------------------------------------------------

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const tab = (over: Record<string, unknown>) => ({
  id: "tab-x",
  number: "T-0001",
  guests: 2,
  openedAt: minutesAgo(10),
  openedBy: "Yaw Boateng",
  total: 0,
  lines: 0,
  unsent: 0,
  waitingSince: null,
  status: "OPEN",
  ...over,
});

function floorWith(areas: any[]) {
  const all = areas.flatMap((a) => a.tables);
  const open = all.filter((t) => t.tab);
  return {
    areas,
    kpis: {
      tablesInUse: open.length,
      tables: all.length,
      guestsSeated: open.reduce((n, t) => n + t.tab.guests, 0),
      longestWaitTable: open[0]?.label ?? null,
      longestWaitSince: open[0]?.tab.openedAt ?? null,
      openTabs: open.length,
      openTabsTotal: open.reduce((n, t) => n + t.tab.total, 0),
      waitingOnKitchen: open.filter((t) => t.tab.waitingSince).length,
      oldestWaiting: open.find((t) => t.tab.waitingSince)?.tab.waitingSince ?? null,
    },
  };
}

async function tablesPage(page: import("@playwright/test").Page, options: { permissions?: string[]; shift?: boolean; areas: any[]; sent?: Record<string, any>[]; refuse?: Record<string, string> }) {
  const sent = options.sent ?? [];
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: options.permissions ?? ["POS_SELL"] });
    if (path === "pos/shift") return json(200, { shift: options.shift === false ? null : OPEN_SHIFT });
    if (path === "pos/tills") return json(200, []);
    if (path === "pos/floor") return json(200, floorWith(options.areas));
    if (path === "pos/tabs")
      return json(200, options.areas.flatMap((a) => a.tables).filter((t) => t.tab).map((t) => ({ id: t.tab.id, number: t.tab.number, label: t.label, total: t.tab.total, status: "OPEN", held: false })));
    if (path === "pos/tab") {
      const id = new URL(route.request().url()).searchParams.get("id");
      const t = options.areas.flatMap((a) => a.tables).find((x) => x.tab?.id === id);
      return t ? json(200, { ...t.tab, tableId: t.id, tableLabel: t.label, area: "Restaurant", orderType: "DINE_IN", lines: t.lines ?? [] }) : json(404, { code: "TAB_NOT_FOUND", message: "That tab doesn't exist." });
    }
    if (path.startsWith("pos/tab/")) {
      const action = path.replace("pos/tab/", "");
      sent.push({ action, ...body });
      if (action === "move") {
        const from = options.areas.flatMap((a) => a.tables).find((t) => t.tab?.id === body.id)!;
        const to = options.areas.flatMap((a) => a.tables).find((t) => t.id === body.tableId)!;
        Object.assign(to, { tab: from.tab, status: from.status, lines: from.lines });
        Object.assign(from, { tab: null, status: "FREE", lines: [] });
      }
      if (action === "merge") {
        const from = options.areas.flatMap((a) => a.tables).find((t) => t.tab?.id === body.id)!;
        Object.assign(from, { tab: null, status: "FREE", lines: [] });
      }
      return json(200, { done: true });
    }
    if (path.startsWith("pos/floor/")) {
      const action = path.replace("pos/floor/", "");
      sent.push({ action, ...body });
      if (options.refuse?.[action]) return json(409, { code: "IN_USE", message: options.refuse[action] });
      if (action === "seat") {
        const target = options.areas.flatMap((a) => a.tables).find((t) => t.id === body.tableId);
        target.tab = tab({ id: "55555555-5555-4555-8555-555555555555", number: `${target.label}-0042`, guests: body.guests });
        target.status = "ORDERING";
        return json(200, { tab: target.tab });
      }
      if (action === "table-free") options.areas.flatMap((a) => a.tables).find((t) => t.id === body.id).status = "FREE";
      if (action === "tab-cancel") {
        const t = options.areas.flatMap((a) => a.tables).find((x) => x.tab?.id === body.id);
        t.tab = null;
        t.status = "FREE";
      }
      return json(200, { done: true });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos/tables");
  return sent;
}

const T = (id: string, label: string, seats: number, status: string, extra: Record<string, unknown> = {}) => ({ id, label, seats, status, tab: null, ...extra });

test("the floor plan shows every table's state, the totals, and a table's tab", async ({ page }) => {
  const areas = [
    {
      id: "a1",
      name: "Restaurant",
      tables: [
        T("t1", "T1", 2, "FREE"),
        T("t2", "T2", 2, "FOOD_SENT", { tab: tab({ id: "k2", number: "T2-0003", guests: 2, openedAt: minutesAgo(35), total: 140, lines: 2, waitingSince: minutesAgo(12) }) }),
        T("t6", "T6", 6, "BILL_PRINTED", { tab: tab({ id: "k6", number: "T6-0004", guests: 5, openedAt: minutesAgo(70), total: 520, lines: 4, status: "BILLED" }) }),
        T("t4", "T4", 4, "ORDERING", { tab: tab({ id: "k4", number: "T4-0005", guests: 3, openedAt: minutesAgo(6), total: 0, lines: 0 }) }),
        T("t5", "T5", 4, "NEEDS_CLEARING"),
      ],
    },
    { id: "a2", name: "Pool deck", tables: [T("p1", "P1", 4, "FREE"), T("p2", "P2", 4, "FREE")] },
  ];
  await tablesPage(page, { areas });
  await expect(page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Tables", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Tables", exact: true })).toBeVisible();

  await expect(page.getByText("3 of 7")).toBeVisible();
  await expect(page.getByText("Guests seated")).toBeVisible();
  await expect(page.getByText("10", { exact: true })).toBeVisible();
  await expect(page.getByText("GH₵660.00")).toBeVisible();
  await expect(page.getByText("1 order", { exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Restaurant · 5" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "Pool deck · 2" })).toBeVisible();

  const t6 = page.getByRole("button", { name: "Table T6" });
  await expect(t6).toContainText("Bill printed");
  await expect(t6).toContainText("5 guests · 1 h 10 min · GH₵520.00");
  await expect(page.getByRole("button", { name: "Table T2" })).toContainText("Food sent");
  await expect(page.getByRole("button", { name: "Table T4" })).toContainText("Ordering");
  await expect(page.getByRole("button", { name: "Table T5" })).toContainText("Needs clearing");
  await expect(page.getByRole("button", { name: "Table T1" })).toContainText("Tap to seat guests");

  await t6.click();
  const side = page.getByRole("complementary", { name: "Table" });
  await expect(side).toContainText("Table T6");
  await expect(side).toContainText("5 guests");
  await expect(side).toContainText("by Yaw Boateng");
  await expect(side).toContainText("GH₵520.00");

  await page.getByRole("tab", { name: "Pool deck · 2" }).click();
  await expect(page.getByRole("button", { name: "Table P1" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("seating a party opens a tab, a walk-in finds a table, and a paid table is marked free", async ({ page }) => {
  const areas = [{ id: "a1", name: "Restaurant", tables: [T("t1", "T1", 2, "FREE"), T("t5", "T5", 4, "NEEDS_CLEARING")] }];
  const sent = await tablesPage(page, { areas });
  await page.getByRole("button", { name: "Table T1" }).click();
  const dialog = page.getByRole("dialog", { name: "Seat guests at T1" });
  await expect(dialog.getByLabel("Guests", { exact: true })).toHaveText("2");
  await dialog.getByRole("button", { name: "More guests" }).click();
  await dialog.getByRole("button", { name: "Seat and open tab" }).click();
  await expect(dialog).toBeHidden();
  expect(sent.at(-1)).toEqual({ action: "seat", tableId: "t1", guests: 3 });
  // Straight to the new tab, to take the order; back to the floor for the rest.
  await expect(page).toHaveURL(/#\/pos\/tabs\/55555555-5555-4555-8555-555555555555$/);
  await page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Tables", exact: true }).click();
  await page.getByRole("button", { name: "Table T1" }).click();
  await expect(page.getByRole("button", { name: "Table T1" })).toContainText("Ordering");
  await expect(page.getByRole("complementary", { name: "Table" })).toContainText("tab T1-0042");

  // A tab opened by mistake, with nothing ordered, can be cancelled.
  await page.getByRole("complementary", { name: "Table" }).getByRole("button", { name: "Cancel tab" }).click();
  expect(sent.at(-1)).toEqual({ action: "tab-cancel", id: "55555555-5555-4555-8555-555555555555" });
  await expect(page.getByRole("button", { name: "Table T1" })).toContainText("Free");

  await page.getByRole("button", { name: "Table T5" }).click();
  await page.getByRole("button", { name: "Mark free" }).click();
  expect(sent.at(-1)).toEqual({ action: "table-free", id: "t5" });
  await expect(page.getByRole("button", { name: "Table T5" })).toContainText("Free");

  await page.getByRole("button", { name: "Seat walk-in" }).click();
  await page.getByRole("dialog", { name: "Seat a walk-in" }).getByRole("button", { name: "Find a table" }).click();
  expect(sent.at(-1)).toMatchObject({ action: "walk-in", guests: 2 });
});

test("a table's panel lists its tab, opens it, moves it to a free table and merges it into another", async ({ page }) => {
  const mk = (id: string, number: string, total: number) => tab({ id, number, guests: 3, openedAt: minutesAgo(20), total, lines: 2 });
  const areas = [
    {
      id: "a1",
      name: "Restaurant",
      tables: [
        T("t1", "T1", 4, "FOOD_SENT", {
          tab: mk(TAB_ID, "T1-0007", 150),
          lines: [
            { id: "l1", itemId: "d1", name: "Jollof rice", qty: 2, unitPrice: 50, note: null, sentAt: minutesAgo(15), servedAt: minutesAgo(5), voided: false, voidReason: null },
            { id: "l2", itemId: "d2", name: "Tomato stew", qty: 1, unitPrice: 50, note: null, sentAt: null, servedAt: null, voided: false, voidReason: null },
          ],
        }),
        T("t2", "T2", 2, "ORDERING", { tab: mk(OTHER_TAB, "T2-0008", 40), lines: [] }),
        T("t3", "T3", 6, "FREE"),
      ],
    },
  ];
  const sent = await tablesPage(page, { areas });
  await page.getByRole("button", { name: "Table T1" }).click();
  const side = page.getByRole("complementary", { name: "Table" });
  const lines = side.getByRole("list", { name: "Tab lines" });
  await expect(lines).toContainText("2 × Jollof rice");
  await expect(lines).toContainText("Served");
  await expect(lines).toContainText("New, not sent");
  await expect(side.getByRole("link", { name: "Open tab" })).toHaveAttribute("href", `#/pos/tabs/${TAB_ID}`);

  await side.getByRole("button", { name: "Move" }).click();
  const move = page.getByRole("dialog", { name: "Move T1" });
  // Only free tables are offered.
  await expect(move.getByRole("button", { name: "Table T3" })).toBeVisible();
  await expect(move.getByRole("button", { name: "Table T2" })).toHaveCount(0);
  await move.getByRole("button", { name: "Table T3" }).click();
  expect(sent.at(-1)).toEqual({ action: "move", id: TAB_ID, tableId: "t3" });
  await expect(page.getByRole("button", { name: "Table T1" })).toContainText("Free");
  await expect(page.getByRole("button", { name: "Table T3" })).toContainText("Food sent");

  await side.getByRole("button", { name: "Merge" }).click();
  const merge = page.getByRole("dialog", { name: "Merge T3 into another tab" });
  await merge.getByRole("button", { name: /T2/ }).click();
  expect(sent.at(-1)).toEqual({ action: "merge", id: TAB_ID, intoTabId: OTHER_TAB });
  await expect(page.getByRole("button", { name: "Table T3" })).toContainText("Free");
});

test("only a manager edits the floor plan, adding and changing areas and tables", async ({ page }) => {
  const areas = [{ id: "a1", name: "Restaurant", tables: [T("t1", "T1", 2, "FREE"), T("t2", "T2", 4, "FREE")] }];
  const sent = await tablesPage(page, { areas, permissions: ["POS_SELL", "POS_MANAGE"], refuse: { "table-remove": "Table T2 has a tab open. Settle it first." } });
  await page.getByRole("button", { name: "Edit floor plan" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit floor plan" });
  await dialog.getByLabel("New area").fill("Pool deck");
  await dialog.getByRole("button", { name: "Add area" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ action: "area", name: "Pool deck" });
  await dialog.getByLabel("New table in Restaurant", { exact: true }).fill("T3");
  await dialog.getByRole("button", { name: "Add table" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ action: "table", areaId: "a1", label: "T3", seats: 4 });
  await dialog.getByRole("button", { name: "More seats at T1" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ action: "table-change", id: "t1", seats: 3 });
  await dialog.getByRole("button", { name: "Move T2 up" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ action: "table-move", id: "t2", direction: "up" });
  await dialog.getByRole("button", { name: "Remove table T2" }).click();
  await expect(dialog.getByRole("alert")).toContainText("has a tab open");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("a cashier does not see Edit floor plan, an empty floor says so, and with no shift the shift dialog comes first", async ({ page }) => {
  await tablesPage(page, { areas: [], shift: false });
  await expect(page.getByRole("dialog", { name: "Open a shift" })).toBeVisible();
});

test("an empty floor and a cashier", async ({ page }) => {
  await tablesPage(page, { areas: [] });
  await expect(page.getByText("No tables yet")).toBeVisible();
  await expect(page.getByText("A manager adds the areas and tables.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit floor plan" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Seat walk-in" })).toBeDisabled();
});

// --- Shift handover -------------------------------------------------------------------------------------------------

const CASHIERS = [
  { id: "c1", name: "Kofi Cashier", busy: true },
  { id: "c2", name: "Ama Mensah", busy: false },
  { id: "c3", name: "Yaw Boateng", busy: true },
  { id: "c4", name: "Esi Owusu", busy: false },
];

test("the person on a till hands it to a colleague with a count, and the report says so", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  const shift = { ...OPEN_SHIFT, openingFloat: 100, expectedCash: 100, standingFloat: 100, differenceLimit: 20 };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: ["POS_SELL"] });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/shift") return json(200, { shift });
    if (path === "pos/cashiers") return json(200, CASHIERS);
    if (path === "pos/shift/close") {
      calls.push(body);
      return json(200, { shift: { ...shift, closedAt: new Date().toISOString(), countedCash: body.countedCash, difference: 0, leftInDrawer: body.countedCash, handedOverTo: "Ama Mensah" } });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  await page.getByRole("button", { name: "Close shift" }).click();
  // The dialog's name changes from "Close shift" to "Hand over" once someone is chosen, so it is found by being the only one.
  const closing = page.getByRole("dialog");
  // Only people free to take it, never the person handing over or anyone already on a till.
  const choose = closing.getByLabel("Hand the till to");
  await expect(choose.locator("option")).toHaveText(["Nobody: just close the shift", "Ama Mensah", "Esi Owusu"]);
  await closing.getByLabel("Number of GH₵100", { exact: true }).fill("1");
  await choose.selectOption({ label: "Ama Mensah" });
  await expect(page.getByRole("dialog", { name: "Hand over · Bar till" })).toBeVisible();
  await expect(closing.getByText(/Everything counted, GH₵100\.00, stays in the drawer\. Ama Mensah's shift opens/)).toBeVisible();
  await expect(closing.getByText(/in the drawer as tomorrow's float/)).toHaveCount(0);
  await closing.getByRole("button", { name: "Hand over to Ama" }).click();

  expect(calls).toEqual([{ id: "s1", countedCash: 100, note: null, counts: { "100": 1 }, leaveFloat: true, handTo: "c2" }]);
  const report = page.getByRole("dialog", { name: "Till handed over" });
  await expect(report).toContainText("Bar till · Kofi Cashier → Ama Mensah");
});

test("a manager closes a shift someone left open, or hands that till on, from the Open a shift dialog", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  const left = { ...OPEN_SHIFT, id: "s9", till: "Main Bar", cashier: "Mawuli Tetteh", openingFloat: 200, expectedCash: 320, standingFloat: 200, differenceLimit: 20 };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    if (path === "me") return json(200, { userId: "u1", email: "m@example.invalid", name: "Grace Manager", permissions: ["POS_SELL", "POS_MANAGE"] });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/shift") return json(200, { shift: null });
    if (path === "pos/cashiers") return json(200, CASHIERS);
    if (path === "pos/tills")
      return json(200, [{ id: "t2", name: "Main Bar", active: true, openBy: "Mawuli Tetteh", openSince: "2026-12-06T16:00:00Z", lastClose: null, openShiftId: "s9" }]);
    if (path === "pos/shifts") return json(200, [left]);
    if (path === "pos/shift/close") {
      calls.push(body);
      return json(200, { shift: { ...left, closedAt: new Date().toISOString(), countedCash: body.countedCash, difference: body.countedCash - 320, note: body.note, leftInDrawer: body.countedCash, handedOverTo: "Esi Owusu" } });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  const gate = page.getByRole("dialog", { name: "Open a shift" });
  await gate.getByRole("button", { name: "Close or hand over" }).click();
  const closing = page.getByRole("dialog");
  await expect(closing).toContainText("This is Mawuli Tetteh's shift");
  await closing.getByLabel("Number of GH₵200", { exact: true }).fill("1");
  await closing.getByLabel("Number of GH₵100", { exact: true }).fill("1");
  await closing.getByLabel("Note on the difference").fill("Mawuli went home; counted by the manager");
  await closing.getByLabel("Hand the till to").selectOption({ label: "Esi Owusu" });
  await closing.getByRole("button", { name: "Hand over to Esi" }).click();
  expect(calls).toEqual([{ id: "s9", countedCash: 300, note: "Mawuli went home; counted by the manager", counts: { "200": 1, "100": 1 }, leaveFloat: true, handTo: "c4" }]);
  await page.getByRole("dialog", { name: "Till handed over" }).getByRole("button", { name: "Done" }).click();
  // Back at the Open a shift dialog, ready for the manager's own.
  await expect(page.getByRole("dialog", { name: "Open a shift" })).toBeVisible();
});

// --- POS-007: a party's tab -----------------------------------------------------------------------------------------

const TAB_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_TAB = "44444444-4444-4444-8444-444444444444";

async function tabPage(page: import("@playwright/test").Page, options: { manager?: boolean; sent: Record<string, any>[] }) {
  const lines: any[] = [
    { id: "l1", itemId: "d1", name: "Jollof rice", qty: 2, unitPrice: 85, note: null, sentAt: minutesAgo(30), servedAt: minutesAgo(18), voided: false, voidReason: null },
    { id: "l2", itemId: "d2", name: "Tomato stew", qty: 1, unitPrice: 12, note: null, sentAt: minutesAgo(30), servedAt: null, voided: false, voidReason: null },
  ];
  const tab: any = { id: TAB_ID, number: "T7-0412", orderType: "DINE_IN", guests: 4, status: "OPEN", tableId: "t7", tableLabel: "T7", area: "Restaurant", openedAt: minutesAgo(45), openedBy: "Yaw Boateng" };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    const live = lines.filter((l) => !l.voided);
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: options.manager ? ["POS_SELL", "POS_MANAGE"] : ["POS_SELL"] });
    if (path === "pos/shift") return json(200, { shift: OPEN_SHIFT });
    if (path === "pos/menu") return json(200, QUICK_MENU);
    if (path === "pos/tax") return json(200, { group: "GH", groups: [{ code: "GH", name: "Hotel", taxes: [{ name: "VAT", rate: 15, compound: false }] }] });
    if (path === "pos/tabs")
      return json(200, [
        { id: TAB_ID, number: "T7-0412", label: "T7", total: live.reduce((n, l) => n + l.qty * l.unitPrice, 0), status: tab.status, held: false },
        { id: OTHER_TAB, number: "T9-0399", label: "T9", total: 175, status: "OPEN", held: false },
      ]);
    if (path === "pos/tab") return json(200, { ...tab, lines, total: live.reduce((n, l) => n + l.qty * l.unitPrice, 0) });
    if (path.startsWith("pos/tab/")) {
      const action = path.replace("pos/tab/", "");
      options.sent.push({ action, ...body });
      if (action === "add") {
        const dish = QUICK_MENU.find((m) => m.id === body.itemId)!;
        const same = lines.find((l) => l.itemId === dish.id && !l.sentAt && !l.voided);
        if (same) same.qty += body.qty ?? 1;
        else lines.push({ id: "n" + lines.length, itemId: dish.id, name: dish.name, qty: body.qty ?? 1, unitPrice: dish.price, note: null, sentAt: null, servedAt: null, voided: false, voidReason: null });
        tab.status = "OPEN";
      }
      if (action === "change") {
        const l = lines.find((x) => x.id === body.lineId)!;
        if (body.qty === 0) lines.splice(lines.indexOf(l), 1);
        else Object.assign(l, { ...(body.qty !== undefined && { qty: body.qty }), ...(body.note !== undefined && { note: body.note || null }) });
      }
      if (action === "send") {
        const fresh = lines.filter((l) => !l.sentAt && !l.voided);
        fresh.forEach((l) => (l.sentAt = new Date().toISOString()));
        return json(200, { sent: fresh.length });
      }
      if (action === "serve") lines.find((l) => l.id === body.lineId).servedAt = new Date().toISOString();
      if (action === "void") {
        const l = lines.find((x) => x.id === body.lineId);
        if (!options.manager && l.qty * l.unitPrice > 20) return json(200, { voided: false, waiting: true, approvalId: "a1" });
        Object.assign(l, { voided: true, voidReason: body.reason });
        return json(200, { voided: true, waiting: false });
      }
      if (action === "guests") tab.guests = body.guests;
      if (action === "type") tab.orderType = body.orderType;
      if (action === "bill") tab.status = "BILLED";
      return json(200, { done: true });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto(`/#/pos/tabs/${TAB_ID}`);
  return tab;
}

test("a tab shows what went to the kitchen and what is new, sends the new lines, and locks them", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  await tabPage(page, { sent });
  const strip = page.getByRole("navigation", { name: "Open tabs" });
  await expect(strip.getByRole("link", { name: /T7 GH₵182/ })).toHaveAttribute("aria-current", "page");
  await expect(strip.getByRole("link", { name: /T9 GH₵175/ })).toBeVisible();
  await expect(strip.getByRole("link", { name: "Floor plan" })).toHaveAttribute("href", "#/pos/tables");
  await expect(page.getByRole("navigation", { name: "POS" }).getByRole("link", { name: "Tables", exact: true })).toHaveAttribute("aria-current", "page");

  const panel = page.getByRole("complementary", { name: "Tab" });
  await expect(panel).toContainText("Table T7");
  await expect(panel).toContainText("Restaurant · seated");
  await expect(panel).toContainText("tab #T7-0412");
  await expect(panel.getByRole("region", { name: "Sent to kitchen" })).toContainText("Served");
  await expect(panel.getByRole("region", { name: "Sent to kitchen" })).toContainText("With the kitchen");
  await expect(panel.getByLabel("Tab total")).toHaveText("GH₵182.00");
  await expect(panel.getByRole("button", { name: /Send to kitchen · 0 new/ })).toBeDisabled();
  // A sent line has no steppers: only Void.
  await expect(panel.getByRole("button", { name: "Fewer Jollof rice" })).toHaveCount(0);

  await page.getByRole("button", { name: "Add Tomato stew" }).click();
  await page.getByRole("button", { name: "Add Tomato stew" }).click();
  await expect(page.getByRole("button", { name: "Add Tomato stew" }).getByText("2 new")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Jollof rice" }).getByText("2 on tab")).toBeVisible();
  const fresh = panel.getByRole("region", { name: "New, not sent yet" });
  await expect(fresh.getByLabel("Tomato stew count")).toHaveText("2");
  await fresh.getByRole("button", { name: "More Tomato stew" }).click();
  await fresh.getByRole("button", { name: "Add note" }).click();
  await page.getByRole("dialog", { name: "Note for Tomato stew" }).getByLabel("Note").fill("no pepper");
  await page.getByRole("button", { name: "Save note" }).click();
  expect(sent.at(-1)).toEqual({ action: "change", id: TAB_ID, lineId: "n2", note: "no pepper" });
  await expect(fresh).toContainText("Note: no pepper");

  await panel.getByRole("button", { name: "More guests" }).click();
  expect(sent.at(-1)).toEqual({ action: "guests", id: TAB_ID, guests: 5 });
  await panel.getByRole("button", { name: "Takeaway" }).click();
  expect(sent.at(-1)).toEqual({ action: "type", id: TAB_ID, orderType: "TAKEAWAY" });

  await panel.getByRole("button", { name: /Send to kitchen · 3 new/ }).click();
  await expect(page.getByText("1 line sent to the kitchen.")).toBeVisible();
  await expect(fresh).toContainText("Add something from the menu.");
  await expect(panel.getByRole("region", { name: "Sent to kitchen" }).getByRole("listitem", { name: "3 × Tomato stew" })).toContainText("no pepper");
  await panel.getByRole("button", { name: "Mark served" }).first().click();
  expect(sent.at(-1)).toMatchObject({ action: "serve", id: TAB_ID });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("a sent line can only be voided with a reason, and a cashier's big void goes to a manager", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  await tabPage(page, { sent });
  const panel = page.getByRole("complementary", { name: "Tab" });
  // GH₵12.00 is under the limit: it is voided at once.
  await panel.getByRole("button", { name: "Void Tomato stew" }).click();
  const dialog = page.getByRole("dialog", { name: /Void 1 × Tomato stew/ });
  await expect(dialog.getByRole("button", { name: "Void line" })).toBeDisabled();
  await dialog.getByLabel("Reason").fill("Wrong dish");
  await dialog.getByRole("button", { name: "Void line" }).click();
  expect(sent.at(-1)).toEqual({ action: "void", id: TAB_ID, lineId: "l2", reason: "Wrong dish" });
  await expect(panel.getByText("Voided: Wrong dish")).toBeVisible();
  await expect(panel.getByLabel("Tab total")).toHaveText("GH₵170.00");

  // GH₵170.00 is over it: the line stays and a manager is asked.
  await panel.getByRole("button", { name: "Void Jollof rice" }).click();
  const big = page.getByRole("dialog", { name: /Void 2 × Jollof rice/ });
  await expect(big.getByText("Over GH₵20.00 needs a manager to agree")).toBeVisible();
  await big.getByLabel("Reason").fill("Customer left");
  await big.getByRole("button", { name: "Ask a manager to void" }).click();
  await expect(page.getByText(/gone to a manager, and the line stays until one agrees/)).toBeVisible();
  await expect(panel.getByLabel("Tab total")).toHaveText("GH₵170.00");
});

test("a manager voids a big line at once, and the bill prints and reopens when more is ordered", async ({ page }) => {
  const sent: Record<string, any>[] = [];
  await tabPage(page, { sent, manager: true });
  const panel = page.getByRole("complementary", { name: "Tab" });
  await panel.getByRole("button", { name: "Void Jollof rice" }).click();
  const dialog = page.getByRole("dialog", { name: /Void 2 × Jollof rice/ });
  await expect(dialog.getByRole("button", { name: "Void line" })).toBeDisabled();
  await dialog.getByLabel("Reason").fill("Sent to the wrong table");
  await dialog.getByRole("button", { name: "Void line" }).click();
  await expect(panel.getByLabel("Tab total")).toHaveText("GH₵12.00");

  await panel.getByRole("button", { name: "Print bill" }).click();
  // The request is sent a moment after the click, so it is waited for.
  await expect.poll(() => sent.at(-1)).toEqual({ action: "bill", id: TAB_ID });
  const bill = page.getByRole("dialog", { name: "Bill · Table T7" });
  await expect(bill.getByRole("article", { name: "Bill T7-0412" })).toContainText("1 × Tomato stew");
  await expect(bill.getByRole("article")).toContainText("GH₵12.00");
  await bill.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("navigation", { name: "Open tabs" }).getByRole("link", { name: /T7 GH₵12 · bill/ })).toBeVisible();
  // Ordering more reopens it.
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await expect(page.getByRole("navigation", { name: "Open tabs" }).getByRole("link", { name: /· bill/ })).toHaveCount(0);
});

// --- POS-008: bill and pay ------------------------------------------------------------------------------------------

const cents = (n: number) => Math.round(n * 100);
const evenShares = (total: number, n: number) => {
  const each = Math.floor(cents(total) / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? cents(total) - each * (n - 1) : each) / 100);
};

async function billPage(page: import("@playwright/test").Page, calls: Record<string, any>[], options: { manager?: boolean; provider?: boolean; needsCode?: boolean; paystack?: boolean } = {}) {
  const lines: any[] = [
    { id: "b1", itemId: "d1", name: "Jollof rice", qty: 2, unitPrice: 85, payer: 1 },
    { id: "b2", itemId: "d2", name: "Tomato stew", qty: 1, unitPrice: 70, payer: 1 },
    { id: "b3", itemId: "r1", name: "Club Beer 330 ml", qty: 4, unitPrice: 25, payer: 1 },
    { id: "b4", itemId: "r2", name: "Tonic water", qty: 2, unitPrice: 15, payer: 1 },
    { id: "b5", itemId: "d5", name: "Chicken wings", qty: 1, unitPrice: 40, payer: 1 },
  ];
  const state: any = { mode: "ONE", count: 1, payments: [] as any[], discount: null as any, done: false, approved: false };
  const total = () => lines.reduce((n, l) => n + l.qty * l.unitPrice, 0) - discountOff();
  const discountOff = () => (state.discount ? (state.discount.kind === "PERCENT" ? Math.round(lines.reduce((n, l) => n + l.qty * l.unitPrice, 0) * state.discount.value) / 100 : state.discount.value) : 0);
  const shares = () => {
    if (state.mode === "ONE") return [{ payer: 1, label: "Whole bill", amount: total() }];
    if (state.mode === "EVEN") return evenShares(total(), state.count).map((amount, i) => ({ payer: i + 1, label: `Guest ${i + 1}`, amount }));
    const by: Record<number, number> = {};
    lines.forEach((l) => (by[l.payer] = (by[l.payer] ?? 0) + l.qty * l.unitPrice));
    const list = Object.values(by).reduce((a, b) => a + b, 0);
    return Array.from({ length: state.count }, (_, i) => i + 1)
      .filter((p) => by[p])
      .map((p) => ({ payer: p, label: `Guest ${p}`, amount: Math.round((by[p] * total()) / list * 100) / 100 }));
  };
  const view = () => {
    const mine = shares().map((s) => {
      const pay = state.payments.find((p: any) => p.payer === s.payer && p.status !== "FAILED");
      return { ...s, status: pay?.status ?? null, method: pay?.method ?? null, paymentId: pay?.id ?? null, reference: pay?.reference ?? null, tendered: pay?.tendered ?? null, provider: !!pay?.reference?.includes(":") };
    });
    const paid = mine.filter((s) => s.status === "PAID").reduce((n, s) => n + s.amount, 0);
    return {
      tabId: TAB_ID, number: "T7-0412", mode: state.mode, count: state.count, list: total() + discountOff(), discount: discountOff(), discountKind: state.discount?.kind ?? null,
      discountValue: state.discount?.value ?? null, discountReason: state.discount?.reason ?? null, total: total(), shares: mine, paid, outstanding: total() - paid,
      lines: lines.map((l) => ({ id: l.id, name: l.name, qty: l.qty, total: l.qty * l.unitPrice, payer: l.payer })), orderId: state.done ? "o1" : null,
    };
  };
  const finish = () => {
    state.done = true;
    return {
      completed: true, waiting: false, bill: view(),
      receipt: { id: "o1", number: "R20261207-00042", total: total(), paid: total(), change: 0, soldAt: new Date().toISOString(), cashier: "Kofi Cashier",
        lines: lines.map((l) => ({ name: l.name, count: l.qty, unitPrice: l.unitPrice, total: l.qty * l.unitPrice })), payments: state.payments.filter((p: any) => p.status === "PAID").map((p: any) => ({ method: p.method, amount: p.amount })), alreadyRecorded: false },
    };
  };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: options.manager ? ["POS_SELL", "POS_MANAGE"] : ["POS_SELL"] });
    if (path === "pos/shift") return json(200, { shift: { ...OPEN_SHIFT, discountLimit: 10 } });
    if (path === "pos/menu") return json(200, QUICK_MENU);
    if (path === "pos/tax") return json(200, { group: "GH", groups: [{ code: "GH", name: "Hotel", taxes: [{ name: "VAT", rate: 15, compound: false }] }] });
    if (path === "pos/tabs") return json(200, [{ id: TAB_ID, number: "T7-0412", label: "T7", total: total(), status: "OPEN", held: false }]);
    if (path === "pos/tab")
      return json(200, { id: TAB_ID, number: "T7-0412", orderType: "DINE_IN", guests: 4, status: state.done ? "PAID" : "OPEN", tableId: "t7", tableLabel: "T7", area: "Restaurant", openedAt: minutesAgo(45), openedBy: "Yaw Boateng",
        lines: lines.map((l) => ({ id: l.id, itemId: l.itemId, name: l.name, qty: l.qty, unitPrice: l.unitPrice, note: null, sentAt: minutesAgo(30), servedAt: minutesAgo(20), voided: false, voidReason: null })), total: total() });
    if (path === "pos/rooms") return json(200, [{ bookingId: "b0000000-0000-4000-8000-000000000001", bookingNumber: "BK-1042", guest: "Ama Mensah", room: "Room 204", checkIn: "5 Dec", checkOut: "9 Dec", allowsCharges: true }]);
    if (path === "pos/bill") return json(200, view());
    if (options.paystack && path === "pos/online-payments" && !body) return json(200, { enabled: true });
    if (options.paystack && path === "pos/online-payments") return json(200, { reference: "POS-C" + "c".repeat(32), url: "https://checkout.paystack.com/test#" });
    if (options.paystack && path.startsWith("pos/online-status")) return json(200, { reference: "POS-C" + "c".repeat(32), status: "paid", amount: null });
    if (path.startsWith("pos/bill/")) {
      const action = path.replace("pos/bill/", "");
      calls.push({ action, ...body });
      if (action === "split") {
        if (state.payments.some((p: any) => p.status !== "FAILED")) return json(409, { code: "PAYMENTS_STARTED", message: "Someone has already paid: the bill can't be changed now." });
        state.mode = body.mode;
        state.count = body.mode === "ONE" ? 1 : body.count;
        lines.forEach((l) => (l.payer = 1));
        (body.assignments ?? []).forEach((a: any) => (lines.find((l) => l.id === a.lineId).payer = a.payer));
        return json(200, view());
      }
      if (action === "discount") {
        const manager = options.manager;
        if (!manager && body.kind === "PERCENT" && body.value > 10) return json(409, { code: "DISCOUNT_NEEDS_MANAGER", message: "A discount over 10% needs a manager." });
        state.discount = { kind: body.kind, value: body.value, reason: body.reason };
        return json(200, view());
      }
      if (action === "discount-clear") return (state.discount = null), json(200, view());
      if (action === "pay") {
        const s = shares().find((x) => x.payer === body.payer)!;
        const waiting = body.method === "MOBILE_MONEY" && !String(body.reference ?? "").startsWith("POS-C");
        const viaProvider = waiting && options.provider && body.network;
        state.payments.push({ id: "p" + state.payments.length, payer: body.payer, method: body.method, amount: s.amount, tendered: body.tendered ?? s.amount, reference: viaProvider ? `${body.network}:${body.reference}` : (body.reference ?? null), status: waiting ? "WAITING" : "PAID" });
        const all = shares().every((x) => state.payments.some((p: any) => p.payer === x.payer && p.status === "PAID"));
        return json(200, all ? finish() : { completed: false, waiting, receipt: null, bill: view(), prompt: viaProvider ? "Please complete the authorisation on your phone" : null, otp: !!(viaProvider && options.needsCode) });
      }
      if (action === "confirm") {
        state.payments.find((p: any) => p.id === body.paymentId).status = "PAID";
        const all = shares().every((x) => state.payments.some((p: any) => p.payer === x.payer && p.status === "PAID"));
        return json(200, all ? finish() : { completed: false, waiting: false, receipt: null, bill: view() });
      }
      if (action === "check" || action === "otp") {
        const pay = state.payments.find((p: any) => p.id === body.paymentId);
        if (action === "otp" && body.otp === "123456") state.approved = true;
        if (action === "check" && state.approved) pay.status = "PAID";
        if (action === "otp" && state.approved) pay.status = "PAID";
        const all = shares().every((x) => state.payments.some((p: any) => p.payer === x.payer && p.status === "PAID"));
        return json(200, all ? finish() : { completed: false, waiting: pay.status === "WAITING", receipt: null, bill: view() });
      }
      if (action === "complete") return json(200, finish());
      if (action === "fail") {
        state.payments.find((p: any) => p.id === body.paymentId).status = "FAILED";
        return json(200, { completed: false, waiting: false, receipt: null, bill: view() });
      }
    }
    if (path.startsWith("pos/tab/")) return json(200, { done: true });
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto(`/#/pos/tabs/${TAB_ID}`);
  return state;
}

test("one bill is paid in cash with change, and the paid tab shows its receipt", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  await billPage(page, calls);
  await page.getByRole("button", { name: "Bill and pay" }).click();
  const dialog = page.getByRole("dialog", { name: "Bill and pay · Table T7" });
  await expect(dialog).toContainText("tab GH₵410.00 including");
  await expect(dialog.getByRole("button", { name: "One bill" })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByRole("button", { name: "Whole bill GH₵410.00" })).toBeVisible();
  await expect(dialog.getByRole("group", { name: "Quick amounts" }).getByRole("button")).toHaveText(["Exact", "GH₵420", "GH₵450", "GH₵500"]);
  await dialog.getByLabel(/Cash received/).fill("500");
  await expect(dialog.getByText("Change", { exact: true }).locator("xpath=following-sibling::span")).toHaveText("GH₵90.00");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Take GH₵410.00 cash" }).click();

  const paid = page.getByRole("dialog", { name: "T7 is paid" });
  await expect(paid).toContainText("Stock for every item has been taken from Stockly and the tab is closed.");
  expect(calls.at(-1)).toEqual({ action: "pay", id: TAB_ID, payer: 1, method: "CASH", tendered: 500 });
  await expect(paid.getByRole("article", { name: /Receipt R20261207-00042/ })).toBeVisible();
  await paid.getByRole("button", { name: "Back to tables" }).click();
  await expect(page).toHaveURL(/#\/pos\/tables$/);
});

test("a bill is charged to a checked-in guest's room, confirmed by their booking code, and only with the right to do so", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  await billPage(page, calls, { manager: true });
  await page.getByRole("button", { name: "Bill and pay" }).click();
  const dialog = page.getByRole("dialog", { name: "Bill and pay · Table T7" });
  await dialog.getByRole("button", { name: "Charge to room" }).click();
  const charge = dialog.getByRole("button", { name: /Charge GH₵410\.00 to/ });
  await expect(charge).toBeDisabled();
  await dialog.getByLabel("Room").selectOption({ label: "Room 204 · checked in" });
  await expect(dialog).toContainText("Ama Mensah");
  await expect(dialog).toContainText("room charges allowed");
  await dialog.getByLabel("Guest confirms by").selectOption("CODE");
  await expect(charge).toBeDisabled();
  await dialog.getByLabel("Booking code").fill("K7Q2");
  await dialog.getByLabel("Tip").fill("5");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await charge.click();
  expect(calls.at(-1)).toMatchObject({ action: "pay", method: "ROOM", bookingId: "b0000000-0000-4000-8000-000000000001", confirmBy: "CODE", code: "K7Q2", tip: 5 });
  const paid = page.getByRole("dialog", { name: "T7 is paid" });
  await expect(paid.getByRole("article", { name: /Receipt R20261207-00042/ })).toContainText("Charged to room");
});

test("a cashier without the room-charge right is not offered it", async ({ page }) => {
  await billPage(page, []);
  await page.getByRole("button", { name: "Bill and pay" }).click();
  const dialog = page.getByRole("dialog", { name: "Bill and pay · Table T7" });
  await expect(dialog.getByRole("button", { name: "Cash", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Charge to room" })).toHaveCount(0);
});

test("a bill split four ways is paid in cash, mobile money and card, and completes only when mobile money is approved", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  await billPage(page, calls);
  await page.getByRole("button", { name: "Bill and pay" }).click();
  const dialog = page.getByRole("dialog", { name: "Bill and pay · Table T7" });
  await dialog.getByRole("button", { name: "Split evenly" }).click();
  await expect(dialog.getByText("Split 4 ways · GH₵102.50 each")).toBeVisible();
  const payers = dialog.getByRole("list", { name: "Payers" });
  await expect(payers.getByRole("button", { name: "Guest 1 GH₵102.50" })).toContainText("Now");

  await dialog.getByLabel(/Cash received/).fill("110");
  await dialog.getByRole("button", { name: "Take GH₵102.50 cash" }).click();
  await expect(payers.getByRole("button", { name: "Guest 1 GH₵102.50" })).toContainText("GH₵110.00 given, GH₵7.50 change");
  await expect(payers.getByRole("button", { name: "Guest 1 GH₵102.50" })).toContainText("Paid");
  await expect(dialog.getByText("GH₵102.50 of GH₵410.00")).toBeVisible();
  // Once someone has paid, the split is fixed.
  await expect(dialog.getByRole("button", { name: "One bill" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "More payers" })).toBeDisabled();

  await dialog.getByRole("button", { name: "Mobile money" }).click();
  const send = dialog.getByRole("button", { name: "Send GH₵102.50 request" });
  await expect(send).toBeDisabled();
  await dialog.getByLabel("Payer's mobile number").fill("024 555 0182");
  await send.click();
  await expect(payers.getByRole("button", { name: "Guest 2 GH₵102.50" })).toContainText("Waiting for approval");
  await expect(dialog.getByText(/Waiting for Guest 2 to approve GH₵102.50 on 024 555 0182/)).toBeVisible();

  // The others can't pay while a request is out: it is settled first. It fails, and Guest 2 pays by card instead.
  await dialog.getByRole("button", { name: "It didn't go through" }).click();
  await expect(payers.getByRole("button", { name: "Guest 2 GH₵102.50" })).toContainText("Now");
  await dialog.getByRole("button", { name: "Card", exact: true }).click();
  await dialog.getByRole("button", { name: "Take GH₵102.50 by card" }).click();
  await expect(payers.getByRole("button", { name: "Guest 2 GH₵102.50" })).toContainText("Paid");

  await dialog.getByRole("button", { name: "Mobile money" }).click();
  await dialog.getByLabel("Payer's mobile number").fill("055 123 4567");
  await dialog.getByRole("button", { name: "Send GH₵102.50 request" }).click();
  // Guest 4 is not asked until Guest 3's request is settled; the sale has not been made.
  await expect(page.getByRole("dialog", { name: /is paid/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Customer approved" }).click();
  await dialog.getByRole("button", { name: "Cash", exact: true }).click();
  await dialog.getByLabel(/Cash received/).fill("110");
  await dialog.getByRole("button", { name: "Take GH₵102.50 cash" }).click();
  await expect(page.getByRole("dialog", { name: "T7 is paid" })).toBeVisible();
  expect(calls.filter((c) => c.action === "pay").map((c) => [c.payer, c.method])).toEqual([[1, "CASH"], [2, "MOBILE_MONEY"], [2, "CARD"], [3, "MOBILE_MONEY"], [4, "CASH"]]);
});

test("a bill split by item gives each guest their own lines, and a discount on the tab comes off the total", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  await billPage(page, calls, { manager: true });
  // A discount on the whole tab first: 10% of GH₵410.00.
  await page.getByRole("button", { name: "Discount", exact: true }).click();
  const discount = page.getByRole("dialog", { name: "Discount" });
  await discount.getByLabel("Percent off").fill("10");
  await discount.getByLabel("Reason").fill("Regular customers");
  await discount.getByRole("button", { name: "Apply discount" }).click();
  expect(calls.at(-1)).toEqual({ action: "discount", id: TAB_ID, kind: "PERCENT", value: 10, reason: "Regular customers" });
  await expect(page.getByLabel("Tab total")).toHaveText("GH₵369.00");

  await page.getByRole("button", { name: "Bill and pay" }).click();
  const dialog = page.getByRole("dialog", { name: "Bill and pay · Table T7" });
  await expect(dialog.getByText("Discount · Regular customers: −GH₵41.00")).toBeVisible();
  await dialog.getByRole("button", { name: "By item" }).click();
  await expect(dialog.getByLabel("Payer count")).toHaveText("2");
  await dialog.getByLabel("Who pays Club Beer 330 ml").selectOption("2");
  await dialog.getByLabel("Who pays Tonic water").selectOption("2");
  // Guest 2 has the beer and the tonic: GH₵130.00 of GH₵410.00, less the discount, is GH₵117.00.
  const payers = dialog.getByRole("list", { name: "Payers" });
  await expect(payers.getByRole("button", { name: "Guest 1 GH₵252.00" })).toBeVisible();
  await expect(payers.getByRole("button", { name: "Guest 2 GH₵117.00" })).toBeVisible();
});

test("a cashier is stopped over the discount limit on a tab", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  await billPage(page, calls);
  await page.getByRole("button", { name: "Discount", exact: true }).click();
  const discount = page.getByRole("dialog", { name: "Discount" });
  await discount.getByLabel("Percent off").fill("25");
  await discount.getByLabel("Reason").fill("Friend of the house");
  await expect(discount.getByRole("alert")).toContainText("needs a manager");
  await expect(discount.getByRole("button", { name: "Apply discount" })).toBeDisabled();
});

test("a mobile money payment prompts the customer's phone through Paystack, and the till completes the tab once the network approves", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  const state = await billPage(page, calls, { provider: true });
  await page.getByRole("button", { name: "Bill and pay" }).click();
  const dialog = page.getByRole("dialog", { name: "Bill and pay · Table T7" });
  await dialog.getByRole("button", { name: "Mobile money" }).click();
  await dialog.getByRole("button", { name: "Vodafone" }).click();
  await dialog.getByLabel("Payer's mobile number").fill("020 555 0182");
  await dialog.getByRole("button", { name: "Send GH₵410.00 request" }).click();
  expect(calls.at(-1)).toEqual({ action: "pay", id: TAB_ID, payer: 1, method: "MOBILE_MONEY", reference: "020 555 0182", network: "VODAFONE" });
  await expect(dialog.getByText("A prompt for GH₵410.00 has gone to 020 555 0182.")).toBeVisible();
  await expect(dialog.getByText("Please complete the authorisation on your phone")).toBeVisible();
  // The cashier is not asked to confirm anything: only to check, or to cancel the request.
  await expect(dialog.getByRole("button", { name: "Customer approved" })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Cancel request" })).toBeVisible();

  // The customer approves on their phone: the till finds out by itself.
  state.approved = true;
  await expect(page.getByRole("dialog", { name: "T7 is paid" })).toBeVisible({ timeout: 15_000 });
  expect(calls.some((c) => c.action === "check")).toBe(true);
});

test("a share paid by card goes to Paystack's checkout, and counts at once with its reference when it is paid", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  await billPage(page, calls, { paystack: true });
  await page.getByRole("button", { name: "Bill and pay" }).click();
  const dialog = page.getByRole("dialog", { name: "Bill and pay · Table T7" });
  await dialog.getByRole("button", { name: "Card", exact: true }).click();
  await expect(dialog.getByText("Card is paid on Paystack's checkout")).toBeVisible();
  await dialog.getByRole("button", { name: "Pay GH₵410.00 with Paystack" }).click();
  // Paystack says it was paid: the share is recorded against that reference, and the tab is done.
  await expect(page.getByRole("dialog", { name: "T7 is paid" })).toBeVisible({ timeout: 15_000 });
  expect(calls.at(-1)).toEqual({ action: "pay", id: TAB_ID, payer: 1, method: "CARD", reference: "POS-C" + "c".repeat(32) });
  expect(calls.some((c) => c.action === "check")).toBe(false);
});

test("a network that wants a voucher code asks for it, and a request can be cancelled", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  await billPage(page, calls, { provider: true, needsCode: true });
  await page.getByRole("button", { name: "Bill and pay" }).click();
  const dialog = page.getByRole("dialog", { name: "Bill and pay · Table T7" });
  await dialog.getByRole("button", { name: "Mobile money" }).click();
  await dialog.getByLabel("Payer's mobile number").fill("020 555 0182");
  await dialog.getByRole("button", { name: "Send GH₵410.00 request" }).click();
  await dialog.getByLabel("Voucher code").fill("123456");
  await dialog.getByRole("button", { name: "Send code" }).click();
  expect(calls.at(-1)).toEqual({ action: "otp", id: TAB_ID, paymentId: "p0", otp: "123456" });
  await expect(page.getByRole("dialog", { name: "T7 is paid" })).toBeVisible();
});

test("a request the customer won't approve is cancelled and they pay another way", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  await billPage(page, calls, { provider: true });
  await page.getByRole("button", { name: "Bill and pay" }).click();
  const dialog = page.getByRole("dialog", { name: "Bill and pay · Table T7" });
  await dialog.getByRole("button", { name: "Mobile money" }).click();
  await dialog.getByLabel("Payer's mobile number").fill("024 555 0182");
  await dialog.getByRole("button", { name: "Send GH₵410.00 request" }).click();
  await dialog.getByRole("button", { name: "Cancel request" }).click();
  expect(calls.at(-1)).toEqual({ action: "fail", id: TAB_ID, paymentId: "p0" });
  await expect(dialog.getByRole("button", { name: "Take GH₵410.00 by card" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Card", exact: true }).click();
  await dialog.getByRole("button", { name: "Take GH₵410.00 by card" }).click();
  await expect(page.getByRole("dialog", { name: "T7 is paid" })).toBeVisible();
});

// --- A manager takes over a shift left open -------------------------------------------------------------------------

test("a manager takes over a shift someone left open, without a count, and carries on; a cashier is not offered it", async ({ page }) => {
  const calls: Record<string, any>[] = [];
  let mine: any = null;
  const left = { ...OPEN_SHIFT, id: "s9", till: "Main Bar", cashier: "Mawuli Tetteh", openingFloat: 200, expectedCash: 320 };
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const body = route.request().method() === "POST" ? route.request().postDataJSON() : null;
    if (path === "me") return json(200, { userId: "u1", email: "m@example.invalid", name: "Grace Manager", permissions: ["POS_SELL", "POS_MANAGE"] });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/shift") return json(200, { shift: mine });
    if (path === "pos/cashiers") return json(200, []);
    if (path === "pos/tills") return json(200, [{ id: "t2", name: "Main Bar", active: true, openBy: "Mawuli Tetteh", openSince: "2026-12-06T16:00:00Z", lastClose: null, openShiftId: "s9" }]);
    if (path === "pos/shifts") return json(200, [left]);
    if (path === "pos/shift/take-over") {
      calls.push(body);
      mine = { ...OPEN_SHIFT, id: "s10", till: "Main Bar", cashier: "Grace Manager", openingFloat: 320, expectedCash: 320 };
      return json(200, { shift: mine });
    }
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  const gate = page.getByRole("dialog", { name: "Open a shift" });
  await gate.getByRole("button", { name: "Take over", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Take over Main Bar" });
  await expect(dialog).toContainText("Mawuli Tetteh's shift has been open since");
  await expect(dialog).toContainText("The drawer is not counted. The sales say it should hold GH₵320.00");
  await expect(dialog).toContainText("the difference is yours");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Take over this shift" }).click();
  expect(calls).toEqual([{ id: "s9" }]);
  // Now on the till, as the manager's own shift.
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText(/Main Bar/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Close shift" })).toBeVisible();
});

test("a cashier cannot take over someone else's shift", async ({ page }) => {
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return json(200, { userId: "u1", email: "k@example.invalid", name: "Kofi Cashier", permissions: ["POS_SELL"] });
    if (path === "pos/menu") return json(200, []);
    if (path === "pos/shift") return json(200, { shift: null });
    if (path === "pos/tills") return json(200, [{ id: "t2", name: "Main Bar", active: true, openBy: "Mawuli Tetteh", openSince: "2026-12-06T16:00:00Z", lastClose: null, openShiftId: "s9" }]);
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await page.goto("/#/pos");
  const gate = page.getByRole("dialog", { name: "Open a shift" });
  await expect(gate.getByText("Mawuli Tetteh")).toBeVisible();
  await expect(gate.getByRole("button", { name: "Take over" })).toHaveCount(0);
  await expect(gate.getByRole("button", { name: "Close or hand over" })).toHaveCount(0);
});
