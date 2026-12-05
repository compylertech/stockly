// The staff sign-in screens, with the BFF stood in for. The BFF itself is tested in services/bff-stock.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Without the offline cache, so every request to the stand-in is seen.
test.use({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });

async function standIn(page: Page, sent: { requestId: string; quantity: number }[] = [], permissions = ["INVENTORY_RECORD_USE"]) {
  let signedIn = false;
  let onHand = 24;
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").pop();
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const me = { userId: "1", email: "esi@example.invalid", name: "Esi Owusu", roles: ["HOTEL_KITCHEN"], permissions, departmentName: "Kitchen" };
    if (path === "sign-in") {
      const sent = route.request().postDataJSON() as { password: string };
      if (sent.password !== "right") return reply(401, { code: "BAD_CREDENTIALS", message: "Wrong email or password." });
      signedIn = true;
      return reply(200, me);
    }
    if (path === "sign-out") return (signedIn = false), reply(200, { signedOut: true });
    if (!signedIn) return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "me") return reply(200, me);
    if (path === "movements") {
      const recording = route.request().postDataJSON() as { requestId: string; quantity: number };
      sent.push(recording);
      // The first reply is lost on the way back.
      if (sent.length === 1) return route.abort();
      if (recording.quantity > onHand) return reply(409, { code: "INSUFFICIENT_STOCK", message: "Not enough stock" });
      onHand -= recording.quantity;
      return reply(200, { onHand, alreadyRecorded: false });
    }
    const row = { itemId: "i", locationId: "l", sku: "KIT-RICE", name: "Rice", location: "Kitchen Store", onHand, available: onHand };
    return reply(200, { rows: [row], more: false });
  });
}

test("sign in to the server from the workspace picker, see your stock, sign out", async ({ page }) => {
  await standIn(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in with a staff account" }).click();
  await expect(page.getByRole("heading", { name: "Sign in with your staff account." })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByLabel("Email").fill("esi@example.invalid");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText("Wrong email or password.");
  await expect(page.getByLabel("Password")).toHaveValue("");

  await page.getByLabel("Password").fill("right");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Esi Owusu" })).toBeVisible();
  await expect(page.getByRole("row", { name: /KIT-RICE/ })).toContainText("24");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Esi Owusu" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in with your staff account." })).toBeVisible();
});

test("record stock used, retrying safely after a lost reply", async ({ page }) => {
  const sent: { requestId: string; quantity: number }[] = [];
  await standIn(page, sent);
  await page.goto("/#/server");
  await page.getByLabel("Email").fill("esi@example.invalid");
  await page.getByLabel("Password").fill("right");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Record Rice at Kitchen Store" }).click();
  const dialog = page.getByRole("dialog");
  expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Record" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Enter a whole number of at least 1.");
  await dialog.getByLabel("Quantity").fill("3");
  await dialog.getByRole("button", { name: "Record" }).click();
  await expect(dialog.getByRole("alert")).toContainText("it won't be counted twice");
  await dialog.getByRole("button", { name: "Record" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "Recorded" })).toContainText("used 3 × Rice. 21 on hand.");
  await expect(page.getByRole("row", { name: /KIT-RICE/ })).toContainText("21");
  expect(sent).toHaveLength(2);
  expect(sent[1].requestId).toBe(sent[0].requestId);

  // A new form is a new submission.
  await page.getByRole("button", { name: "Record Rice at Kitchen Store" }).click();
  await dialog.getByLabel("Quantity").fill("100");
  await dialog.getByRole("button", { name: "Record" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Not enough stock");
  expect(sent[2].requestId).not.toBe(sent[0].requestId);
});

for (const [role, permissions, offered] of [
  ["a cook", ["INVENTORY_RECORD_USE"], ["Used"]],
  ["a store keeper", ["INVENTORY_RECORD_RECEIPT"], ["Received"]],
  ["a supervisor", ["INVENTORY_RECORD_USE", "INVENTORY_RECORD_RECEIPT"], ["Used", "Received"]],
  // The general movement permission alone no longer offers anything here.
  ["someone with neither", ["INVENTORY_MOVEMENT_WRITE"], []],
] as const)
  test(`${role} is offered only what they may record`, async ({ page }) => {
    await standIn(page, [], [...permissions]);
    await page.goto("/#/server");
    await page.getByLabel("Email").fill("esi@example.invalid");
    await page.getByLabel("Password").fill("right");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("row", { name: /KIT-RICE/ })).toBeVisible();
    const record = page.getByRole("button", { name: "Record Rice at Kitchen Store" });
    if (!offered.length) return expect(record).toHaveCount(0);
    await record.click();
    await expect(page.getByLabel("What happened").locator("option")).toHaveText([...offered]);
  });

test("says so when there is no server", async ({ page }) => {
  await page.route("**/api/bff/**", (route) => route.abort());
  await page.goto("/#/server");
  await expect(page.getByText("The server couldn't be reached.")).toBeVisible();
});
