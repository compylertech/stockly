// Signing in with a staff account. Once signed in, the ordinary Stockly screens open on the server's records.
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, Field, FormError, Input, Logo, Notice } from "../components/ui";
import { useStore } from "../lib/store";
import { server, type Organisation, type ServerError } from "./api";
import { SetupWorkspace } from "./SetupWorkspace";

export function ServerPage() {
  const { connectServer, onServer } = useStore();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [choices, setChoices] = useState<Organisation[]>([]);

  const signIn = (organisation?: string) => {
    setBusy(true);
    setError("");
    server
      .signIn(email, password, organisation)
      .then((result) => {
        if (!("choose" in result)) return enter();
        setChoices(result.choose);
        setBusy(false);
      })
      .catch((failure: ServerError) => {
        setError(failure.message);
        setPassword("");
        setChoices([]);
        setBusy(false);
      });
  };

  const [settingUp, setSettingUp] = useState(false);

  const enter = () =>
    connectServer().then((result) => {
      if (result === "open") return navigate("/app/dashboard");
      setSettingUp(true);
      setChecking(false);
    });
  const cancelSetUp = () => {
    void server.signOut().catch(() => {});
    setSettingUp(false);
    setPassword("");
    setChoices([]);
    setBusy(false);
  };

  useEffect(() => {
    document.title = "Staff sign-in · Stockly";
    if (onServer) return void navigate("/app/dashboard", { replace: true });
    // Already signed in (the cookie outlives the tab): go straight in.
    server
      .me()
      .then(enter)
      .catch((e: ServerError) => {
        if (e.code !== "SIGNED_OUT") setNote(e.message);
        setChecking(false);
      });
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
        <Logo wordmark />
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Demo workspaces
        </Link>
      </header>
      <main className={`mx-auto px-4 py-10 ${settingUp ? "max-w-xl" : "max-w-sm"}`}>
        {checking ? (
          <p role="status" className="text-sm text-muted-foreground">
            Checking your sign-in…
          </p>
        ) : settingUp ? (
          <SetupWorkspace onDone={enter} onCancel={cancelSetUp} />
        ) : (
          <>
            <h1 className="font-display text-3xl">Sign in with your staff account.</h1>
            {note && (
              <div className="mt-4">
                <Notice tone="warning">{note}</Notice>
              </div>
            )}
            {choices.length ? (
              <section aria-label="Choose a workspace" className="mt-6 space-y-3">
                <p className="text-sm text-muted-foreground">{email} has an account in more than one workspace. Which one?</p>
                {choices.map((c) => (
                  <Button key={c.code} variant="outline" className="w-full justify-between" disabled={busy} onClick={() => signIn(c.code)}>
                    {c.name}
                  </Button>
                ))}
                <FormError>{error}</FormError>
                <Button variant="ghost" size="sm" onClick={() => setChoices([])}>
                  Use a different account
                </Button>
              </section>
            ) : (
              <form
                className="mt-6 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  signIn();
                }}
              >
                <Field label="Email" htmlFor="server-email">
                  <Input id="server-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                <Field label="Password" htmlFor="server-password">
                  <Input
                    id="server-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
                <FormError>{error}</FormError>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Signing in…" : "Sign in"}
                </Button>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
