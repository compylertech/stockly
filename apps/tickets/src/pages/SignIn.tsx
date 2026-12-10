import { useState } from "react";
import { Link } from "../compat/router";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "../layouts/AuthLayout";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Checkbox } from "../components/ui/checkbox";
import { signIn, type SignedIn, type Workspace } from "../lib/api/auth.functions";

export function SignInPage({ onSignedIn }: { onSignedIn: (me: SignedIn) => void }) {
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  // Someone who belongs to more than one organisation says which to sign in to.
  const [choose, setChoose] = useState<{ email: string; password: string; workspaces: Workspace[] } | null>(null);

  async function enter(email: string, password: string, organisation?: string) {
    setPending(true);
    try {
      const result = await signIn({ email, password, organisation, remember: rememberMe });
      if ("choose" in result) {
        if (!result.choose.length) toast.error("Your account isn't part of a workspace yet. Ask your administrator.");
        else setChoose({ email, password, workspaces: result.choose });
        return;
      }
      onSignedIn(result);
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Sign in failed. Check your credentials and try again.");
    } finally {
      setPending(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    if (!email || !password) {
      toast.error("Enter your email and password.");
      return;
    }
    await enter(email, password);
  }

  if (choose)
    return (
      <AuthLayout topRight={null}>
        <div className="space-y-8">
          <div className="space-y-3">
            <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">Choose a workspace</div>
            <h1 className="font-display text-4xl leading-[1.05] text-foreground">Which one<br />today?</h1>
          </div>
          <ul className="space-y-2">
            {choose.workspaces.map((w) => (
              <li key={w.code}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void enter(choose.email, choose.password, w.code)}
                  className="flex w-full items-center justify-between rounded-md border border-border bg-card px-4 py-3 text-left hover:border-foreground disabled:opacity-60"
                >
                  <span className="font-medium text-foreground">{w.name}</span>
                  <span className="text-xs text-muted-foreground">{w.role}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setChoose(null)} className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Use a different account
          </button>
        </div>
      </AuthLayout>
    );

  return (
    <AuthLayout topRight={null}>
      <div className="space-y-10">
        <div className="space-y-3">
          <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
            Welcome back
          </div>
          <h1 className="font-display text-4xl leading-[1.05] text-foreground">
            Sign in to your
            <br />
            workspace.
          </h1>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="space-y-1.5">
            <Label
              htmlFor="email"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Email
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@company.com"
              className="h-11 rounded-md border-x-0 border-t-0 border-b border-border bg-transparent px-0 focus-visible:border-foreground focus-visible:ring-0"
            />
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor="password"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Password
            </Label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={show ? "text" : "password"}
                placeholder="••••••••"
                className="h-11 rounded-md border-x-0 border-t-0 border-b border-border bg-transparent px-0 pr-8 focus-visible:border-foreground focus-visible:ring-0"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute right-0 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Toggle password"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <Checkbox
                id="keep"
                checked={rememberMe}
                onCheckedChange={(v) => setRememberMe(v === true)}
              />{" "}
              Keep me signed in
            </label>
            <Link
              to="/app/forgot"
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Button
            type="submit"
            disabled={pending}
            className="mt-4 h-12 w-full rounded-md text-sm tracking-wide"
          >
            Continue
          </Button>
        </form>

        <div className="border-t border-border pt-6 text-xs text-muted-foreground">
          One account for every app your organisation has.
        </div>
      </div>
    </AuthLayout>
  );
}
