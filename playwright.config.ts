import { defineConfig } from "@playwright/test";

// 127.0.0.1 rather than "localhost", which a custom hosts file can point elsewhere.
const URL = "http://127.0.0.1:4317";

export default defineConfig({
  testDir: "e2e",
  // Demo mode is on for every test unless it says otherwise: the demo workspaces are how the screens are tested without a server.
  use: { baseURL: URL, storageState: { cookies: [], origins: [{ origin: URL, localStorage: [{ name: "stockly-demo", value: "1" }] }] } },
  webServer: { command: "npm run build && npm run preview -- --port 4317 --strictPort", url: URL, reuseExistingServer: false, timeout: 180_000 },
});
