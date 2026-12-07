// Sends the till's waiting sales, oldest first. Safe to repeat: a sale whose answer was lost is sent again, and the
// server, knowing its id, gives back the receipt it already made.
import { PosError, pos } from "../api";
import { saveTillSale, tillSales } from "./queue";

export type TillLink = "ok" | "unreachable" | "signed-out";

async function send(): Promise<TillLink> {
  const waiting = (await tillSales()).filter((s) => s.status === "waiting").reverse();
  for (const sale of waiting) {
    try {
      const receipt = await pos.sell({
        requestId: sale.id,
        lines: sale.lines.map((l) => ({ recipeId: l.recipeId, count: l.count, price: l.price })),
        payments: sale.payments,
        offline: true,
        soldAt: new Date(sale.soldAt).toISOString(),
        localReceipt: sale.localNo,
        discount: sale.discount ?? null,
        customer: sale.customer ?? null,
      });
      await saveTillSale({ ...sale, status: "sent", serverNo: receipt.number });
    } catch (e) {
      const error = e as PosError;
      // A server fault is not the sale's fault: keep it to send again later rather than hold it for review.
      if (error.code === "SERVER_UNAVAILABLE" || error.code === "SERVER_ERROR") return "unreachable";
      if (error.code === "SIGNED_OUT" || error.code === "UNAUTHORIZED") return "signed-out";
      // The sale happened. The server's reason is kept for someone to deal with, and the rest go on.
      await saveTillSale({ ...sale, status: "held", problem: error.message });
    }
  }
  return "ok";
}

let running: Promise<TillLink> | undefined;

/** One send at a time, across tabs where the browser allows it. */
export function syncTill(): Promise<TillLink> {
  const locked = async (): Promise<TillLink> => (navigator.locks ? await navigator.locks.request("stockly-till-sync", send) : await send());
  running ??= locked().finally(() => (running = undefined));
  return running;
}
