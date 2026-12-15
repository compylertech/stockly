import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Field, FormError, Input, Notice } from "../ui";
import { requestPasswordReset } from "./api";
import { AuthShell } from "./AuthShell";

/** Asking for an emailed link to choose a new password. Whatever the address, the answer is the same: it never says who has an account. */
export function Forgot() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (sentTo)
    return (
      <AuthShell>
        <div className="eyebrow">Check your email</div>
        <h1 className="mt-3 font-display text-4xl leading-[1.1] text-foreground">Link on its way.</h1>
        <div className="mt-4">
          <Notice>
            If there is an account for <b>{sentTo}</b>, we have emailed a link to choose a new password. It works for an hour, and once.
          </Notice>
        </div>
        <Link to="/frontdesk" className="mt-6 block text-center text-sm font-medium text-primary-ink underline">
          Back to sign in
        </Link>
      </AuthShell>
    );

  return (
    <AuthShell>
      <div className="eyebrow">Password</div>
      <h1 className="mt-3 font-display text-4xl leading-[1.1] text-foreground">Forgot your password?</h1>
      <p className="mt-3 text-sm text-muted-foreground">Enter the email you sign in with. We'll send a link to choose a new one.</p>
      <form
        className="mt-8 space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const value = email.trim();
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return setError("Enter a valid email address.");
          setBusy(true);
          setError("");
          requestPasswordReset(value)
            .then(() => setSentTo(value))
            .catch((failure: Error) => setError(failure.message))
            .finally(() => setBusy(false));
        }}
      >
        <Field label="Email" htmlFor="fd-forgot">
          <Input id="fd-forgot" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <FormError>{error}</FormError>
        <Button type="submit" className="h-12 w-full text-[15px]" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link to="/frontdesk" className="font-medium text-primary-ink underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
