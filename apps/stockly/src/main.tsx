import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import StocklyApp from "./remote";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StocklyApp />
  </StrictMode>,
);
