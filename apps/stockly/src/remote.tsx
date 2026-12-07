// Stockly as the shell loads it. `main.tsx` renders the same thing on its own.
import { HashRouter } from "react-router-dom";
import type { RemoteProps } from "@stockly/contracts";
import { SuiteContext } from "@stockly/ui";
import { App } from "@/App";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { StoreProvider } from "@/lib/store";
import "@/styles.css";

const ROUTER_FLAGS = { future: { v7_startTransition: true, v7_relativeSplatPath: true } } as object;

export default function StocklyApp({ suite }: RemoteProps) {
  return (
    <SuiteContext.Provider value={suite}>
      <ErrorBoundary>
        <StoreProvider>
          {/* Router 6 takes these v7 flags; router 7 has them built in and its types no longer list them, so they are passed untyped. */}
          <HashRouter {...ROUTER_FLAGS}>
            <App />
          </HashRouter>
        </StoreProvider>
      </ErrorBoundary>
    </SuiteContext.Provider>
  );
}
