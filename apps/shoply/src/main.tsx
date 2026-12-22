import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ShoplyApp from "./remote";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ShoplyApp />
  </StrictMode>,
);
