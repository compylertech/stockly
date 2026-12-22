// Starts the shell and every app together; Ctrl+C, or any one failing, stops them all.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
// Local settings such as BACKEND_URL. Git ignores the file; anything already set in the shell wins.
if (existsSync(root(".env"))) process.loadEnvFile(root(".env"));
// Vite is run directly: stopping an `npm run` wrapper can leave its server behind.
const children = ["stockly", "pos", "tickets", "frontdesk", "shoply", "shell"].map((app) =>
  spawn(process.execPath, [root("node_modules/vite/bin/vite.js")], { cwd: root(`apps/${app}`), stdio: "inherit" }),
);
// The BFF needs a core API to talk to, so it only starts when told where one is.
if (process.env.BACKEND_URL)
  children.push(spawn(process.execPath, ["--experimental-strip-types", root("services/bff-stock/src/main.ts")], { stdio: "inherit" }));
else console.log("Staff sign-in is off: set BACKEND_URL to the core API to start the BFF.");
const stop = (code = 0) => {
  for (const child of children) child.kill("SIGTERM");
  process.exit(code);
};
for (const child of children) child.on("exit", (code) => stop(code ?? 1));
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
