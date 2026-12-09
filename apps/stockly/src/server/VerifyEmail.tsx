// Where the emailed "confirm your email" link lands: /verify-email?token=…&tenant=…
import { Check, Clock, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Loader } from "@stockly/ui";
import { Button, Logo } from "../components/ui";
import { call } from "./api";

export interface VerificationLink {
  token: string;
  organisation: string;
}

export function verificationIn(location: { pathname: string; search: string }): VerificationLink | null {
  if (!location.pathname.endsWith("/verify-email")) return null;
  const query = new URLSearchParams(location.search);
  return { token: query.get("token") ?? "", organisation: query.get("tenant") ?? "" };
}

type View = "checking" | "success" | "expired" | "error";

export function VerifyEmail({ link }: { link: VerificationLink }) {
  const [view, setView] = useState<View>(link.token && link.organisation ? "checking" : "expired");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!link.token || !link.organisation) return;
    setView("checking");
    call<{ status: "success" | "expired" | "error" }>("verify-email", { token: link.token, organisation: link.organisation })
      .then((r) => setView(r.status))
      .catch(() => setView("error"));
  }, [link.token, link.organisation, attempt]);

  const shown = {
    success: { icon: <Check className="h-7 w-7 text-success" aria-hidden />, title: "Your email is confirmed.", text: "Thank you. You can sign in now." },
    expired: { icon: <Clock className="h-7 w-7 text-muted-foreground" aria-hidden />, title: "This link has run out.", text: "A link works once, and for a limited time. Ask your administrator to send you a new one." },
    error: { icon: <X className="h-7 w-7 text-danger" aria-hidden />, title: "We couldn't check your link.", text: "Something went wrong on our side. Try again in a moment." },
  } as const;

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-14 items-center border-b border-border bg-card px-4 sm:px-6">
        <Logo wordmark />
      </header>
      <main className="mx-auto max-w-sm px-4 py-10 text-center">
        {view === "checking" ? (
          <Loader label="Checking your link…" />
        ) : (
          <>
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">{shown[view].icon}</div>
            <h1 className="font-display text-3xl">{shown[view].title}</h1>
            <p className="mt-3 text-sm text-muted-foreground">{shown[view].text}</p>
            {view === "success" && (
              // A full load, so the used link leaves the address bar.
              <Button className="mt-6 w-full" onClick={() => window.location.replace("/#/")}>
                Sign in
              </Button>
            )}
            {view === "error" && (
              <Button className="mt-6 w-full" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Button>
            )}
          </>
        )}
      </main>
    </div>
  );
}
