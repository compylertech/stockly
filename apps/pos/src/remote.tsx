// The till. Sales are made against the server: a dish's price is the catalogue's, and its ingredients leave stock in the
// same step. Selling while offline is still only the trial in OfflineTrial.tsx, which is not part of this screen.
import { useEffect, useState } from "react";
import type { RemoteProps } from "@stockly/contracts";
import { AppSwitcher } from "@stockly/ui";
import { PosError, pos, type Me } from "./api";
import { OfflineTrial } from "./OfflineTrial";
import { forget, recall, remember } from "./lib/queue";
import { Sales } from "./Sales";
import { Retail } from "./Retail";
import { Shifts } from "./Shifts";
import { TaxSettings } from "./TaxSettings";
import { CloseShift, OpenShift } from "./ShiftGate";
import { useShift } from "./useShift";
import { SignIn } from "./SignIn";
import { Till } from "./Till";
import { useTillQueue } from "./useTillQueue";
import "./styles.css";

export default function PosApp({ suite }: RemoteProps) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [tab, setTab] = useState<"till" | "sales" | "shifts" | "retail" | "tax">("till");
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState("");
  const queue = useTillQueue();
  const shifts = useShift();

  useEffect(() => {
    document.title = "POS · Stockly";
    pos
      .me()
      .then((who) => (setMe(who), void remember("me", who)))
      .catch(async (e: PosError) => {
        if (e.code === "SIGNED_OUT") return setMe(null);
        // The server can't be reached: carry on as whoever was signed in last. The server checks every sale again.
        const known = e.code === "SERVER_UNAVAILABLE" ? await recall<Me>("me") : undefined;
        if (known) return setMe(known.value);
        setError(e.message);
        setMe(null);
      });
  }, []);

  const allowed = me?.permissions.includes("POS_SELL") || me?.permissions.includes("POS_MANAGE");
  return (
    <div data-app="pos">
      <header className="flex h-14 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-6">
        <h1 className="font-display text-lg text-foreground">POS</h1>
        <div className="flex items-center gap-3">
          {me && (
            <button
              type="button"
              className="text-sm text-muted-foreground hover:underline"
              onClick={() => pos.signOut().finally(() => (void forget("me"), setMe(null)))}
            >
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
          <SignIn onSignedIn={(who) => (setMe(who), void remember("me", who))} />
        ) : !allowed ? (
          <p className="card-elevated mx-auto max-w-md p-6 text-sm">
            {me.name}, your role isn't allowed to sell. Ask an administrator to give it “Sell at the till” in Stockly's settings.
          </p>
        ) : (
          <div className="space-y-4">
            <div role="tablist" className="flex gap-1 border-b border-border">
              {(
                (me.permissions.includes("POS_MANAGE") ? ["till", "sales", "shifts", "retail", "tax"] : ["till", "sales", "shifts"]) as (
                  | "till"
                  | "sales"
                  | "shifts"
                  | "retail"
                  | "tax"
                )[]
              ).map((t) => (
                <button
                  key={t}
                  role="tab"
                  type="button"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`px-4 py-2 text-sm font-medium ${tab === t ? "border-b-2 border-primary text-foreground" : "text-muted-foreground"}`}
                >
                  {t === "till" ? "Till" : t === "sales" ? "Sales" : t === "shifts" ? "Shifts" : t === "retail" ? "Retail items" : "Tax"}
                </button>
              ))}
            </div>
            <p
              role="status"
              className={`rounded-lg border px-3 py-2 text-sm ${queue.online ? "border-border" : "border-[#FEDF89] bg-[#FFFAEB] text-[#93370D]"}`}
            >
              <b>{queue.online ? "Connected" : "Offline"}</b> · {queue.waiting} sale{queue.waiting === 1 ? "" : "s"} to send
              {queue.held > 0 && ` · ${queue.held} held for review`}
              {queue.link === "signed-out" && queue.waiting > 0 && " · sign in again to send them"}
            </p>
            {tab === "till" ? (
              shifts.shift === undefined ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : shifts.shift === null ? (
                <OpenShift onOpen={shifts.open} />
              ) : closing ? (
                <CloseShift
                  shift={shifts.shift}
                  waiting={queue.waiting}
                  onClose={(counted, note) => shifts.close(shifts.shift!.id, counted, note)}
                  onCancel={() => setClosing(false)}
                  onFinished={() => (setClosing(false), void shifts.reload())}
                />
              ) : (
                <div className="space-y-4">
                  <p className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>
                      <b>{shifts.shift.till}</b> · shift open since{" "}
                      {new Intl.DateTimeFormat("en-GB", { timeStyle: "short" }).format(new Date(shifts.shift.openedAt))}
                    </span>
                    <button type="button" onClick={() => setClosing(true)} className="h-9 rounded-md border border-border px-3">
                      Close shift
                    </button>
                  </p>
                  <Till me={me} queue={queue} onNoShift={shifts.reload} />
                </div>
              )
            ) : tab === "sales" ? (
              <Sales everyone={me.permissions.includes("POS_MANAGE")} queued={queue.sales} canDecide={me.permissions.includes("APPROVAL_REQUEST_DECIDE")} />
            ) : tab === "shifts" ? (
              <Shifts manager={me.permissions.includes("POS_MANAGE")} />
            ) : tab === "retail" ? (
              <Retail />
            ) : (
              <TaxSettings canEditRates={me.permissions.includes("TAX_CONFIG_READ") && me.permissions.includes("TAX_GROUP_READ")} />
            )}
          </div>
        )}
        <OfflineTrial />
      </main>
    </div>
  );
}
