import { useCallback, useEffect, useState } from "react";
import { tillSales, type TillSale } from "./lib/queue";
import { syncTill, type TillLink } from "./lib/tillSync";

const RETRY_MS = 5000;

/** The till's own sales, and whether they are getting through. Sends on its own whenever something is waiting. */
export function useTillQueue() {
  const [sales, setSales] = useState<TillSale[]>([]);
  const [online, setOnline] = useState(navigator.onLine);
  const [link, setLink] = useState<TillLink | "unknown">("unknown");
  const [sending, setSending] = useState(false);
  const waiting = sales.filter((s) => s.status === "waiting").length;
  const held = sales.filter((s) => s.status === "held").length;

  const refresh = useCallback(async () => setSales(await tillSales().catch(() => [])), []);
  const syncNow = useCallback(async () => {
    setSending(true);
    try {
      setLink(await syncTill());
      await refresh();
    } finally {
      setSending(false);
    }
  }, [refresh]);

  useEffect(() => {
    void refresh().then(() => syncNow());
    const up = () => (setOnline(true), void syncNow());
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => (window.removeEventListener("online", up), window.removeEventListener("offline", down));
  }, [refresh, syncNow]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void syncNow(), RETRY_MS);
    return () => clearInterval(timer);
  }, [waiting, syncNow]);

  return { sales, waiting, held, sending, online: online && link !== "unreachable", link, refresh, syncNow };
}
