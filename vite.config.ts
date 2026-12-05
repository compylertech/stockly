import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "./",
  // Libraries change rarely, so they cache apart from the app (and keep each file under 500 kB).
  build: { rollupOptions: { output: { manualChunks: (id) => (id.includes("node_modules") ? "vendor" : undefined) } } },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  plugins: [react(), tailwindcss()],
});
