import { useCallback, useEffect, useState } from "react";
import type { OnlineRow } from "@stockly/ui";
import { pos } from "./api";

/**
 * Paystack payments this till has received (or still waits for) that are on no sale. They show on the till so a customer who paid and
 * whose sale didn't go through is never lost, and they can be used for a sale of the same amount.
 */
export function useReceived(enabled: boolean) {
  const [rows, setRows] = useState<OnlineRow[]>([]);
  const reload = useCallback(async () => {
    if (!enabled) return setRows([]);
    try {
      setRows(await pos.onlineUnclaimed());
    } catch {
      // Not asked of the server now: nothing is shown until it can be.
    }
  }, [enabled]);
  useEffect(() => void reload(), [reload]);
  // Something waiting for the customer is asked about again, so it appears as paid when they finish.
  const waiting = rows.some((r) => r.status === "WAITING");
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void reload(), 20_000);
    return () => clearInterval(timer);
  }, [waiting, reload]);
  const paid = rows.filter((r) => r.status === "PAID");
  return { rows, paid, reload };
}
