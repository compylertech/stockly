// The till's own record of its sales, in IndexedDB. A sale is on disk before the
// screen says it is recorded, and stays until the server has confirmed it.

export interface Sale {
  /** Made on the till; the server accepts it once. */
  id: string;
  receiptNo: string;
  soldAt: number;
  item: string;
  qty: number;
  /** "held" means the server refused it; it is kept for someone to look at. */
  status: "waiting" | "sent" | "held";
  receivedAt?: number;
  problem?: string;
}

let opened: Promise<IDBDatabase> | undefined;

function database(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("stockly-pos", 2);
    request.onupgradeneeded = () => {
      // Version 1 made the first two stores (the offline trial); version 2 adds the till's own sales.
      const have = request.result.objectStoreNames;
      if (!have.contains("sales")) request.result.createObjectStore("sales", { keyPath: "id" });
      if (!have.contains("meta")) request.result.createObjectStore("meta");
      if (!have.contains("tillSales")) request.result.createObjectStore("tillSales", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      opened = undefined;
      reject(request.error);
    };
  });
  return opened;
}

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const finished = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });

const randomTill = () => crypto.randomUUID().slice(0, 4).toUpperCase();

/** Receipt number and sale are written together, so two tabs can't share a number. */
export async function recordSale(item: string, qty: number): Promise<Sale> {
  const db = await database();
  // "strict" waits for the disk: a till can lose power straight after a sale.
  const tx = db.transaction(["sales", "meta"], "readwrite", { durability: "strict" });
  const meta = tx.objectStore("meta");
  const till = ((await result(meta.get("till"))) as string | undefined) ?? randomTill();
  const seq = (((await result(meta.get("seq"))) as number | undefined) ?? 0) + 1;
  const sale: Sale = { id: crypto.randomUUID(), receiptNo: `${till}-${String(seq).padStart(4, "0")}`, soldAt: Date.now(), item, qty, status: "waiting" };
  meta.put(till, "till");
  meta.put(seq, "seq");
  tx.objectStore("sales").add(sale);
  await finished(tx);
  return sale;
}

export async function allSales(): Promise<Sale[]> {
  const db = await database();
  const sales = (await result(db.transaction("sales").objectStore("sales").getAll())) as Sale[];
  return sales.sort((a, b) => b.soldAt - a.soldAt || b.receiptNo.localeCompare(a.receiptNo));
}

export async function saveSale(sale: Sale): Promise<void> {
  const db = await database();
  const tx = db.transaction("sales", "readwrite", { durability: "strict" });
  tx.objectStore("sales").put(sale);
  await finished(tx);
}

// --- The till's real sales -------------------------------------------------------------------------------------
// A sale made while the server could not be reached waits here, on disk, until the server has taken it.

export interface TillLine {
  recipeId: string;
  name: string;
  count: number;
  /** What the customer was shown. */
  price: number;
}
export interface TillPayment {
  method: "CASH" | "CARD" | "MOBILE_MONEY";
  amount: number;
}
export interface TillSale {
  /** Made when the sale was started; the server accepts it once. */
  id: string;
  /** The till's own receipt number, used until the server gives its own. */
  localNo: string;
  soldAt: number;
  lines: TillLine[];
  payments: TillPayment[];
  total: number;
  /** "held" means the server refused it, for example for want of stock; it is kept for a person to look at. */
  status: "waiting" | "sent" | "held";
  serverNo?: string;
  problem?: string;
}

/** The number and the sale are written together, so two tabs can't share a number. */
export async function recordTillSale(sale: Pick<TillSale, "id" | "lines" | "payments" | "total">): Promise<TillSale> {
  const db = await database();
  const tx = db.transaction(["tillSales", "meta"], "readwrite", { durability: "strict" });
  const meta = tx.objectStore("meta");
  const existing = (await result(tx.objectStore("tillSales").get(sale.id))) as TillSale | undefined;
  // Pressing again after a failed try is the same sale.
  if (existing) {
    await finished(tx);
    return existing;
  }
  const till = ((await result(meta.get("till"))) as string | undefined) ?? randomTill();
  const seq = (((await result(meta.get("seq"))) as number | undefined) ?? 0) + 1;
  const made: TillSale = { ...sale, localNo: `${till}-${String(seq).padStart(4, "0")}`, soldAt: Date.now(), status: "waiting" };
  meta.put(till, "till");
  meta.put(seq, "seq");
  tx.objectStore("tillSales").add(made);
  await finished(tx);
  return made;
}

export async function tillSales(): Promise<TillSale[]> {
  const db = await database();
  const all = (await result(db.transaction("tillSales").objectStore("tillSales").getAll())) as TillSale[];
  return all.sort((a, b) => b.soldAt - a.soldAt || b.localNo.localeCompare(a.localNo));
}

export async function saveTillSale(sale: TillSale): Promise<void> {
  const db = await database();
  const tx = db.transaction("tillSales", "readwrite", { durability: "strict" });
  tx.objectStore("tillSales").put(sale);
  await finished(tx);
}

/** What the till last knew of the menu and of who was signed in, for when the server can't be reached. */
export async function remember(key: "menu" | "me" | "shift", value: unknown): Promise<void> {
  try {
    const db = await database();
    const tx = db.transaction("meta", "readwrite");
    tx.objectStore("meta").put({ at: Date.now(), value }, "cache-" + key);
    await finished(tx);
  } catch {
    // Remembering is a convenience: the till still works without it.
  }
}

export async function recall<T>(key: "menu" | "me" | "shift"): Promise<{ at: number; value: T } | undefined> {
  try {
    const db = await database();
    return (await result(
      db
        .transaction("meta")
        .objectStore("meta")
        .get("cache-" + key),
    )) as { at: number; value: T } | undefined;
  } catch {
    return undefined;
  }
}

export async function forget(key: "me" | "shift"): Promise<void> {
  try {
    const db = await database();
    const tx = db.transaction("meta", "readwrite");
    tx.objectStore("meta").delete("cache-" + key);
    await finished(tx);
  } catch {
    // Nothing to forget.
  }
}
