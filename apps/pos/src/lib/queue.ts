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
    const request = indexedDB.open("stockly-pos", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("sales", { keyPath: "id" });
      request.result.createObjectStore("meta");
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
