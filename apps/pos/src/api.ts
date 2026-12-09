// Calls to the BFF. The sign-in is a cookie this code cannot read.
export interface Me {
  userId: string;
  email: string;
  name: string;
  permissions: string[];
  roles?: string[];
  /** The role as the workspace words it, when the server says. */
  roleLabels?: string[];
  organisation?: string;
  /** The parts of the suite the organisation has; none named (null) means all. */
  modules?: string[] | null;
}
export interface Organisation {
  code: string;
  name: string;
}
export interface MenuItem {
  id: string;
  name: string;
  department: string;
  price: number | null;
  /** A stock item sold as it is, not a dish. */
  retail?: boolean;
  /** How many can be made from what the stores hold, as of when the menu was read. Missing in a menu remembered before this was known. */
  available?: number;
  /** A dish whose recipe no approver has activated yet: shown, and not sold. */
  waiting?: boolean;
  /** The item's code, which a scanner types. */
  code?: string | null;
}
/** What the till shows: dishes, awaiting their approver or not, and the stock items that are on sale. */
export const onTheMenu = (items: MenuItem[]): MenuItem[] => items.filter((m) => !(m.retail && m.waiting));

import type { OnlineRow, OnlineTotals } from "@stockly/ui";

export interface RetailItem {
  itemId: string;
  sku: string;
  name: string;
  unit: string;
  department: string | null;
  onHand: number;
  selling: boolean;
  price: number | null;
}
export interface Line {
  recipeId: string;
  count: number;
  /** Only for a sale made offline: what the customer was shown. */
  price?: number;
}
export interface Payment {
  method: "CASH" | "CARD" | "MOBILE_MONEY";
  amount: number;
  /** The payer's mobile money number. */
  reference?: string;
}
/** Money off the whole sale. Over the workspace's limit it needs a manager. */
export interface Discount {
  kind: "AMOUNT" | "PERCENT";
  value: number;
  reason: string;
}
export interface Customer {
  name?: string | null;
  phone?: string | null;
}
export interface Receipt {
  id: string;
  number: string;
  total: number;
  paid: number;
  change: number;
  soldAt: string;
  cashier: string;
  lines: { id?: string; name: string; count: number; unitPrice: number; total: number; refunded?: number }[];
  payments: { method: string; amount: number }[];
  alreadyRecorded: boolean;
  localNumber?: string | null;
  offline?: boolean;
  /** Said when a sale made offline reached the server after the stock had gone: what was short. */
  stockShort?: string | null;
  status?: "COMPLETED" | "CANCELLED" | "REFUNDED";
  /** Why a sale was taken back, once it has been. */
  undone?: string | null;
  /** The price less its tax, the tax, and each tax; empty when the till charges none. */
  net?: number;
  tax?: number;
  taxes?: { name: string; rate: number; amount: number }[];
  /** Money paid back so far, when part or all of the sale was refunded. */
  refunded?: number;
  discount?: number | null;
  discountReason?: string | null;
  customer?: string | null;
}
export interface TaxGroup {
  code: string;
  name: string;
  taxes: { name: string; rate: number; compound: boolean }[];
}
export interface TaxChoice {
  group: string | null;
  groups: TaxGroup[];
}
export interface TaxReport {
  from: string;
  to: string;
  sales: number;
  gross: number;
  net: number;
  taxes: { name: string; rate: number; collected: number; refunded: number; due: number }[];
}
export interface Undo {
  id: string;
  orderId: string;
  number: string;
  kind: "VOID" | "REFUND";
  reason: string;
  amount: number;
  method: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedBy: string;
  mine: boolean;
  decisionNote: string | null;
  /** What a refund covers, for part of a sale. */
  detail?: string | null;
}

export interface TabLine {
  id: string;
  itemId: string;
  name: string;
  qty: number;
  unitPrice: number;
  note: string | null;
  sentAt: string | null;
  servedAt: string | null;
  voided: boolean;
  voidReason: string | null;
}
export interface TabDetail {
  id: string;
  number: string;
  orderType: "DINE_IN" | "TAKEAWAY" | "ROOM_SERVICE";
  guests: number;
  status: "OPEN" | "BILLED" | "PAID" | "VOID";
  tableId: string | null;
  tableLabel: string | null;
  area: string | null;
  openedAt: string;
  openedBy: string;
  lines: TabLine[];
  total: number;
}
/** One chip in the strip of open tabs. `held` tabs have no table. */
export interface TabChip {
  id: string;
  number: string;
  label: string;
  total: number;
  status: "OPEN" | "BILLED";
  held: boolean;
}
export type TabAction = "add" | "change" | "send" | "serve" | "void" | "guests" | "type" | "bill" | "move" | "merge" | "hold";

/** One payer's share of a tab and where it stands. */
export interface BillShare {
  payer: number;
  label: string;
  amount: number;
  status: "PAID" | "WAITING" | null;
  method: "CASH" | "CARD" | "MOBILE_MONEY" | "ROOM" | null;
  paymentId: string | null;
  reference: string | null;
  tendered: number | null;
  /** Paystack was asked to prompt the customer's phone, so the network confirms it, not the cashier. */
  provider: boolean;
}
export interface Bill {
  tabId: string;
  number: string;
  mode: "ONE" | "EVEN" | "ITEM";
  count: number;
  list: number;
  discount: number;
  discountKind: "AMOUNT" | "PERCENT" | null;
  discountValue: number | null;
  discountReason: string | null;
  total: number;
  shares: BillShare[];
  paid: number;
  outstanding: number;
  lines: { id: string; name: string; qty: number; total: number; payer: number }[];
  orderId: string | null;
}
export interface BillResult {
  completed: boolean;
  waiting: boolean;
  receipt: Receipt | null;
  bill: Bill;
  /** What the network said to do next, and whether it wants a voucher code. */
  prompt?: string | null;
  otp?: boolean;
}
export type BillAction = "split" | "discount" | "discount-clear" | "pay" | "confirm" | "fail" | "check" | "otp" | "complete";

export type TableState = "FREE" | "ORDERING" | "FOOD_SENT" | "BILL_PRINTED" | "NEEDS_CLEARING";
export interface FloorTab {
  id: string;
  number: string;
  guests: number;
  openedAt: string;
  openedBy: string;
  total: number;
  lines: number;
  unsent: number;
  /** When the oldest order that has gone to the kitchen went, if it has not been served. */
  waitingSince: string | null;
  status: "OPEN" | "BILLED";
}
export interface FloorTable {
  id: string;
  label: string;
  seats: number;
  status: TableState;
  tab: FloorTab | null;
}
export interface FloorArea {
  id: string;
  name: string;
  tables: FloorTable[];
}
export interface Floor {
  areas: FloorArea[];
  kpis: {
    tablesInUse: number;
    tables: number;
    guestsSeated: number;
    longestWaitTable: string | null;
    longestWaitSince: string | null;
    openTabs: number;
    openTabsTotal: number;
    waitingOnKitchen: number;
    oldestWaiting: string | null;
  };
}
export type FloorAction =
  | "area"
  | "area-rename"
  | "area-remove"
  | "table"
  | "table-change"
  | "table-move"
  | "table-remove"
  | "table-free"
  | "seat"
  | "walk-in"
  | "tab-cancel";

export interface Till {
  id: string;
  name: string;
  active: boolean;
  /** Who has it open, and since when; null when it is free. */
  openBy?: string | null;
  openSince?: string | null;
  /** What was in the drawer when the till was last closed. */
  lastClose?: { at: string; leftInDrawer: number } | null;
  /** The shift open on it now, so a manager can close it or hand it on. */
  openShiftId?: string | null;
  /** The store it sells from, and the tax group it chose for itself (null: it follows the workspace). */
  storeId?: string | null;
  store?: string | null;
  taxGroup?: string | null;
}
export interface Store {
  id: string;
  name: string;
}
/** What a till charges: the group (null for none) and whether it chose that itself. */
export interface TillTax {
  tillId: string;
  name: string;
  group: string | null;
  own: boolean;
}
/** A checked-in guest whose room a tab can be charged to. */
export interface RoomGuest {
  bookingId: string;
  bookingNumber: string;
  guest: string;
  room: string;
  checkIn: string;
  checkOut: string;
  allowsCharges: boolean;
}
export interface SaleRow {
  id: string;
  number: string;
  at: string;
  till: string | null;
  items: string;
  methods: string[];
  total: number;
  status: "COMPLETED" | "REFUNDED" | "CANCELLED";
  refunded: number;
}
export interface SalesPage {
  rows: SaleRow[];
  total: number;
  page: number;
  size: number;
  kpis: { takings: number; sales: number; tills: number; average: number; averageBefore: number; refunds: number; refundCount: number; voidCount: number };
}
/** Someone who may work a till, and whether they already have a shift open. */
export interface Cashier {
  id: string;
  name: string;
  busy: boolean;
}
export interface Shift {
  id: string;
  till: string;
  cashier: string;
  openedAt: string;
  closedAt: string | null;
  openingFloat: number;
  sales: number;
  total: number;
  cash: number;
  card: number;
  mobileMoney: number;
  expectedCash: number;
  countedCash: number | null;
  difference: number | null;
  note: string | null;
  lateSales: number;
  refunds?: number;
  voids?: number;
  /** Cash taken and cash paid back, apart: the drawer should hold the float plus the first less the second. */
  cashSales?: number;
  cashSalesCount?: number;
  cashRefunds?: number;
  cashRefundsCount?: number;
  cardCount?: number;
  mobileMoneyCount?: number;
  /** When the difference went to an approver: PENDING, APPROVED or REJECTED. */
  approval?: "PENDING" | "APPROVED" | "REJECTED" | null;
  leftInDrawer?: number | null;
  /** Charged to guests' rooms: a sale now, settled at checkout, never in the drawer. */
  roomCharges?: number;
  roomCount?: number;
  /** Who the till was handed to when this shift ended. */
  handedOverTo?: string | null;
  /** What the workspace leaves in a drawer for the next shift, and how far a count may be off before an approver looks at it. */
  standingFloat?: number;
  differenceLimit?: number;
  /** The biggest discount, as a percent of a sale, a cashier may give without a manager. */
  discountLimit?: number;
}

import type { TaxGroupFull, TaxRate, TaxRateInput } from "@stockly/ui";
export type { TaxGroupFull, TaxRate, TaxRateInput };

export class PosError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, body?: unknown, patient = false): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/bff/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      // A till with a bad connection must not wait forever to learn it is offline.
      signal: patient ? undefined : AbortSignal.timeout(10_000),
    });
  } catch {
    throw new PosError("SERVER_UNAVAILABLE", "The server couldn't be reached. Try again shortly.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new PosError(data?.code ?? "SERVER_UNAVAILABLE", data?.message ?? "The server couldn't be reached. Try again shortly.");
  return data as T;
}

export const pos = {
  me: () => call<Me>("me"),
  signIn: (email: string, password: string, organisation?: string) => call<Me | { choose: Organisation[] }>("sign-in", { email, password, organisation }),
  signOut: () => call<{ signedOut: boolean }>("sign-out", {}),
  // A stock item that was once put on sale and has been taken off is not for the till: it is dropped here, as is one the menu remembered.
  menu: () => call<MenuItem[]>("pos/menu").then(onTheMenu),
  sales: () => call<Receipt[]>("pos/sales"),
  sell: (sale: {
    requestId: string;
    lines: Line[];
    payments: Payment[];
    offline?: boolean;
    soldAt?: string;
    localReceipt?: string;
    discount?: Discount | null;
    customer?: Customer | null;
  }) =>
    call<Receipt>("pos/sales", sale),
  floor: () => call<Floor>("pos/floor"),
  tabs: () => call<TabChip[]>("pos/tabs"),
  bill: (id: string) => call<Bill>("pos/bill?id=" + id),
  billAction: <T = Bill>(action: BillAction, change: Record<string, unknown>) => call<T>("pos/bill/" + action, change),
  tab: (id: string) => call<TabDetail>("pos/tab?id=" + id),
  tabAction: (action: TabAction, change: Record<string, unknown>) =>
    call<{ done?: boolean; sent?: number; id?: string; voided?: boolean; waiting?: boolean }>("pos/tab/" + action, change),
  floorAction: (action: FloorAction, change: Record<string, unknown>) => call<{ done?: boolean; tab?: FloorTab }>("pos/floor/" + action, change),
  /** Whether card and mobile money can go through Paystack's checkout here. */
  onlinePayments: () => call<{ enabled: boolean }>("pos/online-payments"),
  /** Starts a Paystack checkout for an amount; the customer pays on Paystack's own page. */
  startOnline: (amount: number, method: "CARD" | "MOBILE_MONEY", tabId?: string) => call<{ reference: string; url: string }>("pos/online-payments", { amount, method, ...(tabId && { tabId }) }),
  /** Paystack payments paid (or still open) and on no sale: the caller's own, or everyone's for a manager. */
  onlineUnclaimed: () => call<OnlineRow[]>("pos/online-unclaimed"),
  onlineReport: (from: string, to: string) => call<{ rows: OnlineRow[]; totals: OnlineTotals }>(`pos/online-report?from=${from}&to=${to}`),
  onlineRefund: (reference: string, note: string) => call<{ done: boolean }>("pos/online-refund", { reference, ...(note && { note }) }),
  onlineHandled: (reference: string, note: string) => call<{ done: boolean }>("pos/online-handled", { reference, note }),
  onlineStatus: (reference: string) => call<{ reference: string; status: "paid" | "failed" | "waiting"; amount: number | null }>("pos/online-status?reference=" + encodeURIComponent(reference)),
  tills: () => call<Till[]>("pos/tills"),
  stores: () => call<Store[]>("pos/stores"),
  tillTaxes: () => call<TillTax[]>("pos/tax/tills"),
  setTillTax: (id: string, group: string | null) => call<{ done: boolean }>("pos/tax/till", { id, group }),
  changeTill: (id: string, details: { name?: string; active?: boolean }) => call<{ done: boolean }>("pos/till-change", { id, ...details }),
  setTillStore: (id: string, storeId: string | null) => call<{ done: boolean }>("pos/till-store", { id, storeId }),
  salesSearch: (q: { day?: string; zone?: string; till?: string; method?: string; q?: string; page?: number }) =>
    call<SalesPage>("pos/sales/search?" + new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString()),
  sale: (id: string) => call<Receipt>("pos/sale?id=" + id),
  receiptText: (id: string, phone: string) => call<{ sent: boolean; message: string }>("pos/sale/receipt-text", { id, phone }),
  rooms: () => call<RoomGuest[]>("pos/rooms"),
  addTill: (name: string, storeId?: string | null) => call<{ done: boolean }>("pos/tills", { name, storeId: storeId ?? null }),
  shift: () => call<{ shift: Shift | null }>("pos/shift"),
  openShift: (tillId: string, openingFloat: number, counts?: Record<string, number>, note?: string) =>
    call<{ shift: Shift }>("pos/shift/open", { tillId, openingFloat, counts: counts ?? null, note: note || null }),
  closeShift: (id: string, countedCash: number, note: string | null, counts?: Record<string, number>, leaveFloat = true, handTo?: string | null) =>
    call<{ shift: Shift }>("pos/shift/close", { id, countedCash, note, counts: counts ?? null, leaveFloat, ...(handTo && { handTo }) }),
  cashiers: () => call<Cashier[]>("pos/cashiers"),
  takeOver: (id: string) => call<{ shift: Shift }>("pos/shift/take-over", { id }),
  shifts: () => call<Shift[]>("pos/shifts"),
  undo: (body: {
    requestId: string;
    orderId: string;
    kind: "VOID" | "REFUND";
    reason: string;
    method?: string;
    lines?: { itemId: string; count: number }[];
    restock?: boolean;
  }) => call<{ asked: boolean }>("pos/undo", body),
  waitingUndo: () => call<Undo[]>("pos/undo/waiting"),
  myUndo: () => call<Undo[]>("pos/undo/mine"),
  decide: (id: string, approve: boolean, note: string) => call<{ decided: boolean }>("pos/decide", { id, approve, note }),
  taxChoice: () => call<TaxChoice>("pos/tax"),
  setTax: (group: string | null) => call<{ done: boolean }>("pos/tax", { group }),
  taxReport: (from: string, to: string) => call<TaxReport>(`pos/tax/report?from=${from}&to=${to}`),
  retail: () => call<RetailItem[]>("pos/retail"),
  setRetail: (itemId: string, selling: boolean, price: number | null) => call<{ done: boolean }>("pos/retail", { itemId, selling, price }),
  taxRates: () => call<TaxRate[]>("pos/tax/rates"),
  saveTaxRate: (rate: TaxRateInput) => call<{ done: boolean }>("pos/tax/rate", rate),
  taxGroups: () => call<TaxGroupFull[]>("pos/tax/groups"),
  saveTaxGroup: (group: { id?: string; name?: string; rateIds: string[] }) => call<{ done: boolean }>("pos/tax/group", group),
  setPrice: (id: string, price: number) => call<{ done: boolean }>("pos/price", { id, price }),
};
