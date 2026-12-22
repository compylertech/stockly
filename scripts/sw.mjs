// Writes dist/sw.js after every app is built. The service worker holds one matched
// set of shell and POS files, so a till can start with no connection. Stockly is
// not in the set: it still comes from the network.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const NOT_CACHED = /^(sw\.js$|remotes\/(stockly|tickets|frontdesk|shoply)\/)|\.map$|\.DS_Store$/;

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

export function writeServiceWorker(dist) {
  const files = walk(dist)
    .map((path) => relative(dist, path).split(sep).join("/"))
    .filter((path) => !NOT_CACHED.test(path))
    .sort()
    .map((path) => [
      path,
      createHash("sha256")
        .update(readFileSync(join(dist, path)))
        .digest("base64"),
    ]);
  const version = createHash("sha256").update(JSON.stringify(files)).digest("hex").slice(0, 12);
  const template = readFileSync(new URL("./sw-template.js", import.meta.url), "utf8");
  writeFileSync(join(dist, "sw.js"), template.replace('"__VERSION__"', JSON.stringify(version)).replace('["__FILES__"]', JSON.stringify(files)));
  return { version, count: files.length };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { version, count } = writeServiceWorker(fileURLToPath(new URL("../dist", import.meta.url)));
  console.log(`sw.js: ${count} files, version ${version}`);
}
