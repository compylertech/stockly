// Where the emailed link lands: /reset-password?token=…&tenant=…
import { useEffect, useState } from "react";
import { Button, Field, FormError, Input, Logo } from "../components/ui";
import { server, type ServerError } from "./api";

export interface InvitationLink {
  token: string;
  organisation: string;
}

export function invitationIn(location: { pathname: string; search: string }): InvitationLink | null {
  if (!location.pathname.endsWith("/reset-password")) return null;
  const query = new URLSearchParams(location.search);
  return { token: query.get("token") ?? "", organisation: query.get("tenant") ?? "" };
}

export function SetPassword({ link }: { link: InvitationLink }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  // Whether the link can still be used, asked before a password is typed: a dead one says so, with a way to ask for a new one.
  const [usable, setUsable] = useState<boolean | null>(link.token && link.organisation ? null : false);
  useEffect(() => {
    if (!link.token || !link.organisation) return;
    server
      .passwordLink(link.token, link.organisation)
      .then((r) => setUsable(r.valid))
      // Not asked (the server can't be reached): the form is shown and the answer comes when the password is sent.
      .catch(() => setUsable(true));
  }, [link.token, link.organisation]);

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-14 items-center border-b border-border bg-card px-4 sm:px-6">
        <Logo wordmark />
      </header>
      <main className="mx-auto max-w-sm px-4 py-10">
        <h1 className="font-display text-3xl">{done ? "Your password is set." : usable === false ? "This link has run out." : "Choose your password."}</h1>
        {usable === false && !done ? (
          <>
            <p className="mt-3 text-sm text-muted-foreground">A link works for an hour, and once. Ask for a new one and we'll email it.</p>
            <Button className="mt-6 w-full" onClick={() => window.location.replace("/#/?forgot=1")}>
              Send me a new link
            </Button>
          </>
        ) : usable === null && !done ? (
          <p className="mt-3 text-sm text-muted-foreground">Checking your link…</p>
        ) : done ? (
          // A full load, so the used link leaves the address bar.
          <Button className="mt-6 w-full" onClick={() => window.location.replace("/#/server")}>
            Sign in
          </Button>
        ) : (
          <form
            className="mt-6 space-y-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (password.length < 8) return setError("Use at least 8 characters.");
              if (password !== again) return setError("The two passwords don't match.");
              setBusy(true);
              server
                .setPassword(link.token, link.organisation, password)
                .then(() => setDone(true))
                .catch((failure: ServerError) => {
                  setError(failure.message);
                  setBusy(false);
                });
            }}
          >
            <Field label="New password" htmlFor="new-password" hint="At least 8 characters">
              <Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <Field label="Type it again" htmlFor="new-password-again">
              <Input id="new-password-again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
            </Field>
            <FormError>{error}</FormError>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Saving…" : "Set password"}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
