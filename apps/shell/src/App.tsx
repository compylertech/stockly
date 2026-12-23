// The host: picks an app from the address, loads it, and survives it failing to load.
import { Component, Suspense, lazy, useEffect, useSyncExternalStore, type ReactNode } from "react";
import type { Suite, SuiteApp, SuiteAppId } from "@stockly/contracts";
import { AppSwitcher, Loader, rememberRoute } from "@stockly/ui";
import { UpdateBar } from "./UpdateBar";

// Every app is listed for everyone until sign-in moves into the shell.
const APPS: SuiteApp[] = [
  { id: "frontdesk", name: "Frontdesk", description: "Reservations", href: "#/frontdesk" },
  { id: "pos", name: "POS", description: "Point of sale", href: "#/pos" },
  { id: "shoply", name: "Shoply", description: "Online store", href: "#/shoply" },
  { id: "tickets", name: "Tickets", description: "Support tickets", href: "#/tickets/dashboard" },
  { id: "stockly", name: "Stockly", description: "Inventory", href: "#/app/dashboard" },
];

const REMOTES = { stockly: lazy(() => import("stockly/App")), pos: lazy(() => import("pos/App")), tickets: lazy(() => import("tickets/App")), frontdesk: lazy(() => import("frontdesk/App")), shoply: lazy(() => import("shoply/App")) };

// Stockly keeps its own addresses, so anything that isn't another app's belongs to it.
const appFor = (hash: string): SuiteAppId => (/^#\/pos(\/|\?|$)/.test(hash) ? "pos" : /^#\/shoply(\/|\?|$)/.test(hash) ? "shoply" : /^#\/tickets(\/|\?|$)/.test(hash) ? "tickets" : /^#\/frontdesk(\/|\?|$)/.test(hash) ? "frontdesk" : "stockly");

// popstate comes before hashchange: leaving on it stops the old app's router reacting to another app's address.
function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener("hashchange", onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener("hashchange", onChange);
  };
}

export function App() {
  const current = useSyncExternalStore(subscribe, () => appFor(window.location.hash));
  const suite: Suite = { apps: APPS, current };
  // Where a person was in each app, so the switcher can take them back there.
  useEffect(() => {
    const remember = () => rememberRoute(appFor(window.location.hash), window.location.hash);
    remember();
    window.addEventListener("hashchange", remember);
    return () => window.removeEventListener("hashchange", remember);
  }, []);
  const Remote = REMOTES[current];
  const name = APPS.find((a) => a.id === current)!.name;

  return (
    <>
    <UpdateBar />
    <LoadBoundary
      key={current}
      fallback={
        <Message suite={suite}>
          <div role="alert">
            <h1 className="font-display text-xl">{name} couldn't be loaded</h1>
            <p className="mt-2 text-sm text-muted-foreground">Check your connection and try again. Other apps may still work.</p>
          </div>
          <button type="button" onClick={() => window.location.reload()} className="mt-5 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
            Try again
          </button>
        </Message>
      }
    >
      <Suspense
        fallback={
          <Loader full label={`Loading ${name}…`} />
        }
      >
        <Remote suite={suite} />
      </Suspense>
    </LoadBoundary>
    </>
  );
}

function Message({ suite, children }: { suite: Suite; children: ReactNode }) {
  return (
    <div data-app="shell">
      <div className="flex h-14 items-center justify-end px-4">
        <AppSwitcher suite={suite} />
      </div>
      <main className="mx-auto max-w-md px-4 py-10 text-center">{children}</main>
    </div>
  );
}

class LoadBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
