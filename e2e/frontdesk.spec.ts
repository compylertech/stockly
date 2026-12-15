// Frontdesk inside the suite, with the BFF stood in for. The screens are the prototype's own, on its sample data.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });

const ME = { userId: "u1", email: "esi@elysium.example", name: "Esi Owusu", roles: ["ADMIN"], permissions: [], modules: ["STOCKLY", "POS", "FRONTDESK"], organisation: "Elysium Hotel" };

async function serve(tab: Page, me: object = ME) {
  await tab.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return json(200, me);
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
}
const side = (tab: Page) => tab.locator("aside");

test("the dashboard is the prototype's, in the suite's teal, for the person signed in", async ({ page: tab }, info) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  await expect(tab.getByRole("heading", { name: "ESP Hotel Dashboard" })).toBeVisible();
  await expect(tab.getByText("Welcome Esi! 👋")).toBeVisible();
  await expect(tab.getByText("Total Bookings Today")).toBeVisible();
  await expect(tab.getByText("Room Availability")).toBeVisible();
  // The person, not the prototype's made-up one; and only the screens that are here.
  await expect(side(tab)).toContainText("Esi Owusu");
  await expect(side(tab)).not.toContainText("Pearl");
  await expect(side(tab).getByRole("link", { name: "Housekeeping" })).toHaveCount(0);
  const look = await side(tab).getByRole("link", { name: "Dashboard" }).evaluate((el) => ({ background: getComputedStyle(el).backgroundColor, inRoot: !!el.closest('[data-app="frontdesk"]') }));
  expect(look).toEqual({ background: "rgb(15, 110, 110)", inRoot: true });
  await expect(tab.locator(".recharts-pie-sector").first()).toBeVisible();
  await tab.waitForTimeout(1500);
  await tab.screenshot({ path: info.outputPath("dashboard.png"), fullPage: false });
});

test("each screen of the sidebar opens, and a booking and a guest open from their lists", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  for (const [name, url] of [
    ["Front Desk", /#\/frontdesk\/front-desk$/],
    ["Bookings", /#\/frontdesk\/bookings$/],
    ["Guests", /#\/frontdesk\/guests$/],
    ["Room Status and Availability", /#\/frontdesk\/room-status$/],
    ["Room Assignments", /#\/frontdesk\/room-assignments$/],
  ] as const) {
    await side(tab).getByRole("link", { name }).click();
    await expect(tab).toHaveURL(url);
    await expect(tab.locator("main, [data-app=frontdesk]").first()).toBeVisible();
  }
  await side(tab).getByRole("link", { name: "Bookings" }).click();
  await tab.locator("tbody tr").first().locator("td").nth(1).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/booking\//);
  await tab.goBack();
  await side(tab).getByRole("link", { name: "Guests" }).click();
  await tab.locator("tbody tr").first().locator("td").nth(1).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/guest\//);
});

test("the user menu and a select are drawn inside the app, with its styles", async ({ page: tab }, info) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/guests");
  await tab.getByRole("button", { name: /Esi Owusu/ }).click();
  const logout = tab.getByRole("menuitem", { name: "Logout" });
  await expect(logout).toBeVisible();
  expect(await logout.evaluate((el) => ({ inRoot: !!el.closest('[data-app="frontdesk"]'), height: el.getBoundingClientRect().height }))).toMatchObject({ inRoot: true });
  expect((await logout.boundingBox())!.height).toBeLessThan(50);
  await tab.screenshot({ path: info.outputPath("menu.png") });
  await tab.keyboard.press("Escape");
  await side(tab).screenshot({ path: info.outputPath("sidebar.png") });
});

test("the Schedule card's day strip, from the suite's own component, picks a day and moves by the week and the month", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  const strip = (d: string) => tab.getByRole("button", { name: new RegExp(`^\\w{3}\\s*${d}$`) });
  await expect(tab.getByText("January 2025")).toBeVisible();
  await expect(strip("27")).toHaveAttribute("aria-pressed", "true");
  await strip("25").click();
  await expect(strip("25")).toHaveAttribute("aria-pressed", "true");
  await tab.getByRole("button", { name: "Next week" }).click();
  await expect(strip("29")).toBeVisible();
  await tab.getByRole("button", { name: "Next month" }).click();
  await expect(tab.getByText("February 2025")).toBeVisible();
});

test("the Front Desk calendar lays each stay across its nights, narrows to a chosen day, and moves by the month", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/front-desk");
  const now = new Date();
  await expect(tab.getByRole("button", { name: "Previous year" })).toBeVisible();
  await expect(tab.getByText(String(now.getFullYear()), { exact: true })).toBeVisible();
  await expect(tab.getByText("Samantha Evans").first()).toBeVisible();
  const all = await tab.getByText("Samantha Evans").count();
  // Choosing a day shows only the stays that include it; choosing it again shows all.
  await tab.getByRole("columnheader", { name: /02/ }).click();
  await expect.poll(() => tab.getByText("Samantha Evans").count()).toBeLessThan(all);
  await tab.getByRole("columnheader", { name: /02/ }).click();
  await expect.poll(() => tab.getByText("Samantha Evans").count()).toBe(all);
  // Another month has none of the sample stays.
  await tab.getByRole("button", { name: "Next month" }).click();
  await expect(tab.getByText("Samantha Evans")).toHaveCount(0);
  await expect(tab.getByRole("button", { name: "Add a stay to Room 001 on 1", exact: true })).toBeVisible();
});

test("the revenue bars are drawn", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  await expect(tab.locator(".recharts-bar-rectangle").first()).toBeVisible();
  expect(await tab.locator(".recharts-bar-rectangle").count()).toBe(12);
});

test("the dashboard's rings are drawn", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  await expect(tab.locator(".recharts-pie-sector").first()).toBeVisible();
  expect(await tab.locator(".recharts-pie").count()).toBe(4);
});

test("Add New Booking opens the booking form", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  await tab.getByRole("button", { name: "Add New Booking" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/add-new-booking$/);
});

test("Frontdesk has its own sign-in: signing in opens the dashboard, a wrong password is said, and Keep me signed in is only asked for when ticked", async ({ page: tab }) => {
  const sent: Record<string, any>[] = [];
  let signedIn = false;
  await tab.route("**/api/bff/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/bff/", "");
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "me") return signedIn ? json(200, ME) : json(401, { code: "SIGNED_OUT", message: "Sign in to continue." });
    if (path === "sign-in") {
      const body = route.request().postDataJSON();
      sent.push(body);
      if (body.password !== "right") return json(401, { code: "BAD_CREDENTIALS", message: "Wrong email or password." });
      return (signedIn = true), json(200, ME);
    }
    if (path === "sign-out") return (signedIn = false), json(200, { signedOut: true });
    if (path === "forgot") return sent.push({ forgot: route.request().postDataJSON() }), json(200, { sent: true });
    return json(404, { code: "NOT_FOUND", message: "No such address." });
  });
  await tab.goto("/#/frontdesk");
  await expect(tab.getByRole("heading", { name: "Sign in to Frontdesk." })).toBeVisible();
  await expect(tab.getByRole("complementary", { name: "About Frontdesk" })).toContainText("Every guest,");
  expect((await new AxeBuilder({ page: tab }).analyze()).violations).toEqual([]);
  await tab.getByLabel("Email or username").fill("esi@elysium.example");
  await tab.getByLabel("Password").fill("nope");
  await tab.getByRole("button", { name: "Sign in" }).click();
  await expect(tab.getByRole("alert")).toHaveText("Wrong email or password.");
  await tab.getByLabel("Password").fill("right");
  await tab.getByLabel("Keep me signed in on this device").check();
  await tab.getByRole("button", { name: "Sign in" }).click();
  await expect(tab.getByRole("heading", { name: "ESP Hotel Dashboard" })).toBeVisible();
  expect(sent[0]).not.toHaveProperty("remember");
  expect(sent[1]).toMatchObject({ remember: true });
  // Signing out returns to Frontdesk's own sign-in.
  await tab.getByRole("button", { name: /Esi Owusu/ }).click();
  await tab.getByRole("menuitem", { name: "Logout" }).click();
  await expect(tab.getByRole("heading", { name: "Sign in to Frontdesk." })).toBeVisible();
  // Forgot password is its own page here, and asks the suite to email the link.
  await tab.getByRole("link", { name: "Forgot password?" }).click();
  await expect(tab.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  await tab.getByLabel("Email").fill("esi@elysium.example");
  await tab.getByRole("button", { name: "Send reset link" }).click();
  await expect(tab.getByRole("heading", { name: "Link on its way." })).toBeVisible();
  expect(sent.at(-1)).toEqual({ forgot: { email: "esi@elysium.example" } });
});

test("an organisation without Frontdesk is taken to the app it has, and one with all of them offers each from the switcher", async ({ page: tab }) => {
  await serve(tab, { ...ME, modules: ["STOCKLY", "POS"], permissions: ["POS_SELL"] });
  await tab.goto("/#/frontdesk");
  // Sent to Stockly (which, with no workspace open here, shows its own sign-in).
  await expect(tab).not.toHaveURL(/frontdesk/);

  const all = await tab.context().newPage();
  await serve(all, { ...ME, permissions: ["POS_SELL"], modules: ["STOCKLY", "POS", "TICKETING", "FRONTDESK"] });
  await all.goto("/#/frontdesk");
  await all.getByRole("button", { name: "Switch app" }).click();
  const apps = all.getByRole("navigation", { name: "Apps" });
  await expect(apps.getByRole("link")).toHaveText([/Stockly/, /POS/, /Tickets/, /Frontdesk/]);
  expect((await new AxeBuilder({ page: all }).include("nav[aria-label=Apps]").analyze()).violations).toEqual([]);
});

test("loyalty programs, revenue, payments and reports open from the sidebar, and a program and a new program open from the list", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk");
  for (const [name, url] of [
    ["Loyalty Programs", /#\/frontdesk\/loyalty-programs$/],
    ["Revenue Overview", /#\/frontdesk\/revenue-overview$/],
    ["Payments & Invoices", /#\/frontdesk\/payments-invoices$/],
    ["Reports", /#\/frontdesk\/reports$/],
  ] as const) {
    await side(tab).getByRole("link", { name }).click();
    await expect(tab).toHaveURL(url);
    await expect(tab.locator("main").first()).toBeVisible();
  }
  await side(tab).getByRole("link", { name: "Loyalty Programs" }).click();
  await tab.locator("tbody tr").first().locator("span.cursor-pointer").first().click();
  await expect(tab).toHaveURL(/#\/frontdesk\/loyalty-program\//);
  await tab.goBack();
  await tab.getByRole("button", { name: "Add New Program" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/add-new-program$/);
});

test("a room opens its details, and Add New Room opens the form", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/room-status");
  await tab.getByText("Suite 101").first().click();
  await expect(tab).toHaveURL(/#\/frontdesk\/room\//);
  await tab.goBack();
  await tab.getByRole("button", { name: "Add New Room" }).click();
  await expect(tab).toHaveURL(/#\/frontdesk\/add-new-room$/);
});

test("every status pill is the same size on every Frontdesk screen", async ({ page: tab }) => {
  await serve(tab);
  const sizes = new Set<string>();
  for (const url of ["bookings", "guests", "room-status", "loyalty-programs", "payments-invoices", "reports", ""]) {
    await tab.goto(`/#/frontdesk/${url}`);
    await expect(tab.locator("main").first()).toBeVisible();
    const found = await tab.evaluate(() =>
      [...document.querySelectorAll('[data-app="frontdesk"] [class*="rounded-[6px]"]')]
        .filter((e) => String(e.className).includes("inline-flex") && String(e.className).includes("border") && (e.textContent || "").trim())
        .map((e) => { const c = getComputedStyle(e); return `${Math.round(e.getBoundingClientRect().height)}h ${c.fontSize} ${c.paddingLeft}/${c.paddingTop} ${c.borderTopLeftRadius}`; }),
    );
    found.forEach((f) => sizes.add(f));
  }
  expect([...sizes]).toEqual(["22h 12px 8px/2px 6px"]);
});
