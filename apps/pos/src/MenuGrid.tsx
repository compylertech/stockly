import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { MenuItem } from "./api";
import { money } from "./ShiftGate";

/** A card's eyebrow category: retail things are their own chip, dishes sit with the department that makes them. */
export const categoryOf = (m: MenuItem) => (m.retail ? "Retail" : m.department || "Dishes");
/** At or below this many left, the hint turns amber: the till doesn't know a reorder level for a dish. */
const LOW = 5;

/**
 * The till's menu: a search that also takes a scanner, filter chips with counts, and a card per dish or retail item. A card says how many
 * are in the sale and how many are left, or why it cannot be added.
 */
export function MenuGrid({
  items,
  inSale,
  onTab = {},
  canPrice,
  onAdd,
  setPrice,
}: {
  items: MenuItem[];
  /** How many of each are new in the sale or on the tab (not sent yet). */
  inSale: Record<string, number>;
  /** How many of each are already sent on a tab. Stock counts both. */
  onTab?: Record<string, number>;
  canPrice: boolean;
  onAdd: (item: MenuItem) => void;
  setPrice: (item: MenuItem) => React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState("All");

  const chips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of items) counts.set(categoryOf(m), (counts.get(categoryOf(m)) ?? 0) + 1);
    return [["All", items.length] as const, ...[...counts.entries()].sort((a, b) => (a[0] === "Retail" ? 1 : b[0] === "Retail" ? -1 : a[0].localeCompare(b[0])))];
  }, [items]);
  const shown = items.filter((m) => (chip === "All" || categoryOf(m) === chip) && (!query.trim() || `${m.name} ${m.department} ${m.code ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())));
  const addable = (m: MenuItem) => !m.waiting && m.price !== null && (m.available === undefined || (inSale[m.id] ?? 0) + (onTab[m.id] ?? 0) < m.available);

  /** A scanner types a code and presses Enter: that code's item goes in the sale; otherwise a single match does. */
  const onEnter = () => {
    const typed = query.trim().toLowerCase();
    if (!typed) return;
    const exact = items.find((m) => m.code?.toLowerCase() === typed);
    const pick = exact ?? (shown.length === 1 ? shown[0] : undefined);
    if (pick && addable(pick)) (onAdd(pick), setQuery(""));
  };

  return (
    <section aria-label="Menu" className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          type="search"
          aria-label="Search menu or scan a code"
          placeholder="Search menu or scan a code"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), onEnter())}
          className="h-11 w-full rounded-xl border border-border bg-white pl-9 pr-3 text-sm"
        />
      </div>
      {chips.length > 2 && (
        <div role="group" aria-label="Filter the menu" className="flex flex-wrap gap-2">
          {chips.map(([name, count]) => (
            <button
              key={name}
              type="button"
              aria-pressed={chip === name}
              onClick={() => setChip(name)}
              className={`h-9 rounded-full border px-4 text-sm ${chip === name ? "border-primary bg-primary font-medium text-primary-foreground" : "border-border bg-white hover:bg-muted"}`}
            >
              {name} · {count}
            </button>
          ))}
        </div>
      )}
      {!items.length && <p className="text-sm text-muted-foreground">Nothing is on the menu yet. A dish appears here once an approver has activated its recipe in Stockly.</p>}
      {!!items.length && !shown.length && <p className="text-sm text-muted-foreground">Nothing on the menu matches that.</p>}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {shown.map((m) => {
          const n = inSale[m.id] ?? 0;
          const t = onTab[m.id] ?? 0;
          const out = m.available === 0;
          const low = m.available !== undefined && m.available <= LOW;
          const eyebrow = `${m.retail ? "RETAIL" : "RECIPE"}${m.department ? ` · ${m.department.toUpperCase()}` : ""}`;
          if (m.waiting)
            return (
              <li key={m.id} className="flex min-h-[104px] flex-col justify-between gap-2 rounded-2xl border border-dashed border-border bg-[#F9FAFB] p-3 text-muted-foreground">
                <div>
                  <div className="text-[10px] font-semibold tracking-wide">{eyebrow}</div>
                  <div className="mt-0.5 text-sm font-semibold">{m.name}</div>
                </div>
                <div className="text-xs">Waiting for an approver to activate it</div>
              </li>
            );
          if (m.price === null)
            return (
              <li key={m.id} className="flex min-h-[104px] flex-col justify-between gap-2 rounded-2xl border border-border bg-white p-3">
                <div>
                  <div className="text-[10px] font-semibold tracking-wide text-muted-foreground">{eyebrow}</div>
                  <div className="mt-0.5 text-sm font-semibold">{m.name}</div>
                </div>
                {canPrice ? setPrice(m) : <span className="text-xs text-muted-foreground">No price yet</span>}
              </li>
            );
          return (
            <li key={m.id}>
              <button
                type="button"
                aria-label={`Add ${m.name}`}
                disabled={!addable(m)}
                onClick={() => onAdd(m)}
                className={`flex min-h-[104px] w-full flex-col justify-between gap-2 rounded-2xl bg-white p-3 text-left ${n || t ? "border-2 border-primary" : "border border-border hover:border-[#98A2B3]"} ${out ? "opacity-70" : ""} disabled:cursor-not-allowed`}
              >
                <span>
                  <span className="block text-[10px] font-semibold tracking-wide text-muted-foreground">{eyebrow}</span>
                  <span className="mt-0.5 block text-sm font-semibold text-foreground">{m.name}</span>
                </span>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-base font-semibold">{money(m.price)}</span>
                  {n > 0 || t > 0 ? (
                    <span className="text-xs font-semibold text-primary">{n > 0 ? (t > 0 || Object.keys(onTab).length ? `${n} new` : `${n} in order`) : `${t} on tab`}</span>
                  ) : out ? (
                    <span className="text-xs font-semibold text-danger">Out of stock</span>
                  ) : m.available !== undefined ? (
                    <span className={`text-xs ${low ? "font-semibold text-[#B54708]" : "text-muted-foreground"}`}>{m.available} left</span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
