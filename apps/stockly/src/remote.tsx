// Stockly as the shell loads it. `main.tsx` renders the same thing on its own.
import { HashRouter } from "react-router-dom";
import type { RemoteProps } from "@stockly/contracts";
import { SuiteContext } from "@stockly/ui";
import { App } from "@/App";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { StoreProvider } from "@/lib/store";
import "@/styles.css";

export default function StocklyApp({ suite }: RemoteProps) {
  return (
    <SuiteContext.Provider value={suite}>
      <ErrorBoundary>
        <StoreProvider>
          <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <App />
          </HashRouter>
        </StoreProvider>
      </ErrorBoundary>
    </SuiteContext.Provider>
  );
}
