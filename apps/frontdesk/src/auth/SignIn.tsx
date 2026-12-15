import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Checkbox, Field, FormError, Input, OrgMark } from "../ui";
import { signIn, type Me, type Workspace } from "./api";
import { AuthShell } from "./AuthShell";

/** Frontdesk's own sign-in. Someone in more than one organisation says which to sign in to. */
export function SignIn({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [choose, setChoose] = useState<Workspace[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const enter = async (organisation?: string) => {
    setBusy(true);
    setError("");
    try {
      const result = await signIn({ email: email.trim(), password, organisation, remember });
      if ("choose" in result) {
        if (!result.choose.length) setError("Your account isn't part of a workspace yet. Ask your administrator.");
        else setChoose(result.choose);
        return;
      }
      onSignedIn(result);
    } catch (e) {
      setError((e as Error).message);
      setPassword("");
      setChoose(null);
    } finally {
      setBusy(false);
    }
  };

  if (choose)
    return (
      <AuthShell>
        <div className="eyebrow">Your workspaces</div>
        <h1 className="mt-3 font-display text-4xl leading-[1.1] text-foreground">Choose a workspace.</h1>
        <p className="mt-3 text-sm text-muted-foreground">You belong to more than one. Your role is shown on each.</p>
        <ul className="mt-8 grid gap-2">
          {choose.map((w) => (
            <li key={w.code}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void enter(w.code)}
                className="flex w-full items-center gap-3 rounded-lg border border-border bg-white px-3 py-3 text-left transition-colors hover:border-primary disabled:opacity-60"
              >
                <OrgMark short={w.name.slice(0, 2).toUpperCase()} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{w.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{w.role}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <FormError>{error}</FormError>
        <Button variant="ghost" size="sm" className="mt-3" onClick={() => setChoose(null)}>
          Use a different account
        </Button>
      </AuthShell>
    );

  return (
    <AuthShell>
      <div className="eyebrow">Welcome</div>
      <h1 className="mt-3 font-display text-4xl leading-[1.1] text-foreground">Sign in to Frontdesk.</h1>
      <p className="mt-3 text-sm text-muted-foreground">Use your staff account to see today's arrivals, the rooms and the calendar.</p>
      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void enter();
        }}
      >
        <Field label="Email or username" htmlFor="fd-email">
          <Input id="fd-email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="fd-password">
          <Input id="fd-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <Checkbox checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Keep me signed in on this device
        </label>
        <FormError>{error}</FormError>
        <Button type="submit" className="h-12 w-full text-[15px]" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link to="/frontdesk/forgot" className="font-medium text-primary-ink underline">
          Forgot password?
        </Link>
      </p>
    </AuthShell>
  );
}
