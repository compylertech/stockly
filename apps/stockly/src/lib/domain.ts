// The engine: record types, rules no organisation can switch off, projections,
// formatting and page access. Pure functions only, so it can move server-side.

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export const PERMISSIONS = {
  "stock.receive": "Receive stock",
  "stock.use": "Record use, sales and waste",
  "stock.transfer": "Transfer between locations",
  "stock.return": "Return to supplier",
  "stock.all_depts": "Act on every department's stock",
  "catalogue.manage": "Manage catalogue",
  "count.submit": "Submit stock counts",
  "approval.decide": "Approve requests (never own)",
  "reusable.move": "Move reusable items",
  "reusable.receive": "Add new reusable items",
  "checklist.submit": "Submit checklists",
  "issue.report": "Report issues",
  "issue.manage": "Update and resolve issues",
  "asset.manage": "Register and update equipment",
  "space.manage": "Set up spaces and checklists",
  "settings.manage": "Administer workspace, staff and roles",
  "checklist.view": "See space status and issues",
  "room.supply": "Supply spaces from stock (kits, amenities)",
  "pos.sell": "Sell at the till",
  "pos.manage": "Set till prices, see every sale",
  "pos.tax": "Set up tax rates and groups for the till",
  "pos.void": "Ask to void sent lines and sales",
  "pos.refund": "Ask to refund sales",
  "pos.room_charge": "Charge a tab to a guest's room",
  "pos.reports": "See every till's sales and shifts",
} as const;

export type Permission = keyof typeof PERMISSIONS;

export interface Role {
  key: string;
  label: string;
  lead?: boolean;
  perms: Permission[];
}

export type ApprovalRule = "always" | { above: number };

export interface MoveType {
  key: string;
  label: string;
  perm: Permission;
  from?: boolean;
  to?: boolean;
  approval?: ApprovalRule;
  reason?: boolean;
}

export interface ReusableState {
  key: string;
  color: string;
  home?: boolean;
  writeOff?: boolean;
  /** Where pieces go when they are issued or dispatched. Without one, the state after the home state. */
  issued?: boolean;
  /** The stock location where pieces in this state are kept. Every state but a write-off has one, or none does. */
  store?: string;
}

export interface TemplateLine {
  n: string;
  e: number;
}

export interface ChecklistTemplate {
  key: string;
  name?: string;
  lines: TemplateLine[];
}

export interface Space {
  id: string;
  name: string;
  kind: string;
  template: string;
  archived?: boolean;
}

export interface Labels {
  consumables: string;
  department: string;
  departments: string;
  location: string;
  locations: string;
  space: string;
  spaces: string;
  checklist: string;
  checklists: string;
  checklistsNav: string;
  reusable: string;
  reusableNav: string;
  assetsNav: string;
  recipesNav: string;
}

export interface Modules {
  reusables: boolean;
  checklists: boolean;
  assets: boolean;
  recipes: boolean;
}

export type TemplateKey = "hospitality" | "warehouse";

export interface OrgConfig {
  id: string;
  name: string;
  short: string;
  template: TemplateKey;
  industry: string;
  tagline: string;
  currency: string;
  timezone: string;
  locale: string;
  labels: Labels;
  modules: Modules;
  /** Records come from the server, which can only do some of what the demo does. */
  remote?: boolean;
  departments: string[];
  locations: { id: string; name: string }[];
  units: string[];
  roles: Role[];
  moveTypes: MoveType[];
  reusableStates: ReusableState[];
  reusableQuick: { from: string; to: string; label: string }[];
  checklistTypes: string[];
  checklistTemplates: ChecklistTemplate[];
  spaces: Space[];
  issueAreas: string[];
  assetPlaces: string[];
  assetCategories: string[];
  spaceKinds: string[];
}

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export interface User {
  id: string;
  name: string;
  role: string;
  dept: string;
  email?: string;
  active?: boolean;
}

export interface Item {
  id: string;
  sku: string;
  name: string;
  dept: string;
  unit: string;
  reorder: number;
  exp: boolean;
  home: string;
  cost: number;
  /** Whether the state of each piece is followed (clean, in rooms, in the wash…). Moves then go through the linen screen. */
  track?: boolean;
  /** Kept when tracked: the size this stock item is, such as a bed linen size. */
  size?: string;
}

export type Status = "posted" | "pending" | "rejected";

export interface Move {
  id: string;
  no: number;
  ts: number;
  actor: string;
  type: string;
  item: string;
  qty: number;
  from: string;
  to: string;
  batch: string;
  expiry: string;
  ref: string;
  reason: string;
  status: Status;
  approver: string;
  decidedAt?: number;
  /** Why an approver rejected it. */
  note?: string;
  /** Fixes how reports class it, once the type's rule has changed since it was posted. */
  writeOff?: boolean;
  /** The space the stock went into. */
  space?: string;
  /** Id of the movement this one cancels. */
  reverses?: string;
  /** For a tracked item: the change of state this posting was, such as "Clean store → In rooms". */
  state?: string;
}

export interface RType {
  id: string;
  name: string;
}

export interface RItem {
  id: string;
  type: string;
  name: string;
  size: string;
  /** A stock item whose state is followed, as opposed to an older piece added only on the linen screen. */
  tracked?: boolean;
}

export interface REvent {
  id: string;
  no: number;
  ts: number;
  actor: string;
  item: string;
  qty: number;
  from: string;
  to: string;
  ref: string;
  reason: string;
  status: Status;
  approver: string;
  decidedAt?: number;
  note?: string;
}

export interface HistoryNote {
  ts: number;
  by: string;
  note: string;
}

/** A request to take equipment off the register. Another person decides it. */
export interface Retirement {
  id: string;
  ts: number;
  actor: string;
  reason: string;
  status: Status;
  approver: string;
  decidedAt?: number;
  note?: string;
}

export interface Asset {
  /** The server's id for it; the demo identifies equipment by code. */
  id?: string;
  code: string;
  name: string;
  where: string;
  serial: string;
  cond: string;
  inst: boolean;
  category: string;
  cost?: number;
  model?: string;
  purchased?: string;
  retired?: { ts: number; by: string; reason: string };
  retirements?: Retirement[];
  hist: HistoryNote[];
}

export interface Recipe {
  id: string;
  name: string;
  kind: "menu" | "kit";
  dept: string;
  output?: string;
  lines: { item: string; qty: number }[];
  active: boolean;
  editedBy?: string;
  activatedBy?: string;
  activatedAt?: number;
}

export type CountKind = "stock" | "reusable" | "asset";

export interface CountLine {
  item: string;
  batch: string;
  exp: number;
  cnt: number;
  found?: boolean;
  cond?: string;
  note?: string;
}

export interface Count {
  id: string;
  no: string;
  ts: number;
  actor: string;
  kind?: CountKind;
  loc: string;
  blind?: boolean;
  /** Only some lines were counted (department filter), so the area stays due. */
  partial?: boolean;
  status?: "Draft" | "Submitted";
  lines: CountLine[];
}

export interface InspectionLine {
  /** Item name, expected and found quantities. */
  n: string;
  e: number;
  f: number;
  /** Working. */
  w: boolean;
  /** Installed. */
  i: boolean;
  /** Undamaged; absent means intact. */
  intact?: boolean;
  note: string;
}

export interface Inspection {
  id: string;
  no: number;
  space: string;
  ts: number;
  type: string;
  actor: string;
  lines: InspectionLine[];
}

export type IssueStatus = "Open" | "In repair" | "Resolved";

export interface Issue {
  id: string;
  no: number;
  ts: number;
  area: string;
  item: string;
  kind: string;
  qty: number;
  detail: string;
  by: string;
  src: string;
  status: IssueStatus;
  /** Who is expected to deal with it. */
  assignee?: string;
  hist: HistoryNote[];
}

export interface AuditEntry {
  ts: number;
  actor: string;
  action: string;
  detail: string;
}

export const STATE_VERSION = 4;

export interface WorkspaceState {
  v: number;
  sampleRev?: number;
  /** Last number issued; every record number and generated id comes from it. */
  seq: number;
  /** Signed-in user id. */
  cur: string | null;
  cfg: OrgConfig;
  users: User[];
  items: Item[];
  rtypes: RType[];
  ritems: RItem[];
  assets: Asset[];
  recipes: Recipe[];
  mv: Move[];
  revents: REvent[];
  insp: Inspection[];
  inc: Issue[];
  counts: Count[];
  audit: AuditEntry[];
}

// ---------------------------------------------------------------------------
// Engine constants
// ---------------------------------------------------------------------------

export const DAY = 864e5;
export const COUNT_DUE_DAYS = 30;
export const NEAR_EXPIRY_DAYS = 30;
/** `from` of a reusable event that adds newly purchased pieces. */
export const NEW_STOCK = "New stock";

export const ADJUST_TYPE: MoveType = { key: "adjust", label: "Count adjustment", perm: "count.submit", approval: "always" };
export const RECIPE_TYPE: MoveType = { key: "recipe", label: "Used by recipe sales", perm: "stock.use", from: true };
export const KIT_USE_TYPE: MoveType = { key: "kit-use", label: "Used in kits", perm: "stock.use", from: true };
export const KIT_MAKE_TYPE: MoveType = { key: "kit-make", label: "Kits assembled", perm: "stock.use", to: true };
export const REVERSAL_TYPE: MoveType = { key: "reversal", label: "Reversal", perm: "stock.use", approval: "always", reason: true };
const ENGINE_TYPES = [ADJUST_TYPE, RECIPE_TYPE, KIT_USE_TYPE, KIT_MAKE_TYPE, REVERSAL_TYPE];

// ---------------------------------------------------------------------------
// Formatting (follows the open workspace's locale, time zone and currency)
// ---------------------------------------------------------------------------

const format = { locale: "en-GB", timeZone: "Africa/Accra", currency: "GHS" };

export function setFormat(cfg: Pick<OrgConfig, "locale" | "timezone" | "currency">): void {
  format.locale = cfg.locale || "en-GB";
  format.timeZone = cfg.timezone;
  format.currency = cfg.currency;
}

export const round3 = (n: number): number => Math.round(n * 1000) / 1000;

/** Quantity: thousands separators, up to 3 decimals. */
export const fq = (n: number): string => round3(n).toLocaleString(format.locale, { maximumFractionDigits: 3 });

export const money = (n: number): string =>
  new Intl.NumberFormat(format.locale, { style: "currency", currency: format.currency, maximumFractionDigits: 0 }).format(n);

const dateFormat = (options: Intl.DateTimeFormatOptions) => (ts: number) =>
  new Intl.DateTimeFormat(format.locale, { timeZone: format.timeZone, ...options }).format(ts);

export const fd = dateFormat({ day: "2-digit", month: "short", year: "numeric" });
export const fdt = dateFormat({ day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
export const fBusinessDate = dateFormat({ weekday: "short", day: "2-digit", month: "short", year: "numeric" });
export const isoDay = (ts: number): string => new Date(ts).toISOString().slice(0, 10);

/** Hour of the day (0–23) in the workspace time zone. */
export const hourNow = (): number =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: format.timeZone, hour: "numeric", hourCycle: "h23" }).format(Date.now()));

export function fRel(ts: number): string {
  const minutes = Math.round((Date.now() - ts) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
}

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

export const moveType = (s: WorkspaceState, key: string): MoveType =>
  ENGINE_TYPES.find((t) => t.key === key) ?? s.cfg.moveTypes.find((t) => t.key === key) ?? { key, label: key, perm: "stock.use" };

/** Sale, recipe and dispatch references share one family, so a POS ticket cannot be deducted twice. */
export const refFamily = (type: string): string => (type === "sale" || type === "recipe" || type === "dispatch" ? "sales" : type);

export const roleOf = (s: WorkspaceState, key: string): Role => s.cfg.roles.find((r) => r.key === key) ?? { key, label: key, perms: [] };
export const userName = (s: WorkspaceState, id: string): string => s.users.find((u) => u.id === id)?.name ?? "—";
export const itemById = (s: WorkspaceState, id: string): Item | undefined => s.items.find((i) => i.id === id);
export const locationName = (s: WorkspaceState, id: string): string => s.cfg.locations.find((l) => l.id === id)?.name ?? (id || "—");
export const spaceName = (s: WorkspaceState, id: string): string => s.cfg.spaces.find((x) => x.id === id)?.name ?? id;

export const reusableName = (s: WorkspaceState, id: string): string => {
  const item = s.ritems.find((r) => r.id === id);
  return item ? (item.size ? `${item.name} · ${item.size}` : item.name) : id;
};

/** A stock item's name, with its size when it is one of several sizes of the same thing. */
export const itemLabel = (item: Pick<Item, "name" | "size">): string => (item.size ? `${item.name} · ${item.size}` : item.name);

export const activeSpaces = (s: WorkspaceState): Space[] => s.cfg.spaces.filter((x) => !x.archived);
export const activeUsers = (s: WorkspaceState): User[] => s.users.filter((u) => u.active !== false);

export const templateName = (t: ChecklistTemplate): string => t.name ?? t.key.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

export const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30) || "x";

export const homeState = (s: WorkspaceState): string => (s.cfg.reusableStates.find((x) => x.home) ?? s.cfg.reusableStates[0]).key;
/** Whether every state pieces can be in is tied to a stock location, which following an item's state needs. */
export const statesLinked = (s: WorkspaceState): boolean => {
  const placed = s.cfg.reusableStates.filter((x) => !x.writeOff);
  return placed.length > 0 && placed.every((x) => !!x.store);
};
/** The state pieces go to when issued: the one the template marks for it, or the one after the home state. */
export function issuedState(s: WorkspaceState): string {
  const states = s.cfg.reusableStates;
  const home = states.find((x) => x.home) ?? states[0];
  return (states.find((x) => x.issued && !x.writeOff) ?? states.find((x) => !x.writeOff && x !== home) ?? home).key;
}

/** What a stock movement does to the state of a tracked item, in words, for the form that records it. */
export function stateNote(s: WorkspaceState, type: MoveType): string {
  const states = s.cfg.reusableStates;
  const home = (states.find((x) => x.home) ?? states[0]).key;
  const inUse = issuedState(s);
  const lost = states.find((x) => x.writeOff)?.key;
  if (type.to && !type.from) return `New pieces arrive “${home}”.`;
  if (type.key === "ret") return lost ? `Pieces leave stock and are “${lost}”, as returned to the supplier.` : "";
  if (isWriteOffType(type)) return lost ? `Pieces leave stock and are “${lost}”, as wastage.` : "";
  if (type.from && type.to) return `Out of “${home}” they go “${inUse}”, to that state's store. From anywhere else their state stays as it is, so they can only go to that state's store.`;
  if (type.from) return `Pieces issued go “${inUse}”, and move to that state's store.`;
  return "";
}

export const writeOffState = (s: WorkspaceState): string => s.cfg.reusableStates.find((x) => x.writeOff)?.key ?? "";

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export const hasPerm = (s: WorkspaceState, user: User, perm: Permission): boolean => roleOf(s, user.role).perms.includes(perm);

/** People an issue can be given to: anyone active who may manage issues. */
export const issueAssignees = (s: WorkspaceState): User[] => activeUsers(s).filter((u) => hasPerm(s, u, "issue.manage"));

export type Page = "dashboard" | "stock" | "recipes" | "reusables" | "checklists" | "assets" | "counts" | "approvals" | "reports" | "settings";

/** Drives the sidebar, route guards and alert filtering. */
export function pageAccess(s: WorkspaceState, user: User): Record<Page, boolean> {
  const can = (p: Permission) => hasPerm(s, user, p);
  const modules = s.cfg.modules;
  const approver = can("approval.decide");
  const stockPerms: Permission[] = ["stock.receive", "stock.use", "stock.transfer", "stock.return"];
  // Only these screens have anything behind them on the server so far.
  if (user && s.cfg.remote)
    return {
      dashboard: true,
      stock: stockPerms.some(can) || approver,
      approvals: approver,
      recipes:
        s.cfg.modules.recipes &&
        (can("catalogue.manage") || approver || (can("stock.use") && (can("stock.all_depts") || s.recipes.some((r) => r.dept === user.dept)))),
      reusables: s.cfg.modules.reusables && (can("reusable.move") || can("reusable.receive") || approver),
      checklists:
        s.cfg.modules.checklists && (can("checklist.submit") || can("checklist.view") || can("space.manage") || can("issue.manage") || can("room.supply")),
      assets: s.cfg.modules.assets && (can("asset.manage") || approver),
      counts: can("count.submit") || approver || (s.cfg.modules.assets && can("asset.manage")),
      reports: approver || can("catalogue.manage"),
      settings: can("settings.manage"),
    };
  return {
    dashboard: true,
    stock: stockPerms.some(can) || can("catalogue.manage") || can("count.submit") || approver,
    recipes:
      modules.recipes && (can("catalogue.manage") || approver || (can("stock.use") && (can("stock.all_depts") || s.recipes.some((r) => r.dept === user.dept)))),
    reusables: modules.reusables && (can("reusable.move") || can("reusable.receive") || approver),
    checklists:
      modules.checklists && (can("checklist.submit") || can("checklist.view") || can("space.manage") || can("issue.manage") || can("room.supply") || approver),
    assets: modules.assets && (can("asset.manage") || approver),
    counts: can("count.submit") || approver || (modules.assets && can("asset.manage")),
    approvals: approver,
    reports: approver || can("settings.manage") || can("catalogue.manage"),
    settings: can("settings.manage") || can("space.manage"),
  };
}

export const pageOfPath = (path: string): Page => (path.split("/")[2] || "dashboard") as Page;

/** Without "act on every department", a person may only move their own department's items. */
export function canMoveItem(s: WorkspaceState, user: User, item: Item, type: MoveType): boolean {
  if (!hasPerm(s, user, type.perm)) return false;
  return hasPerm(s, user, "stock.all_depts") || item.dept === user.dept;
}

/** Write-offs are the types that always need approval and a reason. */
export const isWriteOffType = (type: MoveType): boolean => type.approval === "always" && !!type.reason;

export const needsApproval = (type: MoveType, qty: number): boolean => (type.approval ? type.approval === "always" || qty > type.approval.above : false);

// ---------------------------------------------------------------------------
// Projections
// ---------------------------------------------------------------------------

/** The reversal of a movement that is waiting or approved. */
export const reversalOf = (s: WorkspaceState, id: string): Move | undefined => s.mv.find((m) => m.reverses === id && m.status !== "rejected");

/**
 * Movements that still count as having happened: neither a reversal nor reversed.
 * Balances use every posted movement; figures about use and loss use these.
 */
export function standingMoves(s: WorkspaceState): Move[] {
  const undone = new Set(s.mv.filter((m) => m.reverses && m.status === "posted").map((m) => m.reverses));
  return s.mv.filter((m) => !m.reverses && !undone.has(m.id));
}

/**
 * Whether this person may ask to reverse a movement. Count adjustments are put
 * right by counting again, and recipe and kit entries only make sense together.
 */
export function mayReverse(s: WorkspaceState, user: User, move: Move): boolean {
  // An opening balance is the screen's own line for older history, not an entry that can be undone.
  if (
    move.id.startsWith("opening-") ||
    move.status !== "posted" ||
    [ADJUST_TYPE, RECIPE_TYPE, KIT_USE_TYPE, KIT_MAKE_TYPE, REVERSAL_TYPE].some((t) => t.key === move.type)
  )
    return false;
  if (reversalOf(s, move.id)) return false;
  const item = itemById(s, move.item);
  // A tracked item's pieces are put right by moving them between states, not by undoing a posting.
  if (item?.track) return false;
  return !!item && (hasPerm(s, user, "approval.decide") || canMoveItem(s, user, item, moveType(s, move.type)));
}

/** A stock count taken since the movement, which may already have corrected it. */
export const countedSince = (s: WorkspaceState, move: Move): Count | undefined =>
  s.counts.find(
    (c) =>
      (c.kind ?? "stock") === "stock" &&
      c.status !== "Draft" &&
      c.ts > move.ts &&
      (c.loc === move.from || c.loc === move.to) &&
      c.lines.some((l) => l.item === move.item && l.batch === move.batch),
  );

/** Posted balances keyed `item|location|batch`. */
export type Balances = Map<string, number>;

export function balances(s: WorkspaceState): Balances {
  const out: Balances = new Map();
  const add = (item: string, loc: string, batch: string, qty: number) => {
    const key = `${item}|${loc}|${batch}`;
    out.set(key, round3((out.get(key) || 0) + qty));
  };
  for (const m of s.mv) {
    if (m.status !== "posted") continue;
    if (m.to) add(m.item, m.to, m.batch, m.qty);
    if (m.from) add(m.item, m.from, m.batch, -m.qty);
  }
  return out;
}

export const balanceAt = (s: WorkspaceState, item: string, loc: string, batch = "", map = balances(s)): number => map.get(`${item}|${loc}|${batch}`) || 0;

export function onHand(s: WorkspaceState, item: string, map = balances(s)): number {
  let total = 0;
  for (const [key, qty] of map) if (key.split("|")[0] === item) total += qty;
  return round3(total);
}

export const stockValue = (s: WorkspaceState, map = balances(s)): number =>
  s.items.reduce((sum, item) => sum + onHand(s, item.id, map) * unitCost(s, item.id), 0);

export const batchExpiry = (s: WorkspaceState, batch: string): string => s.mv.find((m) => m.type === "receive" && m.batch === batch)?.expiry || "";

export const daysUntil = (date: string): number => Math.ceil((Date.parse(date) - Date.now()) / DAY);

export interface PlanLine {
  loc: string;
  batch: string;
  qty: number;
}

/**
 * First-expiry-first-out: which batches to take `qty` of an item from.
 * `from: "*"` takes from wherever the item is stocked. Returns null when short.
 */
export function fefo(s: WorkspaceState, item: string, qty: number, from: string, map = balances(s)): PlanLine[] | null {
  const home = itemById(s, item)?.home;
  const lots = [...map]
    .filter(([key, q]) => q > 0 && key.startsWith(from === "*" ? `${item}|` : `${item}|${from}|`))
    .map(([key, q]) => {
      const [, loc, batch] = key.split("|");
      return { loc, batch, qty: q, expiry: batch ? batchExpiry(s, batch) : "" };
    })
    // Undated stock goes last; on a tie, the item's own store first.
    .sort((a, b) => (a.expiry || "9").localeCompare(b.expiry || "9") || Number(b.loc === home) - Number(a.loc === home));

  let left = round3(qty);
  if (round3(lots.reduce((sum, lot) => sum + lot.qty, 0)) < left) return null;
  const plan: PlanLine[] = [];
  for (const lot of lots) {
    if (left <= 0) break;
    const take = round3(Math.min(lot.qty, left));
    plan.push({ loc: lot.loc, batch: lot.batch, qty: take });
    left = round3(left - take);
  }
  return plan;
}

/** Pieces of each reusable size per state, plus `own` (total ever added). */
export function reusablePositions(s: WorkspaceState): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const r of s.ritems) out[r.id] = { own: 0, ...Object.fromEntries(s.cfg.reusableStates.map((x) => [x.key, 0])) };
  for (const e of s.revents) {
    if (e.status !== "posted") continue;
    const row = out[e.item];
    if (e.from === NEW_STOCK) row.own += e.qty;
    else row[e.from] -= e.qty;
    row[e.to] += e.qty;
  }
  return out;
}

export type Tone = "success" | "warning" | "danger" | "info" | "neutral";

export function spaceStatus(s: WorkspaceState, space: Space): { label: string; tone: Tone; open: number; last?: Inspection } {
  const open = s.inc.filter((i) => i.area === space.name && i.status !== "Resolved").length;
  const last = s.insp.filter((i) => i.space === space.id).sort((a, b) => b.ts - a.ts)[0];
  if (open) return { label: "Issue reported", tone: "danger", open, last };
  if (!last || Date.now() - last.ts > DAY) return { label: "Check due", tone: "warning", open, last };
  return { label: "Checked", tone: "success", open, last };
}

export const assetPlacesInUse = (s: WorkspaceState): string[] => [...new Set(s.assets.filter((a) => !a.retired).map((a) => a.where))].sort();

export interface CoverageRow {
  kind: CountKind;
  scope: string;
  label: string;
  last?: Count;
  days: number | null;
  due: boolean;
  holding: number;
}

export function countCoverage(s: WorkspaceState): CoverageRow[] {
  const map = balances(s);
  const positions = reusablePositions(s);
  const row = (kind: CountKind, scope: string, label: string, holding: number): CoverageRow => {
    const last = s.counts.filter((c) => (c.kind ?? "stock") === kind && c.loc === scope && c.status !== "Draft" && !c.partial).sort((a, b) => b.ts - a.ts)[0];
    const days = last ? Math.floor((Date.now() - last.ts) / DAY) : null;
    return { kind, scope, label, last, days, due: holding > 0 && (days == null || days >= COUNT_DUE_DAYS), holding };
  };
  const rows = s.cfg.locations.map((loc) => row("stock", loc.id, loc.name, [...map].filter(([key, qty]) => key.split("|")[1] === loc.id && qty > 0).length));
  if (s.cfg.modules.reusables)
    for (const state of s.cfg.reusableStates.filter((x) => !x.writeOff))
      rows.push(
        row(
          "reusable",
          state.key,
          state.key,
          s.ritems.reduce((sum, r) => sum + (positions[r.id]?.[state.key] ?? 0), 0),
        ),
      );
  if (s.cfg.modules.assets)
    for (const place of assetPlacesInUse(s)) rows.push(row("asset", place, place, s.assets.filter((a) => !a.retired && a.where === place).length));
  return rows;
}

export interface Alert {
  kind: string;
  tone: Tone;
  text: string;
  to: string;
  when?: number;
}

export function alerts(s: WorkspaceState): Alert[] {
  const out: Alert[] = [];
  const map = balances(s);
  const pending = pendingCount(s);
  if (pending)
    out.push({ kind: "Approval", tone: "info", text: `${pending} request${pending > 1 ? "s" : ""} waiting for an independent reviewer`, to: "/app/approvals" });

  for (const issue of s.inc.filter((i) => i.status !== "Resolved"))
    out.push({
      kind: issue.kind,
      tone: issue.kind === "Not installed" ? "warning" : "danger",
      text: `${issue.area} · ${issue.item}${issue.qty > 1 ? ` ×${issue.qty}` : ""}`,
      to: "/app/checklists",
      when: issue.ts,
    });

  for (const [key, qty] of map) {
    const [itemId, loc, batch] = key.split("|");
    if (!batch || qty <= 0) continue;
    const expiry = batchExpiry(s, batch);
    if (!expiry) continue;
    const days = daysUntil(expiry);
    if (days > NEAR_EXPIRY_DAYS) continue;
    const item = itemById(s, itemId)!;
    out.push({
      kind: days < 0 ? "Expired" : "Near expiry",
      tone: days < 0 ? "danger" : "warning",
      text: `${item.name} · batch ${batch} · ${fq(qty)} ${item.unit} at ${locationName(s, loc)} · ${days} days left`,
      to: "/app/stock",
    });
  }

  for (const item of s.items) {
    const qty = onHand(s, item.id, map);
    if (qty <= item.reorder)
      out.push({ kind: "Low stock", tone: "warning", text: `${item.name} · ${fq(qty)} ${item.unit} left (reorder at ${fq(item.reorder)})`, to: "/app/stock" });
  }

  const due = countCoverage(s).filter((c) => c.due);
  if (due.length)
    out.push({
      kind: "Count due",
      tone: "warning",
      text: `${due.length} area${due.length > 1 ? "s are" : " is"} due a physical count: ${due
        .slice(0, 3)
        .map((c) => c.label)
        .join(", ")}${due.length > 3 ? "…" : ""}`,
      to: "/app/counts",
    });

  if (s.cfg.modules.checklists)
    for (const space of activeSpaces(s))
      if (spaceStatus(s, space).label === "Check due")
        out.push({
          kind: "Check due",
          tone: "warning",
          text: `${space.name}: no ${s.cfg.labels.checklist.toLowerCase()} in the last 24 hours`,
          to: "/app/checklists",
        });

  return out;
}

export const pendingRetirement = (asset: Asset): Retirement | undefined => asset.retirements?.find((r) => r.status === "pending");

export const pendingCount = (s: WorkspaceState): number =>
  s.mv.filter((m) => m.status === "pending").length +
  s.revents.filter((e) => e.status === "pending").length +
  s.assets.filter((a) => pendingRetirement(a)).length;

/** Issues raised for a piece of equipment carry its code in the item or the detail. */
export const hasOpenAssetIssue = (s: WorkspaceState, code: string): boolean =>
  s.inc.some((i) => i.status !== "Resolved" && (i.detail.includes(code) || i.item.endsWith(`(${code})`)));

/** Whether this person may count the item: their own department's, unless they cover every department. */
export const mayCountItem = (s: WorkspaceState, user: User, item: Item): boolean => !item.track && (hasPerm(s, user, "stock.all_depts") || item.dept === user.dept);

/** The gaps one checklist line reveals, each of which becomes its own finding. */
export function lineGaps(line: InspectionLine): { kind: string; qty: number }[] {
  const gaps: { kind: string; qty: number }[] = [];
  if (line.f < line.e) gaps.push({ kind: "Missing / not observed", qty: line.e - line.f });
  if (line.f > 0 && !line.i) gaps.push({ kind: "Not installed", qty: line.f });
  if (line.f > 0 && !line.w) gaps.push({ kind: "Not working", qty: line.f });
  if (line.f > 0 && line.intact === false) gaps.push({ kind: "Damaged", qty: line.f });
  return gaps;
}

/** One finding per gap in a submitted checklist. Advances the workspace sequence. */
export function findingsFrom(s: WorkspaceState, inspection: Inspection): Issue[] {
  const area = spaceName(s, inspection.space);
  return inspection.lines.flatMap((line) =>
    lineGaps(line).map(({ kind, qty }) => {
      s.seq += 1;
      return {
        id: "x" + s.seq,
        no: s.seq,
        ts: inspection.ts,
        area,
        item: line.n,
        kind,
        qty,
        detail: line.note || `${inspection.type} #${inspection.no}`,
        by: inspection.actor,
        src: s.cfg.labels.checklist,
        status: "Open" as const,
        hist: [],
      };
    }),
  );
}

/** Next code for a category, e.g. REF-002 for the second refrigerator registered this way. */
export function nextAssetCode(s: WorkspaceState, category: string): string {
  const prefix =
    category
      .replace(/[^a-z]/gi, "")
      .slice(0, 3)
      .toUpperCase() || "EQP";
  const used = s.assets.flatMap((a) => (a.code.startsWith(prefix + "-") ? [parseInt(a.code.slice(prefix.length + 1), 10) || 0] : []));
  return `${prefix}-${String(Math.max(0, ...used) + 1).padStart(3, "0")}`;
}

/** Everywhere equipment can live: spaces, other equipment places and stock locations. */
export const equipmentPlaces = (s: WorkspaceState): string[] => [
  ...new Set([...activeSpaces(s).map((x) => x.name), ...s.cfg.assetPlaces, ...s.cfg.locations.map((l) => l.name)]),
];

// ---------------------------------------------------------------------------
// Room supplies: ordinary stock issues that know which space they went into
// ---------------------------------------------------------------------------

/** Stock put into a space, newest first. Rejected requests never arrived. */
export const spaceSupplies = (s: WorkspaceState, spaceId: string): Move[] =>
  standingMoves(s)
    .filter((m) => m.space === spaceId && m.status !== "rejected")
    .sort((a, b) => b.ts - a.ts || b.no - a.no);

/** Takes stock out of a store without delivering it to another one. */
export const leavesStore = (type: MoveType): boolean => !!type.from && !type.to;

/** Movement types that can supply a space straight away: no approval, no required reason, not a supplier return. */
export const suppliesSpaces = (type: MoveType): boolean => leavesStore(type) && !type.approval && !type.reason && type.key !== "ret";

export const supplyType = (s: WorkspaceState): MoveType | undefined => s.cfg.moveTypes.find(suppliesSpaces);

const activeKit = (s: WorkspaceState, itemId: string) => s.recipes.find((r) => r.kind === "kit" && r.active && r.output === itemId);

export const isKit = (s: WorkspaceState, itemId: string): boolean => !!activeKit(s, itemId);

/**
 * What one unit is worth. A kit without a cost of its own is worth what goes into
 * it, whether or not its recipe is active: pausing a recipe must not rewrite past figures.
 */
export function unitCost(s: WorkspaceState, itemId: string, seen: string[] = []): number {
  const item = itemById(s, itemId);
  if (!item) return 0;
  if (item.cost) return item.cost;
  const kit = activeKit(s, itemId) ?? s.recipes.find((r) => r.kind === "kit" && r.output === itemId);
  if (!kit || seen.includes(itemId)) return 0;
  return kit.lines.reduce((sum, l) => sum + l.qty * unitCost(s, l.item, [...seen, itemId]), 0);
}

/** What a person may put in a space: their department's items and any assembled kit. */
export const supplyItems = (s: WorkspaceState, user: User): Item[] =>
  s.items.filter((i) => hasPerm(s, user, "stock.all_depts") || i.dept === user.dept || isKit(s, i.id));

export const maySupply = (s: WorkspaceState, user: User): boolean => hasPerm(s, user, "room.supply") || hasPerm(s, user, "stock.use");
