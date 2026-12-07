import { useState } from "react";
import { PosError, pos, type Shift } from "./api";
import { Modal } from "./Modal";
import { money } from "./ShiftGate";

const dayTime = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

/**
 * A manager continues someone else's open shift as their own, without a count. Theirs closes as it stands, and the manager's opens on the
 * same till with what the sales say is in the drawer. It is for a till left open, not a handover: for that, count the drawer.
 */
export function TakeOverModal({ shift, onCancel, onTaken }: { shift: Shift; onCancel: () => void; onTaken: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal
      title={`Take over ${shift.till}`}
      description={`${shift.cashier}'s shift has been open since ${dayTime(shift.openedAt)}.`}
      onClose={onCancel}
      status="It goes into the audit trail with your name."
      actions={
        <>
          <button type="button" onClick={onCancel} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await pos.takeOver(shift.id);
                onTaken();
              } catch (e) {
                setError(e instanceof PosError ? e.message : "That couldn't be done.");
                setBusy(false);
              }
            }}
            className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            Take over this shift
          </button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <p>
          The drawer is not counted. The sales say it should hold <b>{money(shift.expectedCash)}</b>, and your shift starts from that.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>
            {shift.cashier}'s shift closes as it stands, marked "closed without a count". Their sales, and any they made offline, stay in it.
          </li>
          <li>Yours opens on {shift.till} with {money(shift.expectedCash)}. If the drawer turns out to be different when you close, the difference is yours.</li>
          <li>To pass the till on with a proper count instead, close or hand it over.</li>
        </ul>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
