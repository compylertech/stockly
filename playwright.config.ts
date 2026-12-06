import { defineConfig } from "@playwright/test";

// 127.0.0.1 rather than "localhost", which a custom hosts file can point elsewhere.
const URL = "http://127.0.0.1:4317";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: URL },
  webServer: { command: "npm run build && npm run preview -- --port 4317 --strictPort", url: URL, reuseExistingServer: false, timeout: 180_000 },
});
