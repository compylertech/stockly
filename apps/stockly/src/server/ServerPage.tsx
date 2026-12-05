// Signing in to the real server. The demo workspaces are separate and stay in this browser;
// this page shows what the server holds for the person signed in, read-only for now.
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Empty, Field, FormError, Input, Logo, Notice, Pager, Section, Td, Th, usePaged } from "../components/ui";
import { fq } from "../lib/domain";
import { server, type Me, type StockRow } from "./api";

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

  useEffect(() => {
    server.stock().then(setStock, (e) => (e.code === "SIGNED_OUT" ? onSignedOut("Your sign-in ended. Sign in again.") : setProblem(e.message)));
    // Only on arrival: the callback is new each render.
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
      <Notice>Read-only for now. Recording and counting on the server come next.</Notice>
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
    </div>
  );
}
