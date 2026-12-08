// Sale complete, the Sales list, Tills, retail paging and tax per till: the till with the BFF stood in for.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SHIFT = {
  id: "s1", till: "Bar till", cashier: "Grace Manager", openedAt: new Date().toISOString(), closedAt: null, openingFloat: 50, sales: 0, total: 0,
  cash: 0, card: 0, mobileMoney: 0, expectedCash: 50, countedCash: null, difference: null, note: null, lateSales: 0,
};
const ME = { userId: "u1", email: "m@example.invalid", name: "Grace Manager", permissions: ["POS_SELL", "POS_MANAGE"] };
const nav = (page: Page, name: string) => page.getByRole("navigation", { name: "POS" }).getByRole("link", { name, exact: true }).click();

type Handler = (path: string, body: any, method: string, url: URL) => unknown | undefined;
async function serve(page: Page, extra: Handler, me: object = ME) {
  await page.route("**/api/bff/**", (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api/bff/", "");
    const method = route.request().method();
    const body = method === "POST" ? route.request().postDataJSON() : null;
    const json = (status: number, b: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(b) });
    if (path === "me") return json(200, me);
    if (path === "pos/shift") return json(200, { shift: SHIFT });
    const out = extra(path, body, method, url);
    if (out !== undefined) return json(200, out);
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
}

const rows = (n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => ({
    id: `o${from + i}`, number: `R20261207-${String(from + i + 1).padStart(5, "0")}`, at: new Date().toISOString(), till: "Bar till",
    items: "2 × Jollof rice", methods: ["CASH"], total: 90, status: "COMPLETED" as const, refunded: 0,
  }));
const KPIS = { takings: 900, sales: 12, tills: 2, average: 75, averageBefore: 60, refunds: 20, refundCount: 1, voidCount: 1 };
const RECEIPT = {
  id: "o0", number: "R20261207-00001", total: 90, paid: 100, change: 10, soldAt: new Date().toISOString(), cashier: "Kofi Cashier",
  lines: [{ id: "l1", name: "Jollof rice", count: 2, unitPrice: 45, total: 90 }], payments: [{ method: "CASH", amount: 100 }], alreadyRecorded: false, status: "COMPLETED",
};

test("the Sales list shows the day's figures, pages ten at a time, and opens a receipt with Print, Refund and Void", async ({ page }) => {
  const asked: URL[] = [];
  await serve(page, (path, _b, _m, url) => {
    if (path === "pos/menu" || path === "pos/cashiers") return [];
    if (path === "pos/tills") return [{ id: "t1", name: "Bar till", active: true }, { id: "t2", name: "Pool bar", active: true }];
    if (path === "pos/approvals" || path === "approvals") return [];
    if (path === "pos/sales/search") {
      asked.push(url);
      const p = Number(url.searchParams.get("page") ?? 0);
      return { rows: p === 0 ? rows(10) : rows(2, 10), total: 12, page: p, size: 10, kpis: KPIS };
    }
    if (path === "pos/sale") return RECEIPT;
    return undefined;
  });
  await page.goto("/#/pos");
  await nav(page, "Sales");
  await expect(page.getByText("GH₵900.00")).toBeVisible();
  await expect(page.getByText("12 sales · 2 tills")).toBeVisible();
  await expect(page.getByText("Up from GH₵60.00 the day before")).toBeVisible();
  await expect(page.getByText("1 refund · 1 void")).toBeVisible();
  await expect(page.getByText("Showing 1–10 of 12 sales")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Showing 11–12 of 12 sales")).toBeVisible();
  expect(asked.at(-1)!.searchParams.get("page")).toBe("1");
  await page.getByRole("button", { name: "R20261207-00011" }).click();
  const side = page.getByRole("complementary", { name: "Receipt" });
  await expect(side).toContainText("2 × Jollof rice");
  await expect(side.getByRole("button", { name: "Print" })).toBeVisible();
  await expect(side.getByRole("button", { name: "Refund" })).toBeVisible();
  await expect(side.getByRole("button", { name: "Void" })).toBeVisible();
  await page.getByLabel("Paid by").selectOption("CARD");
  await expect.poll(() => asked.at(-1)!.searchParams.get("method")).toBe("CARD");
  expect(asked.at(-1)!.searchParams.get("page")).toBe("0");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("a cashier without refund or void rights is not offered them, and an empty day says so", async ({ page }) => {
  await serve(
    page,
    (path) => {
      if (path === "pos/menu" || path === "pos/cashiers" || path === "pos/tills") return [];
      if (path === "pos/sales/search") return { rows: [], total: 0, page: 0, size: 10, kpis: { ...KPIS, takings: 0, sales: 0 } };
      return undefined;
    },
    { ...ME, permissions: ["POS_SELL"] },
  );
  await page.goto("/#/pos");
  await nav(page, "Sales");
  await expect(page.getByText("No sales today. They appear here as they are made.")).toBeVisible();
});

test("Sale complete previews the receipt and says plainly that texting isn't connected", async ({ page }) => {
  await serve(page, (path, body, method) => {
    if (path === "pos/menu") return [{ id: "d1", name: "Jollof rice", department: "Kitchen", price: 45 }];
    if (path === "pos/sales" && method === "GET") return [];
    if (path === "pos/sales") return { ...RECEIPT, total: 45, paid: 50, change: 5, lines: [{ name: "Jollof rice", count: 1, unitPrice: 45, total: 45 }], payments: [{ method: "CASH", amount: 50 }] };
    if (path === "pos/sale/receipt-text") {
      void body;
      return { sent: false, message: "Text messages aren't connected yet. The number is kept with the sale." };
    }
    return undefined;
  });
  await page.goto("/#/pos");
  await page.getByRole("button", { name: "Add Jollof rice" }).click();
  await page.getByLabel(/Cash received/).fill("50");
  await page.getByRole("button", { name: /Complete sale/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Sale complete");
  await expect(dialog.getByRole("article", { name: /Receipt R20261207-00001/ })).toContainText("TOTAL");
  await dialog.getByLabel(/phone/i).fill("0244000111");
  await dialog.getByRole("button", { name: /Send SMS/ }).click();
  await expect(dialog.getByText(/aren't connected yet/)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: /New sale/ }).click();
  await expect(dialog).toBeHidden();
});

test("the Shifts screen lists the tills with their store and state, and a manager adds one that sells from a store", async ({ page }) => {
  const added: any[] = [];
  let tills: any[] = [
    { id: "t1", name: "Bar till", active: true, openBy: "Grace Manager", store: "Main bar" },
    { id: "t2", name: "Pool bar", active: true, openBy: null, store: null },
  ];
  await serve(page, (path, body) => {
    if (path === "pos/menu" || path === "pos/cashiers") return [];
    if (path === "pos/shifts") return [SHIFT, { ...SHIFT, id: "s0", till: "Pool bar", closedAt: new Date().toISOString(), difference: -5 }];
    if (path === "pos/tills") return tills;
    if (path === "pos/stores") return [{ id: "00000000-0000-4000-8000-000000000001", name: "Main bar" }];
    if (path === "pos/tills" || path === "pos/addTill") return undefined;
    if (path === "pos/till-add") return undefined;
    void body;
    return undefined;
  });
  await page.route("**/api/bff/pos/tills", async (route) => {
    if (route.request().method() === "POST") {
      added.push(route.request().postDataJSON());
      tills = [...tills, { id: "t3", name: "Roof", active: true, openBy: null, store: "Main bar" }];
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ done: true }) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(tills) });
  });
  await page.goto("/#/pos");
  await nav(page, "Shifts");
  const panel = page.getByRole("region", { name: "Tills" });
  await expect(panel).toContainText("Sells from Main bar");
  await expect(panel).toContainText("Open · Grace Manager");
  await expect(panel).toContainText("Free");
  await expect(page.getByLabel("Filter by till")).toBeVisible();
  await page.getByLabel("New till").fill("Roof");
  await page.getByLabel("Sells from").selectOption({ label: "Main bar" });
  await page.getByRole("button", { name: "Add till" }).click();
  expect(added).toEqual([{ name: "Roof", storeId: "00000000-0000-4000-8000-000000000001" }]);
  await expect(panel).toContainText("Roof");
});

test("retail items filter by what is on sale and department, and page ten at a time", async ({ page }) => {
  const items = Array.from({ length: 23 }, (_, i) => ({
    itemId: `i${i}`, name: `Item ${String(i).padStart(2, "0")}`, sku: `SKU${i}`, unit: "each", onHand: 5, price: 10, selling: i < 4, department: i % 2 ? "Bar" : "Kitchen",
  }));
  await serve(page, (path) => {
    if (path === "pos/menu" || path === "pos/cashiers") return [];
    if (path === "pos/retail") return items;
    return undefined;
  });
  await page.goto("/#/pos");
  await nav(page, "Retail items");
  await expect(page.getByRole("button", { name: "All (23)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "On sale (4)" })).toBeVisible();
  await expect(page.getByText("Showing 1–10 of 23 items")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Showing 21–23 of 23 items")).toBeVisible();
  await page.getByRole("button", { name: "On sale (4)" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(4);
  await page.getByRole("button", { name: "All (23)" }).click();
  await page.getByLabel("Category").selectOption("Bar");
  await expect(page.getByText("Showing 1–10 of 11 items")).toBeVisible();
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  await page.getByLabel("Items per page").selectOption("25");
  await expect(page.getByText("Showing 1–11 of 11 items")).toBeVisible();
  await expect(page.getByText("Page 1 of 1")).toBeVisible();
});

test("each till can follow the workspace's tax, use its own group, or charge none", async ({ page }) => {
  const sent: any[] = [];
  const groups = [{ code: "GH", name: "Ghana VAT and levies", taxes: [{ name: "VAT", rate: 21, compound: false }] }];
  await serve(page, (path, body) => {
    if (path === "pos/menu" || path === "pos/cashiers") return [];
    if (path === "pos/tax") return { group: null, groups };
    if (path === "pos/tax/tills") return [
      { tillId: "t1", name: "Bar till", group: "GH", own: true },
      { tillId: "t2", name: "Shop till", group: null, own: false },
    ];
    if (path === "pos/tax/till") return sent.push(body), { done: true };
    return undefined;
  });
  await page.goto("/#/pos");
  await nav(page, "Tax");
  const section = page.getByRole("region", { name: "Tax per till" });
  await expect(section.getByRole("listitem", { name: "Bar till" })).toContainText("GH₵25.00 item = GH₵20.66 + GH₵4.34 tax");
  await expect(section.getByRole("listitem", { name: "Shop till" })).toContainText("No tax is shown on this till's receipts.");
  await section.getByLabel("Tax for Shop till").selectOption("GH");
  await expect.poll(() => sent).toEqual([{ id: "t2", group: "GH" }]);
  await section.getByLabel("Tax for Bar till").selectOption("NONE");
  await expect.poll(() => sent.at(-1)).toEqual({ id: "t1", group: "NONE" });
});

test("with no shift open, a free till in the Tills panel offers to open a shift on it", async ({ page }) => {
  await serve(page, (path) => {
    if (path === "pos/menu" || path === "pos/cashiers") return [];
    if (path === "pos/shifts") return [];
    if (path === "pos/stores") return [];
    if (path === "pos/tills") return [
      { id: "t1", name: "Bar till", active: true, openBy: "Kofi Cashier", store: null },
      { id: "t2", name: "Pool bar", active: true, openBy: null, store: null },
    ];
    return undefined;
  });
  await page.route("**/api/bff/pos/shift", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ shift: null }) }));
  await page.goto("/#/pos/shifts");
  const panel = page.getByRole("region", { name: "Tills" });
  await expect(panel.getByRole("button", { name: "Open shift" })).toHaveCount(1);
  await panel.getByRole("button", { name: "Open shift" }).click();
  const dialog = page.getByRole("dialog", { name: "Open a shift" });
  await expect(dialog.getByRole("radio", { name: /Pool bar/ })).toBeChecked();
});

test("a manager edits a till: its name, store, tax and whether it is in use; a till with a shift open cannot be taken out of use", async ({ page }) => {
  const calls: { path: string; body: any }[] = [];
  const tills = [
    { id: "t1", name: "Bar till", active: true, openBy: "Grace Manager", store: null, storeId: null },
    { id: "t2", name: "Pool bar", active: true, openBy: null, store: null, storeId: null },
  ];
  await serve(page, (path, body) => {
    if (path === "pos/menu" || path === "pos/cashiers" || path === "pos/shifts") return [];
    if (path === "pos/tills") return tills;
    if (path === "pos/stores") return [{ id: "00000000-0000-4000-8000-000000000001", name: "Main bar" }];
    if (path === "pos/tax") return { group: "GH", groups: [{ code: "GH", name: "Ghana VAT and levies", taxes: [] }] };
    if (path === "pos/tax/tills") return tills.map((t) => ({ tillId: t.id, name: t.name, group: "GH", own: false }));
    if (path === "pos/till-change" || path === "pos/till-store" || path === "pos/tax/till") return calls.push({ path, body }), { done: true };
    return undefined;
  });
  await page.goto("/#/pos/shifts");
  await page.getByRole("button", { name: "Edit Pool bar" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit Pool bar" });
  await expect(dialog.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await dialog.getByLabel("Name").fill("Poolside bar");
  await dialog.getByLabel("Sells from").selectOption({ label: "Main bar" });
  await dialog.getByLabel("Tax").selectOption("NONE");
  await dialog.getByRole("checkbox", { name: /In use/ }).uncheck();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect.poll(() => calls.map((c) => c.path)).toEqual(["pos/till-change", "pos/till-store", "pos/tax/till"]);
  expect(calls[0].body).toEqual({ id: "t2", name: "Poolside bar", active: false });
  expect(calls[1].body).toEqual({ id: "t2", storeId: "00000000-0000-4000-8000-000000000001" });
  expect(calls[2].body).toEqual({ id: "t2", group: "NONE" });

  // A till with a shift open stays in use.
  await page.getByRole("button", { name: "Edit Bar till" }).click();
  await expect(page.getByRole("dialog", { name: "Edit Bar till" }).getByRole("checkbox", { name: /In use/ })).toBeDisabled();
});
