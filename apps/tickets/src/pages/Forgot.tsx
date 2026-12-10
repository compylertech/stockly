import { useState } from "react";
import { Link } from "../compat/router";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "../layouts/AuthLayout";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { requestPasswordReset } from "../lib/api/auth.functions";

export function ForgotPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    const value = email.trim();
    if (!value) {
      toast.error("Enter your email address.");
      return;
    }
    setPending(true);
    try {
      await requestPasswordReset({ data: { email: value } });
      setSentTo(value);
    } catch (err) {
      toast.error(
        err instanceof Error && err.message ? err.message : "Couldn't send the recovery link.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      topRight={
        <>
          Remembered it?{" "}
          <Link to="/" className="font-medium text-foreground underline-offset-4 hover:underline">Sign in</Link>
        </>
      }
    >
      <div className="space-y-10">
        <div className="space-y-3">
          <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">Recovery</div>
          <h1 className="font-display text-4xl leading-[1.05] text-foreground">Reset your<br />password.</h1>
          <p className="text-sm text-muted-foreground">
            {sentTo
              ? "If an account exists for that address, a secure reset link is on its way."
              : "We'll email you a secure link to set a new one."}
          </p>
        </div>
        {sentTo ? (
          <div className="space-y-5">
            <div className="rounded-md border border-border bg-card p-4 text-sm text-foreground">
              Reset link sent to <span className="font-medium">{sentTo}</span>. Check your inbox and spam folder.
            </div>
            <button
              type="button"
              onClick={() => { setSentTo(null); setEmail(""); }}
              className="flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" /> Try another account
            </button>
          </div>
        ) : (
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Email</Label>
              <Input id="email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="h-11 rounded-md border-x-0 border-t-0 border-b border-border bg-transparent px-0 focus-visible:border-foreground focus-visible:ring-0" />
            </div>
            <Button type="submit" disabled={pending} className="mt-2 h-12 w-full rounded-md text-sm">Send recovery link</Button>
            <Link to="/" className="flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ChevronLeft className="h-4 w-4" /> Try another account
            </Link>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
