import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import TicketsApp from "./remote";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TicketsApp />
  </StrictMode>,
);
