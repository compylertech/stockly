import { useState } from "react";
import { Button, Field, FormError, Input, Notice } from "../components/ui";
import { server, type ServerError } from "./api";

/** Asking for an emailed link to choose a new password. Whatever the address, the answer is the same: it never says who has an account. */
export function ForgotPassword({ email: given, onBack }: { email?: string; onBack: () => void }) {
  const [email, setEmail] = useState(given ?? "");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (sentTo)
    return (
      <>
        <div className="eyebrow">Check your email</div>
        <h1 className="mt-3 font-display text-4xl leading-[1.1] text-foreground">Link on its way.</h1>
        <div className="mt-4">
          <Notice>
            If there is an account for <b>{sentTo}</b>, we have emailed a link to choose a new password. It works for an hour, and once.
          </Notice>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">Nothing there? Look in your spam folder, or ask again in a few minutes.</p>
        <Button variant="outline" className="mt-6 w-full" onClick={onBack}>
          Back to sign in
        </Button>
      </>
    );

  return (
    <>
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
          server
            .forgotPassword(value)
            .then(() => setSentTo(value))
            .catch((failure: ServerError) => setError(failure.message))
            .finally(() => setBusy(false));
        }}
      >
        <Field label="Email" htmlFor="forgot-email">
          <Input id="forgot-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <FormError>{error}</FormError>
        <Button type="submit" className="h-12 w-full text-[15px]" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm">
        <button type="button" onClick={onBack} className="font-medium text-primary-ink underline">
          Back to sign in
        </button>
      </p>
    </>
  );
}
