// Calls to Stockly's BFF. The sign-in itself lives in a cookie this code cannot read.
import type { TaxGroupFull, TaxRate, TaxRateInput } from "@stockly/ui";

export interface Me {
  userId: string;
  email: string;
  name: string;
  roles: string[];
  permissions: string[];
  departmentName: string | null;
  /** The parts of the suite the organisation has; none named (null) means all. */
  modules?: string[] | null;
}

/** Quantities are whole numbers of the item's smallest unit; `metadata.factor` of them make one `metadata.unit`. */
export interface WorkspaceSetup {
  name: string;
  shortName: string;
  template: string;
  currency: string;
  timezone: string;
  departments: string[];
  stores: string[];
  roles: { key: string; label: string; abilities: string[] }[];
  linenStates?: { key: string; home?: boolean; writeOff?: boolean; issued?: boolean }[];
}

export interface Access {
  email: string;
  roleKey: string;
  departmentId: string | null;
  storeIds: string[];
  /** Said when HR shows their employment ended: they are employed again. */
  rehire: boolean;
}

/** A staff role and what it allows, as the server holds it. */
export interface RoleView {
  key: string;
  label: string;
  abilities: string[];
  people: number;
}

export interface Staff {
  roles: { key: string; label: string }[];
  people: {
    userId: string;
    name: string;
    email: string;
    roleKey: string;
    departmentId: string | null;
    jobTitle: string | null;
    employmentStatus: string | null;
    /** HR's record, if there is one. */
    profileId: string | null;
    storeIds: string[];
  }[];
  /** Employees HR knows who have no Stockly role. */
  others: {
    userId: string;
    name: string;
    email: string;
    departmentId: string | null;
    jobTitle: string | null;
    employmentStatus: string | null;
    accountOn: boolean;
  }[];
}

export interface Invitation {
  firstName: string;
  lastName: string;
  email: string;
  roleKey: string;
  departmentId: string | null;
  /** Empty: the role's name is used. */
  jobTitle: string | null;
  hireDate: string | null;
  managerUserId: string | null;
  storeIds: string[];
}

export interface ItemFields {
  name: string;
  departmentId: string | null;
  unit: string;
  factor: number;
  reorder: number;
  cost: number;
  home: string;
  /** Follow the state of this item (clean, in rooms…), and the size it is. */
  track: boolean;
  size: string;
}

export interface ServerCount {
  id: string;
  number: string;
  locationId: string;
  status: "DRAFT" | "SUBMITTED";
  blind: boolean;
  partial: boolean;
  createdBy: string;
  createdByName: string | null;
  savedAt: string;
  lines: { itemId: string; expected: number; counted: number | null }[];
}

export interface CountSheet {
  requestId: string;
  draftId: string | null;
  locationId: string;
  blind: boolean;
  partial: boolean;
  submit: boolean;
  lines: ServerCount["lines"];
}

export interface ServerRecipe {
  id: string;
  name: string;
  kind: "menu" | "kit";
  departmentId: string | null;
  outputItemId: string | null;
  active: boolean;
  editedBy: string | null;
  activatedBy: string | null;
  activatedAt: string | null;
  lines: { itemId: string; quantity: number }[];
}

export interface RecipeFields {
  id: string | null;
  name: string;
  kind: "menu" | "kit";
  departmentId: string | null;
  outputItemId: string | null;
  lines: ServerRecipe["lines"];
}

export interface RecipeUse {
  id: string;
  requestId: string;
  count: number;
  fromLocationId: string | null;
  toLocationId: string | null;
  reference: string;
}

export interface Rooms {
  spaces: { id: string; name: string; kind: string; template: string; archived: boolean }[];
  inspections: {
    id: string;
    number: number;
    spaceId: string;
    type: string;
    createdBy: string;
    createdByName: string | null;
    createdAt: string;
    lines: { name: string; expected: number; found: number; working: boolean; installed: boolean; intact?: boolean | null; note?: string | null }[];
  }[];
  issues: {
    id: string;
    number: string;
    area: string;
    item: string;
    kind: string;
    quantity: number;
    detail: string | null;
    source: string;
    status: "Open" | "In repair" | "Resolved";
    createdBy: string | null;
    createdByName: string | null;
    assigneeId: string | null;
    assigneeName: string | null;
    createdAt: string;
    history: { at: string; by: string | null; byName: string | null; note: string | null }[];
  }[];
  managers: { id: string; name: string }[];
}

export interface ServerEquipment {
  assets: {
    id: string;
    code: string;
    name: string;
    place: string;
    serial: string;
    condition: string;
    installed: boolean;
    category: string;
    cost: number | null;
    model: string;
    purchased: string;
    retired: { at: string | null; by: string | null; reason: string } | null;
    retirement: { id: string; at: string; by: string; byName: string | null; reason: string } | null;
    history: { at: string; by: string | null; byName: string | null; note: string | null }[];
  }[];
  counts: {
    id: string;
    number: number;
    place: string;
    createdBy: string;
    createdByName: string | null;
    createdAt: string;
    lines: { assetId: string; found: boolean; condition?: string | null; note?: string | null }[];
  }[];
}

export interface ServerLinen {
  states: { key: string; home: boolean; writeOff: boolean; issued?: boolean; locationId?: string | null }[];
  types: { id: string; name: string }[];
  /** `tracked` marks a stock item whose state is followed; its id is the stock item's id. */
  items: { id: string; typeId: string; size: string; tracked?: boolean; sku?: string }[];
  counts?: {
    id: string;
    number: number;
    state: string;
    status: "DRAFT" | "SUBMITTED";
    blind: boolean;
    createdBy: string;
    createdByName: string | null;
    savedAt: string;
    lines: { itemId: string; expected: number; counted: number | null }[];
  }[];
  events: {
    id: string;
    number: number;
    itemId: string;
    quantity: number;
    from: string | null;
    to: string;
    reference: string | null;
    reason: string | null;
    status: "posted" | "pending" | "rejected";
    createdBy: string;
    createdByName: string | null;
    createdAt: string;
    approvalId: string | null;
    decisionNote: string | null;
    approverName: string | null;
  }[];
}

/** A stretch of history a screen needs. Nothing given means the newest 2,000 movements and 200 audit entries. */
export interface HistoryWindow {
  from?: number;
  to?: number;
  limit?: number;
}

export interface ServerWorkspace {
  /** The person's workspaces, the open one marked. */
  workspaces?: WorkspaceChoice[];
  /** How many movements there are in all in the stretch asked for, however many came back. */
  movementsTotal?: number;
  /** How many audit entries there are in all in the stretch asked for. */
  auditTotal?: number;
  organisation: string;
  /** How the organisation has set Stockly up. Empty if it hasn't. */
  settings: {
    name?: string;
    short?: string;
    template?: string;
    currency?: string;
    timezone?: string;
    tagline?: string;
    locale?: string;
    /** What each kind of movement asks for. */
    moveRules?: Partial<
      Record<"receive" | "use" | "transfer" | "return", { label?: string | null; reason: boolean; approval: "always" | { above: number } | null }>
    >;
    lists?: Record<"units" | "spaceKinds" | "assetCategories" | "assetPlaces" | "issueAreas", string[]>;
    labels?: Record<string, string>;
    modules?: Record<string, boolean>;
    /** Kept once someone changes them; until then the template's. */
    checklistTemplates?: { key: string; name?: string | null; lines: { n: string; e: number }[] }[];
    checklistTypes?: string[];
  };
  me: Me;
  departments: { id: string; name: string }[];
  locations: { id: string; name: string }[];
  stocks: { itemId: string; locationId: string; onHand: number }[];
  items: {
    id: string;
    sku: string;
    name: string;
    department: string | null;
    metadata: { unit?: string; factor?: number; reorder?: number; cost?: number; home?: string; track?: boolean; size?: string };
  }[];
  movements: {
    id: string;
    itemId: string;
    locationId: string;
    type: string;
    quantity: number;
    reason: string | null;
    at: string;
    actorId: string | null;
    actorName: string | null;
    /** Shared by the two halves of a transfer; on a reversal, the entry it cancels. */
    referenceId?: string | null;
  }[];
  waiting: WriteOff[];
  mine: WriteOff[];
  counts?: ServerCount[];
  recipes?: ServerRecipe[];
  rooms?: Rooms;
  equipment?: ServerEquipment;
  linen?: ServerLinen;
  /** The newest audit records, for those who may read them. */
  audit?: { occurredAt: string; actorId: string | null; actorName: string | null; action: string; summary: string | null }[];
}

export interface WriteOff {
  id: string;
  itemId: string;
  locationId: string;
  quantity: number;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedBy: string;
  requestedAt: string;
  mine: boolean;
  decisionNote: string | null;
  /** Set when this asks for a reversal rather than a write-off. */
  reverses?: string | null;
  toLocationId?: string | null;
  /** The stock count a difference came from. */
  reference?: string | null;
  /** What was asked, for a movement: RECEIVE, USE, RETURN or WRITE_OFF. */
  kind?: "RECEIVE" | "USE" | "RETURN" | "WRITE_OFF" | "TRANSFER";
}

/** A workspace the person belongs to, with their role in it. `active` marks the one they are in. */
export interface WorkspaceChoice {
  code: string;
  name: string;
  template: string | null;
  role: string;
  active?: boolean;
  /** The parts of the suite the organisation has, when it has been told which. */
  modules?: string[];
}

/** A void or a refund of a till sale, waiting for someone other than the person who asked. */
export interface TillRequest {
  id: string;
  orderId: string;
  number: string;
  kind: "VOID" | "REFUND" | "SHIFT_DIFFERENCE" | "TAB_VOID";
  reason: string;
  amount: number;
  method: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedBy: string;
  mine: boolean;
  decisionNote: string | null;
  detail?: string | null;
}

export interface Organisation {
  code: string;
  name: string;
}

export interface Line {
  /** One per submission: sending it again does nothing more. */
  requestId: string;
  itemId: string;
  locationId: string;
  quantity: number;
  reason: string;
}

import type { OnlineRow, OnlineTotals } from "@stockly/ui";

/** A stock item as the till's retail list has it. */
export interface PosItem {
  itemId: string;
  sku: string;
  selling: boolean;
  price: number | null;
}

export class ServerError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const UNREACHABLE = "The server couldn't be reached. Try again shortly.";

export async function call<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/bff/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new ServerError("SERVER_UNAVAILABLE", UNREACHABLE);
  }
  const data = await response.json().catch(() => null);
  // A page or proxy error that isn't the BFF's answer counts as unreachable.
  if (!response.ok || !data) throw new ServerError(data?.code ?? "SERVER_UNAVAILABLE", data?.message ?? UNREACHABLE);
  return data as T;
}

/** The sums of one kind of movement, at cost. */
export interface ReportTotals {
  received: number;
  used: number;
  writeOffs: number;
  shortfall: number;
  surplus: number;
  returned: number;
  losses: number;
  lossRate: number;
}

/** A period's stock figures as the server adds them up. */
export interface StockReport {
  now: ReportTotals;
  before: ReportTotals;
  lossReasons: { reason: string; value: number }[];
  lossItems: { itemId: string; name: string; unit: string; value: number; qty: number; mainReason: string }[];
  byDepartment: { department: string; now: ReportTotals; before: ReportTotals }[];
  days: { day: string; used: number; writeOffs: number; shortfall: number }[];
}

/** What is stored for one mode of the workspace's Paystack keys. The secret key is never returned, only a hint of it. */
export interface PaystackCredential {
  mode: "TEST" | "LIVE";
  publicKey: string;
  secretKeyHint: string;
  active: boolean;
  updatedAt: string;
}
export interface PaystackSetup {
  /** TENANT: the workspace's own account takes the money; PLATFORM: the platform's. */
  keysInUse: "TENANT" | "PLATFORM";
  activeMode: "TEST" | "LIVE" | null;
  credentials: PaystackCredential[];
  /** Where Paystack must post its webhooks. */
  webhookUrl: string;
}

/** The tax groups a till can use, and which the workspace uses by default (null: none, prices are final). */
export interface TaxChoice {
  group: string | null;
  groups: { code: string; name: string; taxes: { name: string; rate: number; compound: boolean }[] }[];
}

export const server = {
  taxChoice: () => call<TaxChoice>("pos/tax"),
  setTax: (group: string | null) => call<{ done: boolean }>("pos/tax", { group }),
  taxRates: () => call<TaxRate[]>("pos/tax/rates"),
  saveTaxRate: (rate: TaxRateInput) => call<{ done: boolean }>("pos/tax/rate", rate),
  taxGroups: () => call<TaxGroupFull[]>("pos/tax/groups"),
  saveTaxGroup: (group: { id?: string; name?: string; rateIds: string[] }) => call<{ done: boolean }>("pos/tax/group", group),
  paystack: () => call<PaystackSetup>("payments"),
  paystackAction: (action: "save" | "activate" | "test" | "deactivate" | "remove", change: Record<string, unknown>) =>
    call<PaystackSetup & { ok?: boolean; message?: string }>("payments/" + action, change),
  report: (from: string, to: string, department: string, zone: string) =>
    call<StockReport>(
      "report?" + new URLSearchParams({ from, to, ...(department ? { department } : {}), ...(zone ? { zone } : {}) }).toString(),
    ),
  me: () => call<Me>("me"),
  /** Someone with accounts in several organisations is first asked which. */
  signIn: (email: string, password: string, organisation?: string, remember = false) =>
    call<(Me & { workspaces: WorkspaceChoice[] }) | { choose: WorkspaceChoice[] }>("sign-in", { email, password, organisation, ...(remember && { remember: true }) }),
  workspaces: () => call<{ active: string; workspaces: WorkspaceChoice[] }>("workspaces"),
  switchTo: (organisation: string) => call<Me & { workspaces: WorkspaceChoice[] }>("switch", { organisation }),
  signOut: () => call<{ signedOut: boolean }>("sign-out", {}),
  /** The workspace, with the movements and audit entries of a stretch of history when one is asked for (instants in ms; `limit` movements at most). */
  workspace: (window: HistoryWindow = {}) => {
    const query = [
      window.from !== undefined && `from=${new Date(window.from).toISOString()}`,
      window.to !== undefined && `to=${new Date(window.to).toISOString()}`,
      window.limit !== undefined && `limit=${window.limit}`,
    ]
      .filter(Boolean)
      .join("&");
    return call<ServerWorkspace>("workspace" + (query ? "?" + query : ""));
  },
  staff: () => call<Staff>("staff"),
  roles: () => call<RoleView[]>("roles"),
  addRole: (label: string, copyFrom: string | null) => call<{ done: boolean }>("roles/add", { label, copyFrom }),
  setAbilities: (key: string, abilities: string[]) => call<{ done: boolean }>("roles/abilities", { key, abilities }),
  removeRole: (key: string) => call<{ done: boolean }>("roles/remove", { key }),
  invite: (invitation: Invitation) => call<{ invited: boolean }>("staff", invitation),
  giveAccess: (access: Access) => call<{ given: boolean }>("staff/access", access),
  endEmployment: (profileId: string, reason: string) => call<{ ended: boolean }>("staff/end", { profileId, reason }),
  suspend: (profileId: string, suspended: boolean) => call<{ suspended: boolean }>("staff/suspend", { profileId, suspended }),
  changeStaff: (userId: string, change: Pick<Access, "roleKey" | "departmentId" | "storeIds">) =>
    call<{ changed: boolean }>("staff/change", { userId, ...change }),
  sendLink: (email: string) => call<{ sent: boolean }>("staff/resend", { email }),
  /** Asks for an emailed link to choose a new password. The answer is the same whether or not an account exists. */
  forgotPassword: (email: string) => call<{ sent: boolean }>("forgot", { email }),
  /** Whether an emailed link can still be used. */
  passwordLink: (token: string, organisation: string) => call<{ valid: boolean }>(`password-link?token=${encodeURIComponent(token)}&organisation=${encodeURIComponent(organisation)}`),
  setPassword: (token: string, organisation: string, password: string) => call<{ set: boolean }>("password", { token, organisation, password }),
  addItem: (item: ItemFields & { sku: string }) => call<{ saved: boolean }>("items", item),
  changeItem: (item: ItemFields & { id: string }) => call<{ saved: boolean }>("item-update", item),
  /** Paystack checkouts the till started, where each went, and settling the ones on no sale. */
  onlineUnclaimed: () => call<OnlineRow[]>("pos/online-unclaimed"),
  onlineReport: (from: string, to: string) => call<{ rows: OnlineRow[]; totals: OnlineTotals }>(`pos/online-report?from=${from}&to=${to}`),
  onlineCheck: (reference: string) => call<unknown>("pos/online-status?reference=" + encodeURIComponent(reference)),
  onlineRefund: (reference: string, note: string) => call<{ done: boolean }>("pos/online-refund", { reference, ...(note && { note }) }),
  onlineHandled: (reference: string, note: string) => call<{ done: boolean }>("pos/online-handled", { reference, note }),
  /** Which stock items are on sale at the till. Only people who manage the POS may ask. */
  posItems: () => call<PosItem[]>("pos/retail"),
  /** Puts a stock item on sale at the till at a price, or takes it off. */
  setPos: (itemId: string, selling: boolean, price: number | null) => call<{ done: boolean }>("pos/retail", { itemId, selling, price }),
  setUp: (setup: WorkspaceSetup) => call<{ setUp: boolean }>("workspace-setup", setup),
  equipment: (action: string, change: unknown) => call<{ done: boolean }>("equipment/" + action, change),
  linen: (action: string, change: unknown) => call<{ done: boolean }>("linen/" + action, change),
  tillRequests: () => call<TillRequest[]>("pos/undo/waiting"),
  decideTill: (id: string, approve: boolean, note: string) => call<{ decided: boolean }>("pos/decide", { id, approve, note }),
  settings: (action: string, change: unknown) => call<{ done: boolean }>("settings/" + action, change),
  room: (action: string, change: unknown) => call<{ done: boolean }>("rooms/" + action, change),
  saveRecipe: (recipe: RecipeFields) => call<{ saved: boolean }>("recipes", recipe),
  activateRecipe: (id: string, active: boolean) => call<{ active: boolean }>("recipes/active", { id, active }),
  useRecipe: (use: RecipeUse) => call<{ recorded: boolean }>("recipes/use", use),
  count: (sheet: CountSheet) => call<{ saved: boolean }>("counts", sheet),
  discardCount: (id: string) => call<{ discarded: boolean }>("counts/discard", { id }),
  reverse: (requestId: string, movementId: string, reason: string) => call<{ waiting: boolean }>("reversals", { requestId, movementId, reason }),
  record: (line: Line & { kind: "USE" | "RECEIVE" | "TRANSFER" | "RETURN"; toLocationId?: string }) =>
    call<{ onHand: number; alreadyRecorded: boolean; waiting: boolean }>("movements", line),
  askWriteOff: (line: Line) => call<{ waiting: boolean }>("write-offs", line),
  decide: (id: string, approve: boolean, note: string) => call<{ decided: boolean }>("decisions", { id, approve, note }),
};
