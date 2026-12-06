import { useCallback, useEffect, useState } from "react";
import { PosError, pos, type Receipt, type Undo } from "./api";
import { money } from "./ShiftGate";

/** Asks to void or refund a sale. It changes nothing until a second person approves. */
export function AskUndo({ receipt, onDone, onCancel }: { receipt: Receipt; onDone: () => void; onCancel: () => void }) {
  const [kind, setKind] = useState<"VOID" | "REFUND">("VOID");
  const [method, setMethod] = useState("CASH");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // One id per attempt, so a second press after a lost answer is the same request.
  const [attempt] = useState(() => crypto.randomUUID());
  const field = "mt-1 h-11 w-full rounded-md border border-border bg-white px-3 text-sm";
  return (
    <form
      className="card-elevated mx-auto max-w-sm space-y-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await pos.undo({ requestId: attempt, orderId: receipt.id, kind, reason: reason.trim(), ...(kind === "REFUND" && { method }) });
          onDone();
        } catch (err) {
          setError((err as PosError).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="font-display text-xl">Take back {receipt.number}</h2>
      <fieldset className="space-y-2 text-sm">
        <label className="flex items-start gap-2">
          <input type="radio" name="kind" checked={kind === "VOID"} onChange={() => setKind("VOID")} className="mt-1" />
          <span>
            <b>Void</b> — it should never have been rung up. Only while that shift is still open. The ingredients go back into stock.
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input type="radio" name="kind" checked={kind === "REFUND"} onChange={() => setKind("REFUND")} className="mt-1" />
          <span>
            <b>Refund</b> — pay {money(receipt.total)} back. The food was made, so stock is not put back.
          </span>
        </label>
      </fieldset>
      {kind === "REFUND" && (
        <label className="block text-sm font-medium">
          Pay back by
          <select className={field} value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="CASH">Cash from the drawer</option>
            <option value="CARD">Card</option>
            <option value="MOBILE_MONEY">Mobile money</option>
          </select>
        </label>
      )}
      <label className="block text-sm font-medium">
        Why?
        <textarea
          className="mt-1 w-full rounded-md border border-border bg-white p-3 text-sm"
          rows={2}
          maxLength={200}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <p className="text-xs text-muted-foreground">Someone else has to approve it before anything changes.</p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="h-11 flex-1 rounded-md border border-border text-sm">
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy || reason.trim().length < 3}
          className="h-11 flex-1 rounded-md bg-primary text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          Ask for approval
        </button>
      </div>
    </form>
  );
}

/** What is waiting for a decision (for those who may decide), and how the person's own requests fared. */
export function Approvals({ canDecide, onChanged }: { canDecide: boolean; onChanged: () => void }) {
  const [waiting, setWaiting] = useState<Undo[]>([]);
  const [mine, setMine] = useState<Undo[]>([]);
  const [note, setNote] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const [w, m] = await Promise.all([canDecide ? pos.waitingUndo().catch(() => []) : Promise.resolve([]), pos.myUndo().catch(() => [])]);
    setWaiting(w);
    setMine(m);
  }, [canDecide]);
  useEffect(() => void load(), [load]);

  const decide = async (u: Undo, approve: boolean) => {
    setError("");
    try {
      await pos.decide(u.id, approve, note[u.id] ?? "");
      await load();
      onChanged();
    } catch (err) {
      setError((err as PosError).message);
    }
  };
  const show = (u: Undo) =>
    `${u.kind === "VOID" ? "Void" : "Refund"} ${u.number} · ${money(u.amount)}${u.method ? ` · ${u.method.replace("_", " ").toLowerCase()}` : ""}`;
  const answered = mine.filter((u) => u.status !== "PENDING").slice(0, 5);
  if (!waiting.length && !mine.some((u) => u.status === "PENDING") && !answered.length && !error) return null;
  return (
    <section aria-label="Voids and refunds" className="card-elevated space-y-3 p-4">
      <h2 className="font-display text-xl">Voids and refunds</h2>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {waiting.length > 0 && (
        <ul aria-label="Waiting for a decision" className="divide-y divide-border text-sm">
          {waiting.map((u) => (
            <li key={u.id} className="space-y-2 py-3">
              <div>
                <b>{show(u)}</b>
                <div className="text-xs text-muted-foreground">
                  {u.requestedBy}: “{u.reason}”
                </div>
              </div>
              {u.mine ? (
                <p className="text-xs text-muted-foreground">Your own request: someone else has to decide it.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <input
                    aria-label={`Note for ${u.number}`}
                    className="h-9 min-w-40 flex-1 rounded-md border border-border bg-white px-3 text-sm"
                    placeholder="Note (needed to reject)"
                    value={note[u.id] ?? ""}
                    onChange={(e) => setNote({ ...note, [u.id]: e.target.value })}
                  />
                  <button type="button" onClick={() => decide(u, true)} className="h-9 rounded-md bg-primary px-3 text-primary-foreground">
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(u, false)}
                    disabled={!(note[u.id] ?? "").trim()}
                    className="h-9 rounded-md border border-border px-3 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {(mine.some((u) => u.status === "PENDING") || answered.length > 0) && (
        <ul aria-label="Your requests" className="divide-y divide-border text-sm">
          {[...mine.filter((u) => u.status === "PENDING"), ...answered].map((u) => (
            <li key={u.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span>{show(u)}</span>
              <span className="text-xs text-muted-foreground">
                {u.status === "PENDING"
                  ? "Waiting for approval"
                  : u.status === "APPROVED"
                    ? "Approved"
                    : `Rejected${u.decisionNote ? `: ${u.decisionNote}` : ""}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
