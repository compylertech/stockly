import { useState } from "react";
import { OnlinePayments } from "@stockly/ui";
import { pos } from "./api";
import { Modal } from "./Modal";
import { money } from "./ShiftGate";
import type { OnlineRow } from "@stockly/ui";

const api = {
  unclaimed: pos.onlineUnclaimed,
  report: pos.onlineReport,
  check: (reference: string) => pos.onlineStatus(reference),
  refund: pos.onlineRefund,
  handled: pos.onlineHandled,
};

/** The Paystack payments a till has received that are on no sale, with a way in to deal with them. */
export function ReceivedBanner({ rows, canSettle, onChanged }: { rows: OnlineRow[]; canSettle: boolean; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  // Once everything is dealt with the bar goes, but a dialog that is open stays to say so.
  if (!rows.length && !open) return null;
  const paid = rows.filter((r) => r.status === "PAID");
  const total = paid.reduce((n, r) => n + r.amount, 0);
  const text = paid.length
    ? `${paid.length} Paystack payment${paid.length === 1 ? "" : "s"} (${money(total)}) received but not on a sale.`
    : `${rows.length} Paystack checkout${rows.length === 1 ? " is" : "s are"} still waiting for the customer.`;
  return (
    <>
      {!!rows.length && (
        <p role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-sm text-[#93370D]">
          <span>{text}</span>
          <button type="button" onClick={() => setOpen(true)} className="font-semibold underline">
            Review
          </button>
        </p>
      )}
      {open && (
        <Modal
          title="Paystack payments to deal with"
          description="Taken through Paystack but not on a sale, or still open."
          onClose={() => (setOpen(false), onChanged())}
          wide
          actions={
            <button type="button" onClick={() => (setOpen(false), onChanged())} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
              Close
            </button>
          }
        >
          <OnlinePayments api={api} canSettle={canSettle} pending onChanged={onChanged} />
        </Modal>
      )}
    </>
  );
}
