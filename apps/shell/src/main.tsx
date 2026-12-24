import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";
import { landingFor } from "./landing";

// A hotel's own portal opens on its own app, not on Stockly (see landing.ts); replaced, so Back does not return to the default address.
const landing = landingFor(window.location.hostname, window.location.hash);
if (landing) window.history.replaceState(null, "", window.location.pathname + window.location.search + landing);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Built only: lets the shell and POS start with no connection (see scripts/sw.mjs).
// Not on "load": Module Federation starts this code after that event may have fired.
if (import.meta.env.PROD && "serviceWorker" in navigator) void navigator.serviceWorker.register("./sw.js").catch(() => {});
