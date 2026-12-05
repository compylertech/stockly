import { fileURLToPath } from "node:url";
import { federation } from "@module-federation/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { moduleParseIdleTimeout, shared } from "../../scripts/federation";

export default defineConfig({
  base: "./",
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
    cors: true,
    origin: "http://127.0.0.1:5174",
    proxy: { "/api/bff": { target: "http://127.0.0.1:4500", changeOrigin: false } },
  },
  build: { target: "es2022", outDir: "../../dist/remotes/stockly", emptyOutDir: true },
  plugins: [
    react(),
    tailwindcss(),
    federation({ name: "stockly", filename: "remoteEntry.js", exposes: { "./App": "./src/remote.tsx" }, shared, dts: false, moduleParseIdleTimeout }),
  ],
});
