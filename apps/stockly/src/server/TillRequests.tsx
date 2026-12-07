import { useCallback, useEffect, useState } from "react";
import { Avatar, Button, Empty, Field, FormError, Input, Pill, Section } from "../components/ui";
import { useWs } from "../lib/store";
import { server, type ServerError, type TillRequest } from "./api";

const money = (n: number, currency: string) => new Intl.NumberFormat("en-GH", { style: "currency", currency }).format(n);

/**
 * Voids and refunds of till sales, waiting for a second person. They are raised at the till, and are decided here with the stock
 * requests (or in the till's Sales tab): the same approval either way, and never by the person who asked.
 */
export function TillRequests() {
  const { s, toast } = useWs();
  const [requests, setRequests] = useState<TillRequest[] | null>(null);
  const [error, setError] = useState("");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      server
        .tillRequests()
        // A person without the right to see them has none: nothing is shown rather than an error.
        .then(setRequests)
        .catch((e: ServerError) => (e.code === "ACCESS_DENIED" || e.code === "NOT_ALLOWED" ? setRequests([]) : setError(e.message))),
    [],
  );
  useEffect(() => void load(), [load]);

  /** What each request is called, and what approving it means. */
  const wording = (r: TillRequest) =>
    r.kind === "TAB_VOID"
      ? { name: "Void line", line: `Void ${r.number} · ${money(r.amount, s.cfg.currency)}`, done: `Void of ${r.number} approved.`, stands: `Rejected: ${r.number} stands.` }
      : r.kind === "SHIFT_DIFFERENCE"
      ? { name: "Cash difference", line: `${r.amount < 0 ? "Short" : "Over"} ${money(Math.abs(r.amount), s.cfg.currency)} on ${r.number}`, done: `Difference on ${r.number} approved.`, stands: `Rejected: the difference on ${r.number} stands as recorded.` }
      : {
          name: r.kind === "VOID" ? "Void" : "Refund",
          line: `${r.kind === "VOID" ? "Void" : "Refund"} sale ${r.number} · ${money(r.amount, s.cfg.currency)}${r.method ? ` · ${r.method.replace("_", " ").toLowerCase()}` : ""}`,
          done: `${r.kind === "VOID" ? "Void" : "Refund"} of ${r.number} approved.`,
          stands: `Rejected: ${r.number} stands.`,
        };

  const decide = async (r: TillRequest, approve: boolean) => {
    setBusy(true);
    setError("");
    try {
      await server.decideTill(r.id, approve, approve ? "" : note);
      toast(approve ? wording(r).done : wording(r).stands);
      setRejecting(null);
      setNote("");
      await load();
    } catch (e) {
      setError((e as ServerError).message);
    } finally {
      setBusy(false);
    }
  };

  if (!requests?.length && !error) return null;
  return (
    <Section title="Till requests" sub={`${requests?.length ?? 0} request${requests?.length === 1 ? "" : "s"} from the till`}>
      <FormError>{error}</FormError>
      {requests && !requests.length && <Empty title="Nothing waiting" />}
      <ul aria-label="Till requests" className="divide-y divide-border">
        {(requests ?? []).map((r) => (
          <li key={r.id} aria-label={`${wording(r).name} ${r.number}`} className="space-y-2 py-4">
            <div className="flex flex-wrap items-center gap-3">
              <Avatar name={r.requestedBy} size={32} />
              <div className="min-w-48 flex-1">
                <div className="text-sm font-medium">
                  {wording(r).line}
                </div>
                <div className="text-xs text-muted-foreground">
                  {r.requestedBy}: “{r.reason}”{r.detail ? ` · ${r.detail}` : ""}
                </div>
              </div>
              {r.mine ? (
                <Pill tone="neutral">Yours: someone else decides</Pill>
              ) : rejecting === r.id ? null : (
                <div className="flex gap-2">
                  <Button size="sm" disabled={busy} onClick={() => decide(r, true)}>
                    Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setRejecting(r.id)}>
                    Reject
                  </Button>
                </div>
              )}
            </div>
            {rejecting === r.id && (
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void decide(r, false);
                }}
              >
                <div className="min-w-56 flex-1">
                  <Field label="Why?" htmlFor={`till-note-${r.id}`} hint="The person who asked sees this.">
                    <Input id={`till-note-${r.id}`} value={note} onChange={(e) => setNote(e.target.value)} />
                  </Field>
                </div>
                <Button type="submit" variant="danger" disabled={busy || !note.trim()}>
                  Reject
                </Button>
                <Button type="button" variant="outline" onClick={() => setRejecting(null)}>
                  Cancel
                </Button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
