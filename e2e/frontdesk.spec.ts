// Frontdesk inside the suite, with the BFF stood in for. Its records are sample data kept in the page, dated around today.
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
const nav = (tab: Page, name: string) => tab.getByRole("navigation", { name: "Pages" }).getByRole("link", { name }).click();
const row = (tab: Page, text: string | RegExp) => tab.getByRole("row", { name: text });

test("Today shows who arrives and leaves, checks guests in and out, and says why a check-in can't be done", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/today");
  await expect(tab.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
  await expect(tab.getByText("Arriving today").first()).toBeVisible();
  // One has a room ready: in she goes. One has no room yet: refused, in words.
  await row(tab, /Abena Mensah/).getByRole("button", { name: "Check in" }).click();
  await expect(tab.getByRole("status")).toContainText("Abena Mensah is checked in.");
  await row(tab, /Kofi Owusu/).getByRole("button", { name: "Check in" }).click();
  await expect(tab.getByRole("alert")).toContainText("Give the booking a room before checking in.");
  // One awaits confirmation: confirm, then there is a check-in.
  await row(tab, /Kojo Ankrah/).getByRole("button", { name: "Confirm" }).click();
  await expect(row(tab, /Kojo Ankrah/).getByRole("button", { name: "Check in" })).toBeVisible();
  // Leaving: check out, and the room goes to be cleaned.
  await row(tab, /Efua Sarpong/).getByRole("button", { name: "Check out" }).click();
  await expect(tab.getByRole("status")).toContainText("Efua Sarpong is checked out. Room 102 is being cleaned.");
  await expect(row(tab, /Efua Sarpong/)).toHaveCount(0);
});

test("Frontdesk wears the suite's look in its own violet", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/bookings");
  const look = await tab.getByRole("link", { name: /New booking/ }).first().evaluate((el) => ({ background: getComputedStyle(el).backgroundColor, inRoot: !!el.closest('[data-app="frontdesk"]') }));
  expect(look).toEqual({ background: "rgb(105, 65, 198)", inRoot: true });
  expect((await new AxeBuilder({ page: tab }).analyze()).violations).toEqual([]);
});

test("the calendar lays each stay across its nights, a click opens it, and it moves by the week", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/calendar");
  await expect(tab.getByRole("heading", { name: "Calendar" })).toBeVisible();
  const bar = tab.getByRole("link", { name: /EH-1041, Kwame Asante/ });
  await expect(bar).toContainText("Kwame Asante");
  await expect(bar).toHaveAccessibleName(/Checked in/);
  await expect(tab.getByText("Presidential Suite")).toBeVisible();
  await expect(tab.getByText("No room yet").first()).toBeVisible();
  await tab.getByRole("button", { name: "Later" }).click();
  await tab.getByRole("button", { name: "Today" }).click();
  await bar.click();
  await expect(tab).toHaveURL(/#\/frontdesk\/bookings\/EH-1041$/);
  await expect(tab.getByRole("heading", { name: "EH-1041" })).toBeVisible();
});

test("bookings are found by search and by filters", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/bookings");
  await expect(row(tab, /EH-1041/)).toBeVisible();
  await tab.getByLabel("Search bookings").fill("yaw");
  await expect(row(tab, /Yaw Boateng/)).toBeVisible();
  await expect(row(tab, /EH-1041/)).toHaveCount(0);
  await tab.getByLabel("Search bookings").fill("");
  await tab.getByLabel("Status").selectOption("cancelled");
  await expect(row(tab, /Kojo Ankrah/).filter({ hasText: "Cancelled" })).toBeVisible();
  await expect(row(tab, /EH-1041/)).toHaveCount(0);
  await tab.getByLabel("Search bookings").fill("zzz");
  await expect(tab.getByText("No booking matches that")).toBeVisible();
});

test("a booking is made: the form says why not, shows what it comes to, and the new booking can be opened", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/bookings/new");
  await tab.getByLabel("Room type").selectOption("dlx");
  await expect(tab.getByText(/free for those dates/)).toBeVisible();
  // No name: refused in words.
  await tab.getByRole("button", { name: "Create booking" }).click();
  await expect(tab.getByRole("alert")).toHaveText("Enter the guest's name.");
  await tab.getByLabel("Full name").fill("Ato Quartey");
  await tab.getByLabel("Email").fill("ato.quartey@example.com");
  await tab.getByLabel("Breakfast").check();
  // One night of a Deluxe Suite at GH₵850, breakfast for two (GH₵120), tax added later.
  await expect(tab.getByRole("complementary", { name: "Summary" })).toContainText("GH₵970.00");
  await tab.getByRole("button", { name: "Create booking" }).click();
  await expect(tab.getByRole("heading", { name: /^EH-\d+$/ })).toBeVisible();
  await expect(tab.getByRole("status")).toContainText("is made.");
  await expect(tab.getByText("Ato Quartey").first()).toBeVisible();
  await nav(tab, "Bookings");
  await expect(row(tab, /Ato Quartey/)).toBeVisible();
});

test("a booking can be confirmed, given a room, checked in and out, and cancelled with a reason in a dialog that is drawn properly", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/bookings/EH-1048");
  await expect(tab.getByText("Awaiting confirmation").first()).toBeVisible();
  await tab.getByRole("button", { name: "Confirm booking" }).click();
  await expect(tab.getByRole("status")).toContainText("The booking is confirmed.");
  // 301 is occupied by a guest leaving today: it can be given, but the guest can't go in yet.
  await tab.getByLabel("Give a room").selectOption({ label: "Room 301 · floor 3 (occupied)" });
  await tab.getByRole("button", { name: "Give room" }).click();
  await tab.getByRole("button", { name: "Check in" }).click();
  await expect(tab.getByRole("alert")).toContainText("Room 301 is occupied. Give the guest another room.");
  await tab.getByLabel("Move to another room").selectOption({ label: "Room 302 · floor 3" });
  await tab.getByRole("button", { name: "Move" }).click();
  await tab.getByRole("button", { name: "Check in" }).click();
  await expect(tab.getByText("Checked in").first()).toBeVisible();
  await tab.getByRole("button", { name: "Check out" }).click();
  await expect(tab.getByText("Checked out").first()).toBeVisible();

  await tab.goto("/#/frontdesk/bookings/EH-1050");
  await tab.getByRole("button", { name: "Cancel booking" }).click();
  const dialog = tab.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const look = await dialog.evaluate((el) => ({ inRoot: !!el.closest('[data-app="frontdesk"]'), position: getComputedStyle(el.parentElement!).position }));
  expect(look).toEqual({ inRoot: true, position: "fixed" });
  await dialog.getByRole("button", { name: "Cancel booking" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Say why it is cancelled.");
  await dialog.getByLabel("Why is it cancelled?").fill("Flight cancelled");
  await dialog.getByRole("button", { name: "Cancel booking" }).click();
  await expect(tab.getByRole("status")).toContainText("The booking is cancelled.");
  await expect(tab.getByText("Flight cancelled")).toBeVisible();
});

test("guests are searched, opened and corrected", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/guests");
  await tab.getByLabel("Search guests").fill("kwame");
  await expect(row(tab, /Kwame Asante/)).toContainText("In the house");
  await tab.getByRole("link", { name: /Kwame Asante/ }).click();
  await expect(tab.getByRole("heading", { name: "Kwame Asante" })).toBeVisible();
  await tab.getByLabel("Phone").fill("024 999 0000");
  await tab.getByRole("button", { name: "Save" }).click();
  await expect(tab.getByRole("status")).toContainText("saved");
  await tab.getByLabel("Full name").fill(" ");
  await tab.getByRole("button", { name: "Save" }).click();
  await expect(tab.getByRole("alert")).toContainText("A guest needs a name.");
  await expect(tab.getByRole("row", { name: /EH-1041/ })).toBeVisible();
});

test("rooms show their state, change by hand, and an occupied one can't be", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/rooms");
  await expect(tab.getByRole("listitem", { name: "Room 201" })).toContainText("Kwame Asante");
  await expect(tab.getByLabel("Status of room 201")).toBeDisabled();
  await tab.getByLabel("Status of room 103").selectOption("available");
  await expect(tab.getByRole("status")).toContainText("Room 103 is available.");
  await tab.getByLabel("Room type").selectOption("pre");
  await expect(tab.getByRole("listitem", { name: /Room/ })).toHaveCount(1);
});

test("a stay without a room is given one from the assignments page", async ({ page: tab }) => {
  await serve(tab);
  await tab.goto("/#/frontdesk/assignments");
  await expect(tab.getByRole("heading", { name: "Needs a room" })).toBeVisible();
  await row(tab, /Kofi Owusu/).getByRole("combobox").selectOption({ index: 1 });
  await row(tab, /Kofi Owusu/).getByRole("button", { name: "Give" }).click();
  await expect(tab.getByRole("status")).toContainText("Kofi Owusu is given room");
});

test("Frontdesk has its own sign-in: signing in opens Today, a wrong password is said, and Keep me signed in is only asked for when ticked", async ({ page: tab }) => {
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
  await expect(tab.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
  expect(sent[0]).not.toHaveProperty("remember");
  expect(sent[1]).toMatchObject({ remember: true });
  // Signing out returns to Frontdesk's own sign-in.
  await tab.getByRole("button", { name: "Sign out" }).click();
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
  await tab.goto("/#/frontdesk/today");
  // Sent to Stockly (which, with no workspace open here, shows its own sign-in).
  await expect(tab).not.toHaveURL(/frontdesk/);

  const all = await tab.context().newPage();
  await serve(all, { ...ME, permissions: ["POS_SELL"], modules: ["STOCKLY", "POS", "TICKETING", "FRONTDESK"] });
  await all.goto("/#/frontdesk/today");
  await all.getByRole("button", { name: "Switch app" }).click();
  const apps = all.getByRole("navigation", { name: "Apps" });
  await expect(apps.getByRole("link")).toHaveText([/Stockly/, /POS/, /Tickets/, /Frontdesk/]);
  expect((await new AxeBuilder({ page: all }).include("nav[aria-label=Apps]").analyze()).violations).toEqual([]);
});
