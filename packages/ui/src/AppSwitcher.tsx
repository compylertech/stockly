import { Boxes, ConciergeBell, Grip, ReceiptText, ShoppingBag, Ticket, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Suite, SuiteAppId } from "@stockly/contracts";
import { lastRoute, useSuite, useSuiteIdentity } from "./suite";

const ICONS: Record<SuiteAppId, LucideIcon> = { stockly: Boxes, pos: ReceiptText, tickets: Ticket, frontdesk: ConciergeBell, shoply: ShoppingBag };
/** Each app has its own colour, as it has in the browser tab: fixed, since the page's own theme token is the open app's. */
const TILE: Record<SuiteAppId, string> = { stockly: "bg-[#0f6e6e]", pos: "bg-[#dc6803]", tickets: "bg-[#2f4fa6]", frontdesk: "bg-[#0e6656]", shoply: "bg-black" };
const ROLE: Record<SuiteAppId, string> = { stockly: "Inventory", pos: "Point of sale", tickets: "Support tickets", frontdesk: "Reservations", shoply: "Online store" };

/**
 * The grid of apps at the top right of every app, in the same place in each. Lists only the apps this person may use, opens the
 * other app on the screen they last used there, and shows nothing when there is nothing to switch to.
 */
export function AppSwitcher({ suite: given }: { suite?: Suite }) {
  const inherited = useSuite();
  const suite = given ?? inherited;
  const identity = useSuiteIdentity();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const tiles = useRef<(HTMLAnchorElement | null)[]>([]);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && close(true);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    // Opens with the app you are in focused, so the arrow keys start somewhere sensible.
    tiles.current.find((t) => t?.getAttribute("aria-current") === "page")?.focus();
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!suite) return null;
  const apps = suite.apps.filter((app) => !identity.apps || identity.apps.includes(app.id));
  // One app is nothing to switch between.
  if (apps.length < 2) return null;

  const move = (e: KeyboardEvent, from: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    tiles.current[(from + step + apps.length) % apps.length]?.focus();
  };

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label="Switch app"
        aria-expanded={open}
        aria-haspopup="true"
        title="Switch app"
      >
        <Grip className="h-5 w-5" />
      </button>
      {open && (
        <nav aria-label="Apps" className="absolute right-0 top-12 z-50 w-[300px] max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-white p-3 text-left shadow-lg">
          {identity.organisation && <p className="px-1 pb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{identity.organisation}</p>}
          <ul className="grid grid-cols-2 gap-2">
            {apps.map((app, i) => {
              const Icon = ICONS[app.id];
              const here = app.id === suite.current;
              return (
                <li key={app.id}>
                  <a
                    ref={(el) => void (tiles.current[i] = el)}
                    href={here ? app.href : (lastRoute(app.id) ?? app.href)}
                    onClick={() => setOpen(false)}
                    onKeyDown={(e) => move(e, i)}
                    aria-current={here ? "page" : undefined}
                    className={`flex flex-col items-center gap-1.5 rounded-xl px-2 py-4 text-center hover:bg-muted ${here ? "bg-primary-soft" : ""}`}
                  >
                    <span className={`flex h-12 w-12 items-center justify-center rounded-xl text-white ${TILE[app.id]}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-sm font-semibold text-foreground">{app.name}</span>
                    <span className="text-[11px] text-secondary-foreground">{ROLE[app.id]}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
