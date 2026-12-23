// The till's offline files. The server is really shut down and the browser really closed,
// because a browser's "offline" switch does not reliably reach a service worker.
import { expect, test, chromium, type BrowserContext, type Page } from "@playwright/test";
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { writeServiceWorker } from "../scripts/sw.mjs";

const PORT = 4318;
const URL_ = `http://127.0.0.1:${PORT}`;
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };

test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

let work: string;
let site: string;
let profile: string;
let server: Server | undefined;
let till: BrowserContext | undefined;
/** When set, the host sends /index.html to / the way the real one does (a redirected response must still be served to a reload). */
let redirectIndex = false;

/** Serves a private copy of dist/, so a test can publish a new version into it. */
async function start() {
  server = createServer((req, res) => {
    let path = normalize(decodeURIComponent(new URL(req.url!, URL_).pathname));
    if (redirectIndex && path === "/index.html") return void res.writeHead(307, { location: "/" }).end();
    if (path.endsWith("/")) path += "index.html";
    try {
      const file = join(site, path);
      if (!statSync(file).isFile()) throw new Error();
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-cache" });
      res.end(readFileSync(file));
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server!.listen(PORT, "127.0.0.1", resolve));
}

async function stop() {
  if (!server) return;
  server.closeAllConnections();
  await new Promise((resolve) => server!.close(resolve));
  server = undefined;
}

async function openTill(): Promise<Page> {
  till = await chromium.launchPersistentContext(profile, { baseURL: URL_, serviceWorkers: "allow" });
  const page = await till.newPage();
  await page.goto("/#/pos");
  await page.waitForLoadState("load");
  return page;
}

async function closeTill() {
  await till?.close();
  till = undefined;
}

const cached = (page: Page) => page.evaluate(async () => (await navigator.serviceWorker.ready) && (await caches.keys()));

test.beforeEach(async () => {
  work = mkdtempSync(join(tmpdir(), "stockly-offline-"));
  site = join(work, "site");
  profile = join(work, "profile");
  cpSync("dist", site, { recursive: true });
  redirectIndex = false;
  await start();
});

test.afterEach(async () => {
  await closeTill();
  await stop();
  rmSync(work, { recursive: true, force: true });
});

test("an update replaces the till's files only when every one has arrived", async () => {
  let page = await openTill();
  const [before] = await cached(page);

  // Publish a new version with one file that doesn't match what the list expects.
  const entry = join(site, "remotes/pos/remoteEntry.js");
  appendFileSync(entry, "\n// next version\n");
  writeServiceWorker(site);
  const good = readFileSync(entry);
  writeFileSync(entry, "// half uploaded");
  const update = () =>
    page.evaluate(async () => {
      const registration = (await navigator.serviceWorker.getRegistration())!;
      await registration.update().catch(() => {});
      const next = registration.installing;
      if (next) await new Promise((done) => next.addEventListener("statechange", () => next.state !== "installing" && done(null)));
      return { waiting: !!registration.waiting, caches: await caches.keys() };
    });
  expect(await update()).toEqual({ waiting: false, caches: [before] });

  // The upload finishes: the new set downloads, but waits for the till to be closed.
  writeFileSync(entry, good);
  const done = await update();
  expect(done.waiting).toBe(true);
  expect(done.caches).toHaveLength(2);

  await closeTill();
  await stop();
  page = await openTill();
  await expect.poll(() => page.evaluate(() => caches.keys())).toHaveLength(1);
  expect(await page.evaluate(() => caches.keys())).not.toContain(before);
});

test("a waiting update is offered in the app, and one tap moves the till onto it", async () => {
  const page = await openTill();
  const [before] = await cached(page);

  appendFileSync(join(site, "remotes/pos/remoteEntry.js"), "\n// next version\n");
  writeServiceWorker(site);
  await page.evaluate(async () => {
    const registration = (await navigator.serviceWorker.getRegistration())!;
    await registration.update().catch(() => {});
  });

  // It waits, as before: nothing changes under a till that is in use until someone chooses to.
  const update = page.getByRole("button", { name: "Update now" });
  await expect(update).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => caches.keys())).toHaveLength(2);

  await update.click();
  const keys = () => page.evaluate(() => caches.keys()).catch(() => [] as string[]);
  await expect.poll(async () => (await keys()).length, { timeout: 30_000 }).toBe(1);
  expect(await keys()).not.toContain(before);
  await expect(update).toBeHidden();
});

test("a host that redirects /index.html to / still gives a page on an ordinary reload", async () => {
  redirectIndex = true;
  const page = await openTill();
  await cached(page);
  await page.reload();
  await expect(page.locator("#root")).not.toBeEmpty({ timeout: 20_000 });
});
