import { federation } from "@module-federation/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { moduleParseIdleTimeout, shared } from "../../scripts/federation";

export default defineConfig({
  base: "./",
  // This app's own "@shoply/…" is its src folder; Stockly keeps "@/…".
  resolve: { alias: { "@shoply": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    host: "127.0.0.1",
    port: 5178,
    strictPort: true,
    cors: true,
    origin: "http://127.0.0.1:5178",
    proxy: { "/api/bff": { target: "http://127.0.0.1:4500", changeOrigin: false } },
  },
  build: { target: "es2022", outDir: "../../dist/remotes/shoply", emptyOutDir: true },
  plugins: [
    react(),
    tailwindcss(),
    federation({ name: "shoply", filename: "remoteEntry.js", exposes: { "./App": "./src/remote.tsx" }, shared, dts: false, moduleParseIdleTimeout }),
  ],
});
