import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import PosApp from "./remote";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PosApp />
  </StrictMode>,
);
