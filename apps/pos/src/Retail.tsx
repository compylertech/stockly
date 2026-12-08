import { useCallback, useEffect, useMemo, useState } from "react";
import { PosError, pos, type RetailItem } from "./api";
import { Loader } from "@stockly/ui";

const SIZES = [10, 25, 50];
const NONE = "Uncategorised";
/** The group an item is filed under: its department, as the stock list has it. */
const categoryOf = (i: RetailItem) => i.department || NONE;

/** Which stock items are sold at the till as they are, and at what price. For managers. */
export function Retail() {
  const [items, setItems] = useState<RetailItem[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [show, setShow] = useState<"all" | "on" | "off">("all");
  const [dept, setDept] = useState("");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [prices, setPrices] = useState<Record<string, string>>({});

  const load = useCallback(
    () =>
      pos
        .retail()
        .then(setItems)
        .catch((e: PosError) => setError(e.message)),
    [],
  );
  useEffect(() => void load(), [load]);

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    // Those on sale first, then the rest by name.
    return (items ?? [])
      .filter((i) => !words || `${i.name} ${i.sku}`.toLowerCase().includes(words))
      .filter((i) => (show === "all" ? true : show === "on" ? i.selling : !i.selling))
      .filter((i) => !dept || categoryOf(i) === dept)
      .sort((a, b) => Number(b.selling) - Number(a.selling) || a.name.localeCompare(b.name));
  }, [items, query, show, dept]);
  // Every category with how many items it holds; Uncategorised last.
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of items ?? []) counts.set(categoryOf(i), (counts.get(categoryOf(i)) ?? 0) + 1);
    return [...counts.entries()].sort(([a], [b]) => (a === NONE ? 1 : b === NONE ? -1 : a.localeCompare(b)));
  }, [items]);
  const onCount = (items ?? []).filter((i) => i.selling).length;
  const last = Math.max(0, Math.ceil(shown.length / size) - 1);
  const at = Math.min(page, last);
  const visible = shown.slice(at * size, at * size + size);

  const save = async (item: RetailItem, selling: boolean) => {
    setError("");
    setSaved("");
    const typed = prices[item.itemId];
    const price = typed !== undefined && typed !== "" ? Number(typed) : item.price;
    try {
      await pos.setRetail(item.itemId, selling, selling ? price : item.price);
      setSaved(selling ? `${item.name} is on sale at the till.` : `${item.name} is off sale.`);
      setPrices((p) => ({ ...p, [item.itemId]: "" }));
      await load();
    } catch (e) {
      setError((e as PosError).message);
    }
  };

  return (
    <section aria-label="Retail items" className="card-elevated space-y-3 p-4">
      <h2 className="font-display text-xl">Retail items</h2>
      <p className="text-sm text-muted-foreground">
        Put a stock item on sale at the till as it is, such as a bottle of water. One sale takes one unit of it out of stock; its price, tax, receipt, voids and
        refunds work like any other sale.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          aria-label="Search items"
          className="h-10 w-full rounded-md border border-border bg-white px-3 text-sm sm:w-72"
          placeholder="Search by name or code"
          value={query}
          onChange={(e) => (setQuery(e.target.value), setPage(0))}
        />
        <div role="group" aria-label="Show" className="flex gap-1">
          {(
            [
              ["all", `All (${items?.length ?? 0})`],
              ["on", `On sale (${onCount})`],
              ["off", `Not on sale (${(items?.length ?? 0) - onCount})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={show === k}
              onClick={() => (setShow(k), setPage(0))}
              className={`h-9 rounded-full border px-3 text-sm ${show === k ? "border-primary bg-primary-soft font-medium" : "border-border bg-white"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <select aria-label="Category" className="h-10 rounded-md border border-border bg-white px-2 text-sm" value={dept} onChange={(e) => (setDept(e.target.value), setPage(0))}>
          <option value="">All categories</option>
          {categories.map(([name, count]) => (
            <option key={name} value={name}>
              {name} ({count})
            </option>
          ))}
        </select>
      </div>
      {saved && (
        <p role="status" className="text-sm">
          {saved}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!items && !error && <Loader compact label="Loading items…" />}
      {items && !!items.length && !shown.length && <p className="text-sm text-muted-foreground">No item matches that.</p>}
      {items && !items.length && <p className="text-sm text-muted-foreground">There are no stock items yet.</p>}
      <ul className="divide-y divide-border">
        {visible.map((i) => {
          const typed = prices[i.itemId] ?? "";
          const changed = typed !== "" && Number(typed) !== i.price;
          return (
            <li key={i.itemId} aria-label={i.name} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <span className="min-w-48 flex-1">
                <span className="font-medium">{i.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {i.sku} · {i.onHand} {i.unit} in stock{i.department ? ` · ${i.department}` : ""}
                </span>
              </span>
              <input
                aria-label={`Price for ${i.name}`}
                className="h-9 w-24 rounded-md border border-border bg-white px-2 text-right text-sm"
                inputMode="decimal"
                placeholder={i.price !== null ? i.price.toFixed(2) : "Price"}
                value={typed}
                onChange={(e) => setPrices({ ...prices, [i.itemId]: e.target.value.replace(/[^0-9.]/g, "") })}
              />
              {i.selling ? (
                <>
                  {changed && (
                    <button type="button" onClick={() => save(i, true)} className="h-9 rounded-md bg-primary px-3 text-primary-foreground">
                      Save price
                    </button>
                  )}
                  <button type="button" onClick={() => save(i, false)} className="h-9 rounded-md border border-border px-3">
                    Take off sale
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!(typed !== "" ? Number(typed) > 0 : (i.price ?? 0) > 0)}
                  onClick={() => save(i, true)}
                  className="h-9 rounded-md bg-primary px-3 text-primary-foreground disabled:opacity-50"
                >
                  Put on sale
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {shown.length > 0 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>
            Showing {at * size + 1}–{Math.min(shown.length, at * size + size)} of {shown.length} item{shown.length === 1 ? "" : "s"}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1">
              Per page
              <select aria-label="Items per page" className="h-9 rounded-lg border border-border bg-white px-2 text-sm" value={size} onChange={(e) => (setSize(Number(e.target.value)), setPage(0))}>
                {SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" disabled={at <= 0} onClick={() => setPage(at - 1)} className="h-9 rounded-lg border border-border px-3 text-sm disabled:opacity-40">
              Previous
            </button>
            <span aria-live="polite" className="px-1 text-sm">
              Page {at + 1} of {last + 1}
            </span>
            <button type="button" disabled={at >= last} onClick={() => setPage(at + 1)} className="h-9 rounded-lg border border-border px-3 text-sm disabled:opacity-40">
              Next
            </button>
          </span>
        </nav>
      )}
    </section>
  );
}
