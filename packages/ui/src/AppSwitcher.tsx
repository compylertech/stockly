import { Boxes, Grip, ShoppingCart, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Suite, SuiteAppId } from "@stockly/contracts";
import { useSuite } from "./suite";

const ICONS: Record<SuiteAppId, LucideIcon> = { stockly: Boxes, pos: ShoppingCart };

/** The top-right grid of apps. Shows nothing when an app runs on its own. */
export function AppSwitcher({ suite: given }: { suite?: Suite }) {
  const inherited = useSuite();
  const suite = given ?? inherited;
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !menu.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!suite) return null;
  return (
    <div ref={menu} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label="Switch app"
        aria-expanded={open}
        title="Switch app"
      >
        <Grip className="h-4 w-4" />
      </button>
      {open && (
        <nav aria-label="Apps" className="absolute right-0 top-11 z-50 w-64 rounded-xl border border-border bg-white p-2 text-left">
          <ul className="grid grid-cols-2 gap-1">
            {suite.apps.map((app) => {
              const Icon = ICONS[app.id];
              const here = app.id === suite.current;
              return (
                <li key={app.id}>
                  <a
                    href={app.href}
                    onClick={() => setOpen(false)}
                    aria-current={here ? "page" : undefined}
                    className={`flex flex-col items-center gap-1.5 rounded-lg px-2 py-3 text-center hover:bg-muted ${here ? "bg-primary-soft" : ""}`}
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-medium text-foreground">{app.name}</span>
                    <span className="text-[11px] text-secondary-foreground">{app.description}</span>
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
