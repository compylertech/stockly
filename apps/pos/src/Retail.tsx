import { useCallback, useEffect, useMemo, useState } from "react";
import { PosError, pos, type RetailItem } from "./api";

/** Which stock items are sold at the till as they are, and at what price. For managers. */
export function Retail() {
  const [items, setItems] = useState<RetailItem[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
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
      .sort((a, b) => Number(b.selling) - Number(a.selling) || a.name.localeCompare(b.name));
  }, [items, query]);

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
      <input
        aria-label="Search items"
        className="h-10 w-full rounded-md border border-border bg-white px-3 text-sm sm:w-72"
        placeholder="Search by name or code"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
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
      {items && !items.length && <p className="text-sm text-muted-foreground">There are no stock items yet.</p>}
      <ul className="divide-y divide-border">
        {shown.map((i) => {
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
    </section>
  );
}
