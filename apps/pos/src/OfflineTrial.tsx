// Step 2 of the build order: prove a till can keep selling without a connection.
// These are test sales against a stand-in server. No money, no stock.
import { useCallback, useEffect, useState } from "react";
import { allSales, recordSale, type Sale } from "./lib/queue";
import { sync, type SyncResult } from "./lib/sync";

const TEST_ITEMS = ["Club Beer", "Bottled water", "Jollof rice"];
const RETRY_MS = 5000;

const time = (ts: number) => new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "medium" }).format(ts);

const LABEL: Record<Sale["status"], string> = { waiting: "Waiting to send", sent: "Sent", held: "Held for review" };

export function OfflineTrial() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [item, setItem] = useState(TEST_ITEMS[0]);
  const [qty, setQty] = useState("1");
  const [link, setLink] = useState<SyncResult | "unknown">("unknown");
  const [online, setOnline] = useState(navigator.onLine);
  const [error, setError] = useState("");
  const waiting = sales.filter((s) => s.status === "waiting").length;

  const refresh = useCallback(async () => setSales(await allSales()), []);
  const send = useCallback(async () => {
    try {
      setLink(await sync());
      await refresh();
    } catch {
      setError("This browser couldn't read or save the till's records.");
    }
  }, [refresh]);

  useEffect(() => {
    // Ask the browser not to clear the queue when it runs short of space.
    void navigator.storage?.persist?.();
    void refresh().then(send);
    const changed = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) void send();
    };
    window.addEventListener("online", changed);
    window.addEventListener("offline", changed);
    return () => {
      window.removeEventListener("online", changed);
      window.removeEventListener("offline", changed);
    };
  }, [refresh, send]);

  // The browser's "online" only means there is a network, so keep trying while anything waits.
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void send(), RETRY_MS);
    return () => clearInterval(timer);
  }, [waiting, send]);

  const offline = !online || link === "unreachable";

  return (
    <section aria-labelledby="trial" className="card-elevated mx-auto mt-6 max-w-lg p-8">
      <h2 id="trial" className="font-display text-xl">
        Offline trial
      </h2>
      <p className="mt-2 text-sm text-secondary-foreground">Test sales only. They go to a stand-in server: no money is taken and no stock changes.</p>
      <p role="status" className={`mt-4 rounded-lg border px-3 py-2 text-sm ${offline ? "border-[#FEDF89] bg-[#FFFAEB] text-[#93370D]" : "border-border"}`}>
        <b>{offline ? "Offline" : link === "unknown" ? "Checking" : "Connected"}</b> · {waiting} sale{waiting === 1 ? "" : "s"} waiting to send
      </p>

      <form
        className="mt-4 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const count = Number(qty);
          if (!Number.isInteger(count) || count < 1) return setError("Enter a whole number of at least 1.");
          setError("");
          recordSale(item, count)
            .then(refresh)
            .then(send)
            .catch(() => setError("The sale was NOT recorded: this browser couldn't save it."));
        }}
      >
        <label className="min-w-40 flex-1 text-sm">
          <span className="mb-1 block font-medium">Item</span>
          <select value={item} onChange={(e) => setItem(e.target.value)} className="w-full rounded-md border border-border bg-white px-3 py-2">
            {TEST_ITEMS.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className="w-20 text-sm">
          <span className="mb-1 block font-medium">Qty</span>
          <input
            type="number"
            min="1"
            step="1"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-full rounded-md border border-border bg-white px-3 py-2"
          />
        </label>
        <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          Record test sale
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#B42318]">
          {error}
        </p>
      )}

      {sales.length > 0 && (
        <ul aria-label="Sales on this till" className="mt-5 divide-y divide-border border-t border-border text-sm">
          {sales.slice(0, 10).map((s) => (
            <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
              <span>
                <span className="font-mono text-xs">{s.receiptNo}</span> · {s.qty} × {s.item}
                <span className="block text-xs text-muted-foreground">
                  Sold {time(s.soldAt)}
                  {s.receivedAt ? ` · received ${time(s.receivedAt)}` : ""}
                  {s.problem ? ` · ${s.problem}` : ""}
                </span>
              </span>
              <span className="text-xs font-medium text-secondary-foreground">{LABEL[s.status]}</span>
            </li>
          ))}
        </ul>
      )}
      {sales.length > 10 && <p className="mt-2 text-xs text-muted-foreground">Showing the latest 10 of {sales.length}.</p>}
    </section>
  );
}
