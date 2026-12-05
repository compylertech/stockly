// Signing in to the real server. The demo workspaces are separate and stay in this browser;
// this page shows what the server holds for the person signed in, read-only for now.
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Dialog, Empty, Field, FormError, Input, Logo, Notice, Pager, Section, Select, Td, Th, usePaged } from "../components/ui";
import { fq } from "../lib/domain";
import { server, type Me, type StockRow, type WriteOff } from "./api";
import { MyWriteOffs, Waiting, WasteDialog } from "./WriteOffs";

type Kind = "USE" | "RECEIVE";
const KIND_PERMISSION: Record<Kind, string> = { USE: "INVENTORY_RECORD_USE", RECEIVE: "INVENTORY_RECORD_RECEIPT" };
const KIND_LABEL: Record<Kind, string> = { USE: "Used", RECEIVE: "Received" };

type State = { at: "checking" } | { at: "signed-out"; note?: string } | { at: "signed-in"; me: Me };

export function ServerPage() {
  const [state, setState] = useState<State>({ at: "checking" });

  useEffect(() => {
    document.title = "Staff sign-in · Stockly";
    server.me().then(
      (me) => setState({ at: "signed-in", me }),
      (e) => setState({ at: "signed-out", note: e.code === "SIGNED_OUT" ? undefined : e.message }),
    );
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
        <Logo wordmark />
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Demo workspaces
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {state.at === "checking" && (
          <p role="status" className="text-sm text-muted-foreground">
            Checking your sign-in…
          </p>
        )}
        {state.at === "signed-out" && <SignInForm note={state.note} onSignedIn={(me) => setState({ at: "signed-in", me })} />}
        {state.at === "signed-in" && <SignedIn me={state.me} onSignedOut={(note) => setState({ at: "signed-out", note })} />}
      </main>
    </div>
  );
}

function SignInForm({ note, onSignedIn }: { note?: string; onSignedIn: (me: Me) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="font-display text-3xl">Sign in with your staff account.</h1>
      {note && (
        <div className="mt-4">
          <Notice tone="warning">{note}</Notice>
        </div>
      )}
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          server.signIn(email, password).then(onSignedIn, (failure) => {
            setError(failure.message);
            setPassword("");
            setBusy(false);
          });
        }}
      >
        <Field label="Email" htmlFor="server-email">
          <Input id="server-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="server-password">
          <Input id="server-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <FormError>{error}</FormError>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}

function SignedIn({ me, onSignedOut }: { me: Me; onSignedOut: (note?: string) => void }) {
  const [stock, setStock] = useState<{ rows: StockRow[]; more: boolean }>();
  const [problem, setProblem] = useState("");
  const { rows, pager } = usePaged(stock?.rows ?? [], "main");
  const roles = me.roles.filter((role) => !role.startsWith("AUTH_")).map((role) => role.replace(/_/g, " ").toLowerCase());

  const [recording, setRecording] = useState<StockRow>();
  const [done, setDone] = useState("");
  // Only what the core API lets this person record; it checks again on every submission.
  const kinds = (["USE", "RECEIVE"] as const).filter((kind) => me.permissions.includes(KIND_PERMISSION[kind]));
  const mayRecord = kinds.length > 0;
  const mayAsk = me.permissions.includes("INVENTORY_WRITEOFF_REQUEST");
  const maySee = me.permissions.includes("APPROVAL_REQUEST_READ");
  const mayDecide = me.permissions.includes("APPROVAL_REQUEST_DECIDE");
  const [wasting, setWasting] = useState<StockRow>();
  const [mine, setMine] = useState<WriteOff[]>([]);
  const [waiting, setWaiting] = useState<WriteOff[]>([]);
  const ended = () => onSignedOut("Your sign-in ended. Sign in again.");
  const failed = (e: { code: string; message: string }) => (e.code === "SIGNED_OUT" ? ended() : setProblem(e.message));
  const load = () =>
    Promise.all([
      server.stock().then(setStock, failed),
      mayAsk ? server.myWriteOffs().then(setMine, failed) : null,
      maySee ? server.waiting().then(setWaiting, failed) : null,
    ]);
  const finished = (message: string) => {
    setDone(message);
    setRecording(undefined);
    setWasting(undefined);
    void load();
  };

  useEffect(() => {
    void load();
    // Only on arrival: the callbacks are new each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl">{me.name}</h1>
          <p className="text-sm text-muted-foreground">
            {me.email}
            {me.departmentName ? ` · ${me.departmentName}` : ""}
            {roles.length ? ` · ${roles.join(", ")}` : ""}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() =>
            server.signOut().then(
              () => onSignedOut(),
              (e) => setProblem(e.message),
            )
          }
        >
          Sign out
        </Button>
      </div>
      <Notice>
        {mayRecord
          ? `Record what you ${kinds.map((kind) => (kind === "USE" ? "use" : "receive")).join(" and ")}. Counting and corrections come next.`
          : "Your role can view stock here, not record it."}
      </Notice>
      <p role="status" className={done ? "text-sm font-medium text-success" : "sr-only"}>
        {done}
      </p>
      <Section title="Stock on the server" sub="Only the stores you've been given">
        {problem ? (
          <FormError>{problem}</FormError>
        ) : !stock ? (
          <p role="status" className="pt-4 text-sm text-muted-foreground">
            Loading stock…
          </p>
        ) : stock.rows.length ? (
          <>
            <div tabIndex={0} className="overflow-x-auto">
              <table className="w-full min-w-[520px]">
                <thead>
                  <tr>
                    <Th>Item</Th>
                    <Th>Store</Th>
                    <Th right>On hand</Th>
                    <Th right>Available</Th>
                    {(mayRecord || mayAsk) && (
                      <Th right>
                        <span className="sr-only">Actions</span>
                      </Th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.sku + r.location}>
                      <Td>
                        <div className="font-medium">{r.name}</div>
                        <div className="font-mono text-xs text-muted-foreground">{r.sku}</div>
                      </Td>
                      <Td>{r.location}</Td>
                      <Td right>{fq(r.onHand)}</Td>
                      <Td right>{fq(r.available)}</Td>
                      {(mayRecord || mayAsk) && (
                        <Td right>
                          <div className="flex justify-end gap-2">
                            {mayRecord && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => (setDone(""), setRecording(r))}
                                aria-label={`Record ${r.name} at ${r.location}`}
                              >
                                Record
                              </Button>
                            )}
                            {mayAsk && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => (setDone(""), setWasting(r))}
                                aria-label={`Report waste of ${r.name} at ${r.location}`}
                              >
                                Report waste
                              </Button>
                            )}
                          </div>
                        </Td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...pager} noun="lines" />
            {stock.more && <p className="mt-2 text-xs text-muted-foreground">Only the first {stock.rows.length} lines are shown.</p>}
          </>
        ) : (
          <Empty title="No stock to show">Ask a manager to give you access to a store.</Empty>
        )}
      </Section>
      {maySee && <Waiting requests={waiting} mayDecide={mayDecide} onDone={finished} onSignedOut={ended} />}
      {mayAsk && <MyWriteOffs requests={mine} />}
      {wasting && <WasteDialog row={wasting} onClose={() => (setWasting(undefined), void load())} onDone={finished} onSignedOut={ended} />}
      {recording && (
        <RecordDialog
          row={recording}
          kinds={kinds}
          onClose={() => {
            setRecording(undefined);
            // Whatever happened, show what the server holds now.
            void load();
          }}
          onDone={finished}
          onSignedOut={ended}
        />
      )}
    </div>
  );
}

function RecordDialog({
  row,
  kinds,
  onClose,
  onDone,
  onSignedOut,
}: {
  row: StockRow;
  kinds: readonly Kind[];
  onClose: () => void;
  onDone: (message: string) => void;
  onSignedOut: () => void;
}) {
  // Kept for as long as the form is open, so trying again after a lost reply cannot record it twice.
  const [requestId] = useState(() => crypto.randomUUID());
  const [kind, setKind] = useState<Kind>(kinds[0]);
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open onClose={onClose} title={`Record ${row.name}`} description={`${row.location} · ${fq(row.onHand)} on hand`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const count = Number(quantity);
          if (!Number.isInteger(count) || count < 1) return setError("Enter a whole number of at least 1.");
          setBusy(true);
          setError("");
          server.record({ requestId, itemId: row.itemId, locationId: row.locationId, kind, quantity: count, reason }).then(
            (result) =>
              onDone(
                `${result.alreadyRecorded ? "Already recorded" : "Recorded"}: ${kind === "USE" ? "used" : "received"} ${fq(count)} × ${row.name}. ${fq(result.onHand)} on hand.`,
              ),
            (failure) => {
              if (failure.code === "SIGNED_OUT") return onSignedOut();
              setError(
                failure.code === "SERVER_UNAVAILABLE"
                  ? "No reply from the server, so it may or may not be recorded. Press Record again: it won't be counted twice."
                  : failure.message,
              );
              setBusy(false);
            },
          );
        }}
      >
        <Field label="What happened" htmlFor="record-kind">
          <Select id="record-kind" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            {kinds.map((option) => (
              <option key={option} value={option}>
                {KIND_LABEL[option]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Quantity" htmlFor="record-quantity">
          <Input id="record-quantity" type="number" inputMode="numeric" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </Field>
        <Field label="Note (optional)" htmlFor="record-reason">
          <Input id="record-reason" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Recording…" : "Record"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
