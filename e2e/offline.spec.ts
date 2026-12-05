// The offline trial. The server is really shut down and the browser really closed,
// because a browser's "offline" switch does not reliably reach a service worker.
import { expect, test, chromium, type BrowserContext, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { createStandIn, type StandIn } from "../scripts/stand-in.mjs";
import { writeServiceWorker } from "../scripts/sw.mjs";

const PORT = 4318;
const URL_ = `http://127.0.0.1:${PORT}`;
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };

test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

let work: string;
let site: string;
let profile: string;
let api: StandIn;
let server: Server | undefined;
let till: BrowserContext | undefined;

/** Serves a private copy of dist/, so a test can publish a new version into it. */
async function start() {
  server = createServer((req, res) => {
    if (api.handle(req, res)) return;
    let path = normalize(decodeURIComponent(new URL(req.url!, URL_).pathname));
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
  await expect(page.getByRole("heading", { name: "Offline trial" })).toBeVisible();
  return page;
}

async function closeTill() {
  await till?.close();
  till = undefined;
}

const cached = (page: Page) => page.evaluate(async () => (await navigator.serviceWorker.ready) && (await caches.keys()));
const status = (page: Page) => page.getByRole("status");
const sales = (page: Page) => page.getByRole("list", { name: "Sales on this till" }).getByRole("listitem");

async function sell(page: Page, item: string) {
  await page.getByLabel("Item").selectOption(item);
  await page.getByRole("button", { name: "Record test sale" }).click();
}

test.beforeEach(async () => {
  work = mkdtempSync(join(tmpdir(), "stockly-offline-"));
  site = join(work, "site");
  profile = join(work, "profile");
  cpSync("dist", site, { recursive: true });
  api = createStandIn();
  await start();
});

test.afterEach(async () => {
  await closeTill();
  await stop();
  rmSync(work, { recursive: true, force: true });
});

test("a till restarts with no server, sells, and syncs each sale once", async () => {
  let page = await openTill();
  await cached(page);
  await sell(page, "Club Beer");
  // The status already reads "0 waiting" before the sale is saved, so wait for the sale itself.
  await expect(sales(page).filter({ hasText: "Sent" })).toHaveCount(1);
  await expect(status(page)).toContainText("Connected · 0 sales waiting");

  await closeTill();
  await stop();
  page = await openTill();
  await sell(page, "Bottled water");
  await sell(page, "Jollof rice");
  await expect(status(page)).toContainText("Offline · 2 sales waiting");
  await expect(sales(page)).toHaveCount(3);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/offline.png`, fullPage: true });

  // Stockly isn't cached: it says so, and POS is still there afterwards.
  await page.getByRole("button", { name: "Switch app" }).click();
  await page.getByRole("link", { name: /^Stockly/ }).click();
  await expect(page.getByRole("alert")).toContainText("Stockly couldn't be loaded");
  await page.getByRole("button", { name: "Switch app" }).click();
  await page.getByRole("link", { name: /^POS/ }).click();
  await expect(sales(page)).toHaveCount(3);

  // Closing the till again loses nothing.
  await closeTill();
  page = await openTill();
  await expect(sales(page).filter({ hasText: "Waiting to send" })).toHaveCount(2);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(api.sales.size).toBe(1);

  // The connection returns, and the first reply is lost on the way back.
  api.dropNextReply = true;
  await start();
  await expect(status(page)).toContainText("0 sales waiting", { timeout: 30_000 });
  await expect(sales(page).filter({ hasText: "Sent" })).toHaveCount(3);
  const received = [...api.sales.values()];
  expect(received.map((s) => s.item).sort()).toEqual(["Bottled water", "Club Beer", "Jollof rice"]);
  expect(new Set(received.map((s) => s.receiptNo)).size).toBe(3);
  for (const sale of received) expect(sale.receivedAt).toBeGreaterThanOrEqual(sale.soldAt);
});

test("two tabs on one till never share a receipt number or send a sale twice", async () => {
  const first = await openTill();
  const second = await till!.newPage();
  await second.goto("/#/pos");
  await Promise.all([sell(first, "Club Beer"), sell(second, "Bottled water"), sell(first, "Jollof rice"), sell(second, "Club Beer")]);
  await expect.poll(() => api.sales.size).toBe(4);
  expect(new Set([...api.sales.values()].map((s) => s.receiptNo)).size).toBe(4);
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
