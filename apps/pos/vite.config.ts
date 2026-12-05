import { federation } from "@module-federation/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { moduleParseIdleTimeout, shared } from "../../scripts/federation";
import { standInPlugin } from "../../scripts/stand-in.mjs";

export default defineConfig({
  base: "./",
  server: { host: "127.0.0.1", port: 5175, strictPort: true, cors: true, origin: "http://127.0.0.1:5175" },
  build: { target: "es2022", outDir: "../../dist/remotes/pos", emptyOutDir: true },
  plugins: [
    react(),
    tailwindcss(),
    standInPlugin(),
    federation({ name: "pos", filename: "remoteEntry.js", exposes: { "./App": "./src/remote.tsx" }, shared, dts: false, moduleParseIdleTimeout }),
  ],
});
