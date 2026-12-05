// Sends waiting sales, oldest first. Safe to repeat: a sale whose reply was lost is
// sent again and the server, knowing its ID, does not count it twice.
import { allSales, saveSale } from "./queue";

export type SyncResult = "ok" | "unreachable";

async function send(): Promise<SyncResult> {
  const waiting = (await allSales()).filter((s) => s.status === "waiting").reverse();
  for (const { status: _, receivedAt: __, problem: ___, ...sale } of waiting) {
    let response: Response;
    try {
      response = await fetch("/api/sales", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(sale),
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      return "unreachable";
    }
    if (response.ok) {
      const { receivedAt } = (await response.json().catch(() => ({}))) as { receivedAt?: number };
      // Anything else answering 200 (a captive portal, say) is not the server.
      if (!receivedAt) return "unreachable";
      await saveSale({ ...sale, status: "sent", receivedAt });
    } else if (response.status === 400 || response.status === 422) {
      // The sale happened. Keep it and carry on with the rest.
      const { error } = (await response.json().catch(() => ({}))) as { error?: string };
      await saveSale({ ...sale, status: "held", problem: error ?? "Refused by the server" });
    } else return "unreachable";
  }
  return "ok";
}

let running: Promise<SyncResult> | undefined;

/** One send at a time, across tabs where the browser allows it. */
export function sync(): Promise<SyncResult> {
  const locked = async (): Promise<SyncResult> => (navigator.locks ? await navigator.locks.request("stockly-pos-sync", send) : await send());
  running ??= locked().finally(() => (running = undefined));
  return running;
}
