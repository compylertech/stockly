// Read-only views over the ledger used by the stock, count and recipe screens.
import {
  DAY,
  NEAR_EXPIRY_DAYS,
  balances,
  batchExpiry,
  daysUntil,
  itemById,
  moveType,
  onHand,
  round3,
  standingMoves,
  type Count,
  type Item,
  type Move,
  type Tone,
  type WorkspaceState,
  unitCost,
} from "./domain";

export interface Lot {
  loc: string;
  batch: string;
  qty: number;
  expiry: string;
  days: number | null;
}

export interface StockRow {
  item: Item;
  lots: Lot[];
  total: number;
  status: { label: string; tone: Tone };
}

/** One row per catalogue item, with the places and batches that hold it. */
export function stockRows(s: WorkspaceState): StockRow[] {
  const map = balances(s);
  return s.items.map((item) => {
    const lots: Lot[] = [...map]
      .filter(([key, qty]) => key.split("|")[0] === item.id && qty !== 0)
      .map(([key, qty]) => {
        const [, loc, batch] = key.split("|");
        const expiry = batch ? batchExpiry(s, batch) : "";
        return { loc, batch, qty, expiry, days: expiry ? daysUntil(expiry) : null };
      })
      .sort((a, b) => (a.expiry || "9").localeCompare(b.expiry || "9"));
    const total = onHand(s, item.id, map);
    const soonest = Math.min(...lots.map((l) => l.days ?? Infinity));
    const status: StockRow["status"] =
      total <= 0
        ? { label: "Out", tone: "danger" }
        : soonest < 0
          ? { label: "Expired", tone: "danger" }
          : soonest <= NEAR_EXPIRY_DAYS
            ? { label: "Near expiry", tone: "warning" }
            : total <= item.reorder
              ? { label: "Low stock", tone: "warning" }
              : { label: "In stock", tone: "success" };
    return { item, lots, total, status };
  });
}

/** +, − or ↔ for a movement's effect on stock. */
export const moveSign = (m: Move): string => (m.from && m.to ? "↔" : m.to ? "+" : "−");

export const countValue = (s: WorkspaceState, count: Count): number =>
  (count.kind ?? "stock") === "stock" ? count.lines.reduce((sum, l) => sum + (l.cnt - l.exp) * unitCost(s, l.item), 0) : 0;

/** Figures for submitted counts since the first of this month. */
export function monthCounts(s: WorkspaceState) {
  const start = Date.parse(new Date().toISOString().slice(0, 8) + "01");
  const done = s.counts.filter((c) => c.status !== "Draft" && c.ts >= start);
  return {
    counts: done.length,
    lines: done.reduce((n, c) => n + c.lines.length, 0),
    value: done.reduce((sum, c) => sum + countValue(s, c), 0),
  };
}

export interface VarianceRow {
  item: Item;
  recipes: number;
  other: number;
  shortage: number;
  /** Shortage as a percentage of recipe use. */
  percent: number | null;
}

/** What recipes say was used, against other recorded use and approved count shortages. */
export function theoreticalVsActual(s: WorkspaceState, days: number): VarianceRow[] {
  const since = Date.now() - days * DAY;
  const ingredients = [...new Set(s.recipes.filter((r) => r.kind === "menu").flatMap((r) => r.lines.map((l) => l.item)))];
  return ingredients.flatMap((id) => {
    const item = itemById(s, id);
    if (!item) return [];
    const moves = standingMoves(s).filter((m) => m.item === id && m.status === "posted" && m.ts >= since);
    const sum = (list: Move[]) => round3(list.reduce((n, m) => n + m.qty, 0));
    const recipes = sum(moves.filter((m) => m.type === "recipe"));
    // Anything else that leaves stock; conversions, counts and transfers are not "use".
    const other = sum(
      moves.filter((m) => {
        if (["recipe", "kit-use", "kit-make", "adjust"].includes(m.type)) return false;
        const type = moveType(s, m.type);
        return !!type.from && !type.to;
      }),
    );
    const shortage = round3(moves.filter((m) => m.type === "adjust").reduce((n, m) => n + (m.from ? m.qty : -m.qty), 0));
    return [{ item, recipes, other, shortage, percent: recipes && shortage > 0 ? (shortage / recipes) * 100 : null }];
  });
}
