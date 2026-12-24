// Role walkthrough: every sample user opens every page they are allowed,
// is turned away from the rest, and never sees an action they can't perform.
import { expect, test } from "@playwright/test";
import { PERMISSIONS, pageAccess, roleOf, type Page as AppPage, type Permission } from "../apps/stockly/src/lib/domain";
import { DEMO_WORKSPACES, buildWorkspace } from "../apps/stockly/src/templates";

test.use({ viewport: { width: 1440, height: 900 } });

const PAGES: AppPage[] = ["dashboard", "stock", "recipes", "reusables", "checklists", "assets", "counts", "approvals", "reports", "settings"];

/** Controls that must only appear for a role holding the permission. */
const CONTROLS: [AppPage, RegExp, Permission][] = [
  ["stock", /^Add Stock Item$/, "catalogue.manage"],
  ["recipes", /^New recipe$/, "catalogue.manage"],
  ["recipes", /^(Activate|Pause)$/, "approval.decide"],
  ["reusables", /^Create type$/, "reusable.receive"],
  ["checklists", /^Add (room|zone)$/, "space.manage"],
  ["checklists", /^Resolve$/, "issue.manage"],
  ["assets", /^Register equipment$/, "asset.manage"],
  ["assets", /^Retire /, "asset.manage"],
  ["settings", /^Add staff$/, "settings.manage"],
];

for (const ref of DEMO_WORKSPACES) {
  const sample = buildWorkspace(ref);
  for (const user of sample.users) {
    const access = pageAccess(sample, user);
    const perms = roleOf(sample, user.role).perms;
    expect(perms.every((p) => p in PERMISSIONS)).toBe(true);

    test(`${ref.short} ${user.name} (${roleOf(sample, user.role).label})`, async ({ page }) => {
      const problems: string[] = [];
      page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
      page.on("pageerror", (e) => problems.push(e.message));
      await page.goto("/");
      await page.getByRole("button", { name: new RegExp(ref.name) }).click();
      await page.locator("label", { hasText: user.name }).click();
      await page.getByRole("button", { name: "Continue" }).click();
      await expect(page.locator("aside nav a").first()).toBeVisible();

      for (const name of PAGES) {
        await page.goto(`/#/app/${name}`);
        await expect(page).toHaveURL(new RegExp(`#/app/${access[name] ? name : "dashboard"}$`));
        await expect(page.locator("main")).toBeVisible();
        if (!access[name]) continue;
        if (name === "settings") await page.getByRole("tab", { name: /^Team/ }).click();
        for (const [at, label, perm] of CONTROLS) {
          if (at === name && !perms.includes(perm)) await expect(page.locator("main").getByRole("button", { name: label }), `${perm} on ${name}`).toHaveCount(0);
        }
      }
      expect(problems).toEqual([]);
    });
  }
}
