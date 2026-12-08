import { useEffect, useRef, useState } from "react";
import { PosError, pos } from "./api";
import { Modal } from "./Modal";
import { money } from "./ShiftGate";

/**
 * Takes card or mobile money through Paystack's own checkout. The page opens it in a new tab, so the till stays as it is; this asks
 * Paystack every few seconds whether it was paid, and hands the checkout's reference back once it was. `tab` is the window the click
 * opened (a browser only allows that straight from a click); without it, a link is shown.
 */
export function PaystackCheckout({ amount, method, tab, onPaid, onCancel }: { amount: number; method: "CARD" | "MOBILE_MONEY"; tab: Window | null; onPaid: (reference: string) => void; onCancel: () => void }) {
  const [started, setStarted] = useState<{ reference: string; url: string } | null>(null);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    let live = true;
    pos
      .startOnline(amount, method)
      .then((s) => {
        if (!live) return;
        setStarted(s);
        if (tab && !tab.closed) tab.location.href = s.url;
      })
      .catch((e: PosError) => {
        tab?.close();
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
    // Once, for the amount asked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!started) return;
    const ask = () =>
      pos
        .onlineStatus(started.reference)
        .then((r) => {
          if (done.current) return;
          if (r.status === "paid") (done.current = true), tab?.close(), onPaid(started.reference);
          else if (r.status === "failed") setFailed(true);
        })
        .catch(() => {});
    const timer = setInterval(() => void ask(), 3000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  const cancel = () => (tab?.close(), onCancel());
  const what = method === "CARD" ? "card" : "mobile money";
  return (
    <Modal
      title={`Pay ${money(amount)} with Paystack`}
      onClose={cancel}
      status={failed ? "The payment failed." : started ? "Waiting for the payment." : undefined}
      actions={
        <button type="button" onClick={cancel} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
          {failed ? "Back" : "Cancel"}
        </button>
      }
    >
      <div className="space-y-3 text-sm">
        {error ? (
          <p role="alert" className="text-danger">
            {error}
          </p>
        ) : failed ? (
          <p role="alert" className="text-danger">
            Paystack says the payment failed. Nothing was taken. Go back to try again or pay another way.
          </p>
        ) : !started ? (
          <p>Opening Paystack…</p>
        ) : (
          <>
            <p>
              Paystack's checkout for {money(amount)} by {what} is open in another tab. The customer pays there; this screen finishes the sale by itself when it comes
              through.
            </p>
            <p className="text-muted-foreground">
              Nothing opened?{" "}
              <a href={started.url} target="_blank" rel="noreferrer" className="font-semibold text-primary underline">
                Open the checkout
              </a>{" "}
              (or show the customer this link on their phone).
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}

/** Opens the tab Paystack's checkout will fill. Call it straight from the click, before anything is awaited. */
export const openCheckoutTab = (): Window | null => window.open("", "_blank");
