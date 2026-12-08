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

// All or nothing: a missing file, or one from a different build, fails the whole
// install and the previous version carries on.
async function install() {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(
      FILES.map(async ([path, hash]) => {
        const response = await fetch(urlOf(path), { cache: "reload" });
        if (!response.ok || (await digest(response.clone())) !== hash) throw new Error("Incomplete update: " + path);
        await cache.put(urlOf(path), response);
      }),
    );
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

// No skipWaiting: a new version takes over only once every open tab has closed,
// so a running till never mixes files from two builds.
self.addEventListener("install", (event) => event.waitUntil(install()));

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
        if (hit) return hit;
      } catch {
        // fall through to the network
      }
      return fetch(request);
    })(),
  );
});
