import { federation } from "@module-federation/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { shared } from "../../scripts/federation";

// Built, every app sits under one origin. In development each has its own server.
const DEV_PORTS = { stockly: 5174, pos: 5175 };

export default defineConfig(({ command }) => {
  const remote = (name: keyof typeof DEV_PORTS) => ({
    type: "module",
    name,
    entry: command === "serve" ? `http://127.0.0.1:${DEV_PORTS[name]}/remoteEntry.js` : `./remotes/${name}/remoteEntry.js`,
  });
  return {
    base: "./",
    server: { host: "127.0.0.1", port: 5173, strictPort: true },
    build: { target: "es2022", outDir: "../../dist", emptyOutDir: true },
    plugins: [react(), tailwindcss(), federation({ name: "shell", remotes: { stockly: remote("stockly"), pos: remote("pos") }, shared, dts: false })],
  };
});
