import { useState } from "react";
import { ShoppingBag } from "lucide-react";
import { BffError, suiteAuth, type Me, type Organisation } from "./lib/bff";

/** Signing in to Shoply: the suite's own sign-in, so the same account opens every app the organisation has. */
export function SignIn({ onSignedIn }: { onSignedIn: (me: Me) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [choose, setChoose] = useState<Organisation[] | null>(null);
  const [organisation, setOrganisation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await suiteAuth.signIn(email.trim(), password, choose ? organisation : undefined, remember);
      if ("choose" in result) {
        if (!result.choose.length) setError("This account isn't set up for Shoply.");
        else {
          setChoose(result.choose);
          setOrganisation(result.choose[0].code);
        }
      } else onSignedIn(result);
    } catch (err) {
      setError(err instanceof BffError ? err.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-[var(--a-side)] px-6">
      <form onSubmit={submit} noValidate className="w-full max-w-sm space-y-4 bg-[var(--a-surface-alt)] p-8">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center bg-black text-white">
            <ShoppingBag className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="m-0 mt-3 text-[20px] font-semibold tracking-tight">Shoply</h1>
          <p className="m-0 mt-1 text-[11px] uppercase tracking-[0.2em] text-black/45">Online store admin</p>
        </div>
        <label className="block">
          <span className="mb-1 block text-[11px] text-black/50">Email</span>
          <input type="email" autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="a-input w-full" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] text-black/50">Password</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="a-input w-full" />
        </label>
        {choose && (
          <label className="block">
            <span className="mb-1 block text-[11px] text-black/50">Shop</span>
            <select value={organisation} onChange={(e) => setOrganisation(e.target.value)} className="a-input w-full">
              {choose.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex items-center gap-2 text-[12.5px] text-black/70">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in on this device
        </label>
        {error && (
          <p role="alert" className="m-0 border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[12.5px] leading-5 text-[#991b1b]">
            {error}
          </p>
        )}
        <button className="a-btn-solid w-full" disabled={busy || !email || !password}>
          {busy ? "Signing in..." : choose ? "Continue" : "Sign in"}
        </button>
        <p className="pt-1 text-center text-[12.5px]">
          <a href="/#/?forgot=1" className="a-link">
            Forgot password?
          </a>
        </p>
      </form>
    </div>
  );
}
