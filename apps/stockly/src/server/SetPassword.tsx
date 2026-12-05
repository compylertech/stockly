// Where the emailed link lands: /reset-password?token=…&tenant=…
import { useState } from "react";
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

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-14 items-center border-b border-border bg-card px-4 sm:px-6">
        <Logo wordmark />
      </header>
      <main className="mx-auto max-w-sm px-4 py-10">
        <h1 className="font-display text-3xl">{done ? "Your password is set." : "Choose your password."}</h1>
        {done ? (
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
