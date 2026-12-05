// The staff sign-in screens, with the BFF stood in for. The BFF itself is tested in services/bff-stock.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Without the offline cache, so every request to the stand-in is seen.
test.use({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });

async function standIn(page: Page) {
  let signedIn = false;
  await page.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.split("/").pop();
    const reply = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    const me = { userId: "1", email: "esi@example.invalid", name: "Esi Owusu", roles: ["HOTEL_KITCHEN"], permissions: [], departmentName: "Kitchen" };
    if (path === "sign-in") {
      const sent = route.request().postDataJSON() as { password: string };
      if (sent.password !== "right") return reply(401, { code: "BAD_CREDENTIALS", message: "Wrong email or password." });
      signedIn = true;
      return reply(200, me);
    }
    if (path === "sign-out") return (signedIn = false), reply(200, { signedOut: true });
    if (!signedIn) return reply(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "me") return reply(200, me);
    return reply(200, { rows: [{ sku: "KIT-RICE", name: "Rice", location: "Kitchen Store", onHand: 24, available: 24 }], more: false });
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

test("says so when there is no server", async ({ page }) => {
  await page.route("**/api/bff/**", (route) => route.abort());
  await page.goto("/#/server");
  await expect(page.getByText("The server couldn't be reached.")).toBeVisible();
});
