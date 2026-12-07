import { useCallback, useEffect, useState } from "react";
import { PosError, pos, type Receipt, type Undo } from "./api";
import { money } from "./ShiftGate";

/** Asks to void or refund a sale. It changes nothing until a second person approves. */
export function AskUndo({ receipt, onDone, onCancel, start = "VOID" }: { receipt: Receipt; onDone: () => void; onCancel: () => void; start?: "VOID" | "REFUND" }) {
  const [kind, setKind] = useState<"VOID" | "REFUND">(start);
  const [method, setMethod] = useState("CASH");
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(false);
  // How many of each line to pay back: by default everything that has not gone back yet.
  const left = (l: Receipt["lines"][number]) => l.count - (l.refunded ?? 0);
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(receipt.lines.map((l) => [l.id ?? l.name, l.count - (l.refunded ?? 0)])),
  );
  const partly = (receipt.refunded ?? 0) > 0;
  const chosen = receipt.lines.filter((l) => (counts[l.id ?? l.name] ?? 0) > 0);
  const amount = receipt.lines.reduce((sum, l) => {
    const n = counts[l.id ?? l.name] ?? 0;
    // The last of a line takes what is left of what was paid for it, as the server does.
    return sum + (n === 0 ? 0 : n === left(l) ? l.total - l.unitPrice * (l.refunded ?? 0) : l.unitPrice * n);
  }, 0);
  // Stock goes back only for whole lines that were never refunded in part.
  const wholeLines = chosen.length > 0 && chosen.every((l) => (counts[l.id ?? l.name] ?? 0) === l.count && (l.refunded ?? 0) === 0);
  const everything = receipt.lines.every((l) => (counts[l.id ?? l.name] ?? 0) === left(l)) && !partly;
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
          await pos.undo({
            requestId: attempt,
            orderId: receipt.id,
            kind,
            reason: reason.trim(),
            ...(kind === "REFUND" && {
              method,
              ...(!everything && { lines: chosen.map((l) => ({ itemId: l.id!, count: counts[l.id ?? l.name] })) }),
              ...(restock && wholeLines && { restock: true }),
            }),
          });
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
          <input type="radio" name="kind" checked={kind === "VOID"} disabled={partly} onChange={() => setKind("VOID")} className="mt-1" />
          <span>
            <b>Void</b> — it should never have been rung up. Only while that shift is still open, and only if nothing has been refunded. The ingredients go back
            into stock.
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input type="radio" name="kind" checked={kind === "REFUND"} onChange={() => setKind("REFUND")} className="mt-1" />
          <span>
            <b>Refund</b> — pay money back, all of it or only some. The food was made, so stock is not put back.
          </span>
        </label>
      </fieldset>
      {kind === "REFUND" && (
        <ul aria-label="What to refund" className="divide-y divide-border rounded-lg border border-border text-sm">
          {receipt.lines.map((l) => {
            const key = l.id ?? l.name;
            const remaining = left(l);
            return (
              <li key={key} className="flex items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1">
                  {l.name}
                  <span className="block text-xs text-muted-foreground">
                    {money(l.unitPrice)} each{(l.refunded ?? 0) > 0 ? ` · ${l.refunded} already refunded` : ""}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={`Fewer ${l.name} to refund`}
                  disabled={(counts[key] ?? 0) <= 0}
                  onClick={() => setCounts({ ...counts, [key]: (counts[key] ?? 0) - 1 })}
                  className="h-8 w-8 rounded-md border border-border disabled:opacity-40"
                >
                  −
                </button>
                <span aria-label={`${l.name} to refund`} className="w-6 text-center">
                  {counts[key] ?? 0}
                </span>
                <button
                  type="button"
                  aria-label={`More ${l.name} to refund`}
                  disabled={(counts[key] ?? 0) >= remaining}
                  onClick={() => setCounts({ ...counts, [key]: (counts[key] ?? 0) + 1 })}
                  className="h-8 w-8 rounded-md border border-border disabled:opacity-40"
                >
                  +
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {kind === "REFUND" && (
        <p aria-label="Refund total" className="text-sm font-medium">
          Pay back {money(amount)}
        </p>
      )}
      {kind === "REFUND" && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={restock && wholeLines} disabled={!wholeLines} onChange={(e) => setRestock(e.target.checked)} className="mt-1" />
          <span>
            Put the ingredients back in stock
            <span className="block text-xs text-muted-foreground">
              {wholeLines ? "For food that was not made or can be used again." : "Only for whole lines: refund all of a line, with none of it refunded before."}
            </span>
          </span>
        </label>
      )}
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
          disabled={busy || reason.trim().length < 3 || (kind === "REFUND" && chosen.length === 0)}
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
                {u.detail && <div className="text-xs">{u.detail}</div>}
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
