import { federation } from "@module-federation/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { moduleParseIdleTimeout, shared } from "../../scripts/federation";

export default defineConfig({
  base: "./",
  server: {
    host: "127.0.0.1",
    port: 5177,
    strictPort: true,
    cors: true,
    origin: "http://127.0.0.1:5177",
    proxy: { "/api/bff": { target: "http://127.0.0.1:4500", changeOrigin: false } },
  },
  build: { target: "es2022", outDir: "../../dist/remotes/frontdesk", emptyOutDir: true },
  plugins: [
    react(),
    tailwindcss(),
    federation({ name: "frontdesk", filename: "remoteEntry.js", exposes: { "./App": "./src/remote.tsx" }, shared, dts: false, moduleParseIdleTimeout }),
  ],
});
