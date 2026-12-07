import { ShoppingCart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AppSwitcher } from "@stockly/ui";
import type { Suite } from "@stockly/contracts";
import type { Me } from "./api";
import { ConnectionPill } from "./ConnectionPill";
import type { useTillQueue } from "./useTillQueue";

export type PosTab = "till" | "tables" | "sales" | "shifts" | "retail" | "tax";
export const TAB_NAMES: Record<PosTab, string> = { till: "Till", tables: "Tables", sales: "Sales", shifts: "Shifts", retail: "Retail items", tax: "Tax" };

/** The tabs a person may use: the rest are not shown, never greyed. */
export const tabsFor = (me: Me | null): PosTab[] =>
  !me ? [] : me.permissions.includes("POS_MANAGE") ? ["till", "tables", "sales", "shifts", "retail", "tax"] : ["till", "tables", "sales", "shifts"];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Same height, grid button and avatar as Stockly's, so moving between the apps feels like one product. */
export function TopBar({
  me,
  tab,
  suite,
  queue,
  onSignOut,
}: {
  me: Me | null;
  tab: PosTab;
  suite?: Suite;
  queue: ReturnType<typeof useTillQueue>;
  onSignOut: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const avatar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => !holder.current?.contains(e.target as Node) && setMenu(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (setMenu(false), avatar.current?.focus());
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => (document.removeEventListener("mousedown", onDown), document.removeEventListener("keydown", onKey));
  }, [menu]);

  return (
    <header className="flex h-16 items-center justify-between gap-3 border-b border-border bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShoppingCart className="h-4 w-4" aria-hidden />
          </span>
          <h1 className="font-display text-[18px] font-semibold leading-none text-foreground">POS</h1>
          {me?.organisation && <span className="hidden truncate text-[13px] text-muted-foreground sm:inline">{me.organisation}</span>}
        </div>
        {me && (
          <nav aria-label="POS" className="flex items-center gap-1 overflow-x-auto">
            {tabsFor(me).map((t) => (
              <a
                key={t}
                href={`#/pos/${t}`}
                aria-current={tab === t ? "page" : undefined}
                className={`flex h-10 items-center whitespace-nowrap rounded-lg px-3 text-sm ${tab === t ? "bg-primary-soft font-semibold text-[#0B5454]" : "text-muted-foreground hover:bg-muted"}`}
              >
                {TAB_NAMES[t]}
              </a>
            ))}
          </nav>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {me && <ConnectionPill queue={queue} />}
        <AppSwitcher suite={suite} />
        {me && (
          <div ref={holder} className="relative">
            <button
              ref={avatar}
              type="button"
              onClick={() => setMenu((v) => !v)}
              aria-label="Account"
              aria-expanded={menu}
              aria-haspopup="true"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EEF4FF] text-xs font-semibold text-[#3538CD]"
            >
              {initials(me.name)}
            </button>
            {menu && (
              <div role="menu" className="absolute right-0 top-11 z-50 w-56 rounded-xl border border-border bg-white p-2 shadow-lg">
                <div className="px-2 py-2">
                  <p className="text-sm font-semibold text-foreground">{me.name}</p>
                  <p className="text-xs text-muted-foreground">{me.roleLabels?.[0] ?? "Staff"}</p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => (setMenu(false), onSignOut())}
                  className="mt-1 w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-muted"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
