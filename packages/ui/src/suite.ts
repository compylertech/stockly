import { createContext, useContext, useSyncExternalStore } from "react";
import type { Suite, SuiteAppId } from "@stockly/contracts";

export const SuiteContext = createContext<Suite | undefined>(undefined);
export const useSuite = (): Suite | undefined => useContext(SuiteContext);

// --- Who is signed in, which apps they may use, and where they were in each ---------------------------------------
// Both apps and the shell are separate bundles, so this lives in the page (and in localStorage), not in a React tree.

export interface SuiteIdentity {
  /** The signed-in person's id: routes are remembered per person. */
  user?: string;
  /** Shown above the app tiles. */
  organisation?: string;
  /** The apps this person may use. Unknown (not signed in, or a demo) lists them all. */
  apps?: SuiteAppId[];
}

let identity: SuiteIdentity = {};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Whether the same, so a screen can call this on every render without waking everyone. */
const same = (a: SuiteIdentity, b: SuiteIdentity) =>
  a.user === b.user && a.organisation === b.organisation && (a.apps ?? []).join() === (b.apps ?? []).join() && !!a.apps === !!b.apps;

export function setSuiteIdentity(next: SuiteIdentity): void {
  if (same(identity, next)) return;
  identity = next;
  // The screen the person is on now belongs to them from here on.
  rememberRoute(currentApp(), window.location.hash);
  emit();
}

export const useSuiteIdentity = (): SuiteIdentity =>
  useSyncExternalStore(
    (onChange) => (listeners.add(onChange), () => void listeners.delete(onChange)),
    () => identity,
  );

/**
 * What an account may use. Two things must hold: the organisation has the part of the suite (`modules`; none named means it has all, as
 * for one not set up yet), and the person's role allows it. Stockly is for anyone with a Stockly role or an administrator; the till
 * needs a till right.
 */
export function appsFor(me: { roles?: string[]; permissions: string[]; modules?: string[] | null }): SuiteAppId[] {
  const has = (module: string) => !me.modules || me.modules.includes(module);
  const apps: SuiteAppId[] = [];
  // The order of the app grid, and so of where someone lands: Frontdesk, POS, Shoply, then Tickets, Stockly.
  // Frontdesk and Tickets are for organisations that have been given them by name: one that has not been set up is not offered them.
  if (me.modules?.includes("FRONTDESK")) apps.push("frontdesk");
  if (has("POS") && (me.permissions.includes("POS_SELL") || me.permissions.includes("POS_MANAGE"))) apps.push("pos");
  // Shoply, the online store's admin, is for organisations that have been given it by name, and for their administrators.
  if (me.modules?.includes("SHOPLY") && (me.roles === undefined || me.roles.includes("ADMIN"))) apps.push("shoply");
  if (me.modules?.includes("TICKETING")) apps.push("tickets");
  if (has("STOCKLY") && (me.roles === undefined || me.roles.includes("ADMIN") || me.roles.some((r) => r.startsWith("STOCKLY_")))) apps.push("stockly");
  return apps;
}

/** Where someone lands on signing in: the first app they may use. */
export const landingOf = (app: SuiteAppId | undefined): string => (app === "pos" ? "#/pos" : app === "shoply" ? "#/shoply" : app === "tickets" ? "#/tickets/dashboard" : app === "frontdesk" ? "#/frontdesk" : "#/app/dashboard");

const currentApp = (): SuiteAppId => (/^#\/pos(\/|\?|$)/.test(window.location.hash) ? "pos" : /^#\/shoply(\/|\?|$)/.test(window.location.hash) ? "shoply" : /^#\/tickets(\/|\?|$)/.test(window.location.hash) ? "tickets" : /^#\/frontdesk(\/|\?|$)/.test(window.location.hash) ? "frontdesk" : "stockly");
const key = (app: SuiteAppId) => `stockly-route:${identity.user ?? "anon"}:${app}`;

/** The shell calls this on every address change: the screen last used in an app is where switching back lands. */
export function rememberRoute(app: SuiteAppId, hash: string): void {
  try {
    if (/^#\/(app|pos|shoply)\//.test(hash)) localStorage.setItem(key(app), hash);
  } catch {
    /* No storage: the app opens on its first screen. */
  }
}

export function lastRoute(app: SuiteAppId): string | undefined {
  try {
    return localStorage.getItem(key(app)) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Each app has its own icon in the browser tab, so open tabs tell them apart. The shell starts with Stockly's. */
export function setFavicon(app: SuiteAppId): void {
  if (typeof document === "undefined") return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/svg+xml";
    document.head.appendChild(link);
  }
  const href = `/favicon-${app}.svg`;
  if (link.getAttribute("href") !== href) link.setAttribute("href", href);
}
