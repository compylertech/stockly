// Generated into dist/sw.js by scripts/sw.mjs.
const VERSION = "__VERSION__";
/** [path, sha256] of every file in this version. */
const FILES = ["__FILES__"];
const CACHE = "suite-" + VERSION;

const urlOf = (path) => new URL(path, self.registration.scope).href;
const WANTED = new Set(FILES.map(([path]) => urlOf(path)));

const digest = async (response) => {
  const hash = await crypto.subtle.digest("SHA-256", await response.arrayBuffer());
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
};

// A page that came by way of a redirect (the host sends /index.html to /) cannot be handed to a navigation: the browser refuses it and the
// tab shows "This site can't be reached" on an ordinary reload, while a hard reload, which skips this worker, works. Keep a plain copy instead.
const plain = async (response) =>
  response.redirected ? new Response(await response.blob(), { status: response.status, statusText: response.statusText, headers: response.headers }) : response;

// All or nothing: a missing file, or one from a different build, fails the whole
// install and the previous version carries on.
async function install() {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(
      FILES.map(async ([path, hash]) => {
        const response = await fetch(urlOf(path), { cache: "reload" });
        if (!response.ok || (await digest(response.clone())) !== hash) throw new Error("Incomplete update: " + path);
        await cache.put(urlOf(path), await plain(response));
      }),
    );
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

// No skipWaiting of its own accord: a new version waits, so a running till never mixes files from two builds. It takes over once every open
// tab has closed, or sooner when a person asks for it: the shell's "Update ready" bar sends this message when they choose to reload.
self.addEventListener("install", (event) => event.waitUntil(install()));
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") void self.skipWaiting();
});

self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith("suite-") && name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  let key = url.href;
  if (request.mode === "navigate" && key === self.registration.scope) key = urlOf("index.html");
  if (!WANTED.has(key)) return;
  // A cache that cannot be opened or read must not turn into a page that cannot load: the network is the way out.
  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(key, { ignoreVary: true });
        if (hit) return await plain(hit);
      } catch {
        // fall through to the network
      }
      return fetch(request);
    })(),
  );
});

// Web Push for Tickets: an OS notification for each push, and clicking it opens the screen it names. The backend names Ticketly's own
// addresses (/app/ticket-management/…); in the suite those are #/tickets/….
const screenOf = (url) => {
  const path = typeof url === "string" ? url : "";
  if (path.startsWith("/app/")) return urlOf("#/tickets/" + path.slice(5));
  try {
    const target = new URL(path, self.registration.scope);
    if (target.origin === new URL(self.registration.scope).origin) return target.href;
  } catch {
    // not an address
  }
  return urlOf("#/tickets/dashboard");
};

self.addEventListener("push", (event) => {
  let data = { title: "Tickets", body: "You have a new notification.", url: "/app/dashboard" };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    // not JSON: the plain message above
  }
  event.waitUntil(self.registration.showNotification(String(data.title).slice(0, 100), { body: String(data.body).slice(0, 300), data: { url: screenOf(data.url) } }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || screenOf("/app/dashboard");
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((open) => {
      for (const client of open) {
        if ("focus" in client) {
          // The page is already open: go to the screen in it (a change of hash, so nothing is reloaded).
          return client.navigate(url).then(() => client.focus(), () => client.focus());
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
