// Starts the shell and every app together; Ctrl+C, or any one failing, stops them all.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
// Vite is run directly: stopping an `npm run` wrapper can leave its server behind.
const children = ["stockly", "pos", "shell"].map((app) =>
  spawn(process.execPath, [root("node_modules/vite/bin/vite.js")], { cwd: root(`apps/${app}`), stdio: "inherit" }),
);
const stop = (code = 0) => {
  for (const child of children) child.kill("SIGTERM");
  process.exit(code);
};
for (const child of children) child.on("exit", (code) => stop(code ?? 1));
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
