import { useState } from "react";
import { PosError, pos, type Me, type Organisation } from "./api";

export function SignIn({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [choose, setChoose] = useState<Organisation[] | null>(null);
  const [organisation, setOrganisation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await pos.signIn(email.trim(), password, choose ? organisation : undefined);
      if ("choose" in result) {
        setChoose(result.choose);
        setOrganisation(result.choose[0]?.code ?? "");
      } else onSignedIn(result);
    } catch (err) {
      setError((err as PosError).message);
    } finally {
      setBusy(false);
    }
  };

  const field = "mt-1 h-11 w-full rounded-md border border-border bg-white px-3 text-sm";
  return (
    <form onSubmit={submit} className="card-elevated mx-auto mt-10 max-w-sm space-y-4 p-6">
      <h2 className="font-display text-2xl">Sign in to the till</h2>
      <label className="block text-sm font-medium">
        Email
        <input className={field} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="block text-sm font-medium">
        Password
        <input className={field} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      {choose && (
        <label className="block text-sm font-medium">
          Business
          <select className={field} value={organisation} onChange={(e) => setOrganisation(e.target.value)}>
            {choose.map((o) => (
              <option key={o.code} value={o.code}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="h-11 w-full rounded-md bg-primary text-sm font-medium text-primary-foreground disabled:opacity-60">
        {choose ? "Continue" : "Sign in"}
      </button>
      {/* Choosing a new password is done on Stockly's own sign-in screen: the same account signs in to both. */}
      <p className="text-center text-sm">
        <a href="/#/?forgot=1" className="font-medium text-primary underline">
          Forgot password?
        </a>
      </p>
    </form>
  );
}
