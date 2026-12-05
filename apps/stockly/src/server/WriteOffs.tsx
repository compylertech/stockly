// Write-offs: asking for one, seeing what became of yours, and deciding other people's.
import { useState } from "react";
import { Button, Dialog, Empty, Field, FormError, Input, Pager, Pill, Section, usePaged } from "../components/ui";
import { fdt, fq, type Tone } from "../lib/domain";
import { server, type StockRow, type WriteOff } from "./api";

const NO_REPLY = "No reply from the server, so it may or may not have gone through.";
const STATUS: Record<WriteOff["status"], [string, Tone]> = {
  PENDING: ["Waiting", "info"],
  APPROVED: ["Approved", "success"],
  REJECTED: ["Rejected", "neutral"],
};

interface Outcome {
  onClose: () => void;
  onDone: (message: string) => void;
  onSignedOut: () => void;
}

const what = (w: WriteOff) => `${fq(w.quantity)} × ${w.itemName}`;

export function WasteDialog({ row, onClose, onDone, onSignedOut }: { row: StockRow } & Outcome) {
  // Kept while the form is open, so trying again after a lost reply asks only once.
  const [requestId] = useState(() => crypto.randomUUID());
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open onClose={onClose} title={`Report waste: ${row.name}`} description={`${row.location} · ${fq(row.onHand)} on hand`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const count = Number(quantity);
          if (!Number.isInteger(count) || count < 1) return setError("Enter a whole number of at least 1.");
          if (!reason.trim()) return setError("Say what happened.");
          setBusy(true);
          setError("");
          server.askWriteOff({ requestId, itemId: row.itemId, locationId: row.locationId, quantity: count, reason: reason.trim() }).then(
            () => onDone(`Sent for approval: ${fq(count)} × ${row.name}. Stock changes only if someone approves it.`),
            (failure) => {
              if (failure.code === "SIGNED_OUT") return onSignedOut();
              setError(failure.code === "SERVER_UNAVAILABLE" ? `${NO_REPLY} Press Send again: it won't be asked twice.` : failure.message);
              setBusy(false);
            },
          );
        }}
      >
        <Field label="Quantity" htmlFor="waste-quantity">
          <Input id="waste-quantity" type="number" inputMode="numeric" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </Field>
        <Field label="What happened" htmlFor="waste-reason">
          <Input id="waste-reason" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send for approval"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function MyWriteOffs({ requests }: { requests: WriteOff[] }) {
  const { rows, pager } = usePaged(requests, "panel");
  return (
    <Section title="Your write-off requests" sub="What became of them">
      {requests.length ? (
        <>
          <ul className="divide-y divide-border text-sm">
            {rows.map((w) => (
              <li key={w.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <span className="min-w-0">
                  {what(w)} <span className="text-muted-foreground">· {w.locationName}</span>
                  <span className="block text-xs text-muted-foreground">
                    “{w.reason}” · {fdt(Date.parse(w.requestedAt))}
                    {w.decisionNote ? ` · reply: “${w.decisionNote}”` : ""}
                  </span>
                </span>
                <Pill tone={STATUS[w.status][1]}>{STATUS[w.status][0]}</Pill>
              </li>
            ))}
          </ul>
          <Pager {...pager} noun="requests" />
        </>
      ) : (
        <Empty title="Nothing asked yet">Use Report waste on a stock line.</Empty>
      )}
    </Section>
  );
}

export function Waiting({ requests, mayDecide, onDone, onSignedOut }: { requests: WriteOff[]; mayDecide: boolean } & Omit<Outcome, "onClose">) {
  const { rows, pager } = usePaged(requests, "panel");
  const [deciding, setDeciding] = useState<{ request: WriteOff; approve: boolean }>();
  return (
    <Section title="Waiting for approval" sub="Write-offs for your department">
      {requests.length ? (
        <>
          <ul className="space-y-3 pt-4">
            {rows.map((w) => (
              <li key={w.id} aria-label={`${what(w)} from ${w.requestedBy}`} className="card-elevated-sm flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 text-sm">
                  <div className="font-medium">
                    {what(w)} <span className="font-normal text-muted-foreground">at {w.locationName}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    “{w.reason}” · {w.requestedBy} · {fdt(Date.parse(w.requestedAt))}
                  </div>
                </div>
                {mayDecide &&
                  (w.mine ? (
                    <span className="text-xs text-muted-foreground">Needs another approver</span>
                  ) : (
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setDeciding({ request: w, approve: false })}>
                        Reject
                      </Button>
                      <Button size="sm" onClick={() => setDeciding({ request: w, approve: true })}>
                        Approve
                      </Button>
                    </div>
                  ))}
              </li>
            ))}
          </ul>
          <Pager {...pager} noun="requests" />
        </>
      ) : (
        <Empty title="Nothing waiting">New write-off requests appear here.</Empty>
      )}
      {deciding && (
        <DecisionDialog {...deciding} onClose={() => setDeciding(undefined)} onDone={(m) => (setDeciding(undefined), onDone(m))} onSignedOut={onSignedOut} />
      )}
    </Section>
  );
}

function DecisionDialog({ request, approve, onClose, onDone, onSignedOut }: { request: WriteOff; approve: boolean } & Outcome) {
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const verb = approve ? "Approve" : "Reject";

  return (
    <Dialog open onClose={onClose} title={`${verb} write-off`} description={`${what(request)} at ${request.locationName}, asked by ${request.requestedBy}`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!approve && !note.trim()) return setError("Say why you're rejecting it.");
          setBusy(true);
          setError("");
          server.decide(request.id, approve, note).then(
            () => onDone(approve ? `Approved: ${what(request)} written off.` : "Rejected. Stock is unchanged."),
            (failure) => {
              if (failure.code === "SIGNED_OUT") return onSignedOut();
              setError(failure.code === "SERVER_UNAVAILABLE" ? `${NO_REPLY} Close this and check the list.` : failure.message);
              setBusy(false);
            },
          );
        }}
      >
        <Field label={approve ? "Note (optional)" : "Why are you rejecting it?"} htmlFor="decision-note">
          <Input id="decision-note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant={approve ? "primary" : "danger"} disabled={busy}>
            {verb}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
