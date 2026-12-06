// The till. Sales are made against the server: a dish's price is the catalogue's, and its ingredients leave stock in the
// same step. Selling while offline is still only the trial in OfflineTrial.tsx, which is not part of this screen.
import { useEffect, useState } from "react";
import type { RemoteProps } from "@stockly/contracts";
import { AppSwitcher } from "@stockly/ui";
import { PosError, pos, type Me } from "./api";
import { OfflineTrial } from "./OfflineTrial";
import { Sales } from "./Sales";
import { SignIn } from "./SignIn";
import { Till } from "./Till";
import "./styles.css";

export default function PosApp({ suite }: RemoteProps) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [tab, setTab] = useState<"till" | "sales">("till");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "POS · Stockly";
    pos
      .me()
      .then(setMe)
      .catch((e: PosError) => (e.code === "SIGNED_OUT" ? setMe(null) : (setError(e.message), setMe(null))));
  }, []);

  const allowed = me?.permissions.includes("POS_SELL") || me?.permissions.includes("POS_MANAGE");
  return (
    <div data-app="pos">
      <header className="flex h-14 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-6">
        <h1 className="font-display text-lg text-foreground">POS</h1>
        <div className="flex items-center gap-3">
          {me && (
            <button type="button" className="text-sm text-muted-foreground hover:underline" onClick={() => pos.signOut().finally(() => setMe(null))}>
              Sign out
            </button>
          )}
          <AppSwitcher suite={suite} />
        </div>
      </header>
      <main className="px-4 py-6 sm:px-6">
        {error && (
          <p role="alert" className="mb-4 text-sm text-danger">
            {error}
          </p>
        )}
        {me === undefined ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : me === null ? (
          <SignIn onSignedIn={setMe} />
        ) : !allowed ? (
          <p className="card-elevated mx-auto max-w-md p-6 text-sm">
            {me.name}, your role isn't allowed to sell. Ask an administrator to give it “Sell at the till” in Stockly's settings.
          </p>
        ) : (
          <div className="space-y-4">
            <div role="tablist" className="flex gap-1 border-b border-border">
              {(["till", "sales"] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  type="button"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`px-4 py-2 text-sm font-medium ${tab === t ? "border-b-2 border-primary text-foreground" : "text-muted-foreground"}`}
                >
                  {t === "till" ? "Till" : "Sales"}
                </button>
              ))}
            </div>
            {tab === "till" ? <Till me={me} /> : <Sales everyone={me.permissions.includes("POS_MANAGE")} />}
          </div>
        )}
        <OfflineTrial />
      </main>
    </div>
  );
}
