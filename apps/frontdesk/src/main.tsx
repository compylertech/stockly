import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import FrontdeskApp from "./remote";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FrontdeskApp />
  </StrictMode>,
);
