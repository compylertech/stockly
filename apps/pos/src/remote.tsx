// The till. Sales are made against the server: a dish's price is the catalogue's, and its ingredients leave stock in the
// same step. A sale made while the server can't be reached waits on the till (lib/queue.ts) and is sent when it can.
import { useEffect, useState, useSyncExternalStore } from "react";
import type { RemoteProps } from "@stockly/contracts";
import { Loader, appsFor, setFavicon, setSuiteIdentity } from "@stockly/ui";
import { PosError, pos, type Me, type Shift } from "./api";
import { forget, recall, remember } from "./lib/queue";
import { Sales } from "./Sales";
import { Retail } from "./Retail";
import { Shifts } from "./Shifts";
import { TaxSettings } from "./TaxSettings";
import { CloseShiftModal } from "./CloseShiftModal";
import { OpenShiftModal } from "./OpenShiftModal";
import { TakeOverModal } from "./TakeOverModal";
import { useShift } from "./useShift";
import { SignIn } from "./SignIn";
import { TopBar, tabsFor, type PosTab } from "./TopBar";
import { Till } from "./Till";
import { Tables } from "./Tables";
import { TabScreen } from "./TabScreen";
import { useTillQueue } from "./useTillQueue";
import "./styles.css";

// The screen is in the address (#/pos/sales), so a reload, the back button and the app switcher all return to it.
const subscribe = (onChange: () => void) => (window.addEventListener("hashchange", onChange), () => window.removeEventListener("hashchange", onChange));
const tabIdOf = (hash: string): string | null => /^#\/pos\/tabs\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/|\?|$)/i.exec(hash)?.[1] ?? null;
const tabOf = (hash: string): PosTab => tabIdOf(hash) ? "tables" : (/^#\/pos\/(tables|sales|shifts|retail|tax)(\/|\?|$)/.exec(hash)?.[1] as PosTab | undefined) ?? "till";

export default function PosApp({ suite }: RemoteProps) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [closing, setClosing] = useState(false);
  // With no shift open the till asks for one straight away; cancelling leaves the way back on the page.
  const [opening, setOpening] = useState(true);
  // Someone else's shift that a manager is closing or handing on, from the Open a shift dialog.
  const [handling, setHandling] = useState<Shift | null>(null);
  const [taking, setTaking] = useState<Shift | null>(null);
  const [tillsSeen, setTillsSeen] = useState(0);
  // A till chosen in the Tills panel, which the open-shift dialog then starts on.
  const [wantedTill, setWantedTill] = useState<string | undefined>(undefined);
  const [error, setError] = useState("");
  const queue = useTillQueue();
  // Whether card and mobile money go through Paystack's checkout, for the screens that show its payments.
  const [paystackOn, setPaystackOn] = useState(false);
  useEffect(() => {
    if (me) pos.onlinePayments().then((r) => setPaystackOn(r.enabled)).catch(() => setPaystackOn(false));
  }, [me]);
  const shifts = useShift();
  const asked = useSyncExternalStore(subscribe, () => tabOf(window.location.hash));
  const openTab = useSyncExternalStore(subscribe, () => tabIdOf(window.location.hash));
  // A screen the person may not use opens the till instead.
  const tab = me && tabsFor(me).includes(asked) ? asked : "till";
  useEffect(() => {
    // Signed out (or not yet): the switcher doesn't name an organisation.
    if (me) setSuiteIdentity({ user: me.userId, organisation: me.organisation, apps: appsFor(me) });
    else if (me === null) setSuiteIdentity({});
  }, [me]);

  useEffect(() => {
    document.title = "POS · Stockly";
    setFavicon("pos");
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
      <TopBar me={me ?? null} tab={tab} suite={suite} queue={queue} onSignOut={() => pos.signOut().finally(() => (void forget("me"), setMe(null)))} />
      <main className="px-4 py-6 sm:px-6">
        {error && (
          <p role="alert" className="mb-4 text-sm text-danger">
            {error}
          </p>
        )}
        {me === undefined ? (
          <Loader label="Loading…" />
        ) : me === null ? (
          <SignIn onSignedIn={(who) => (setMe(who), void remember("me", who))} />
        ) : !allowed ? (
          <p className="card-elevated mx-auto max-w-md p-6 text-sm">
            {me.name}, your role isn't allowed to sell. Ask an administrator to give it “Sell at the till” in Stockly's settings.
          </p>
        ) : (
          <div className="space-y-4">
            {tab === "till" || tab === "tables" ? (
              shifts.shift === undefined ? (
                <Loader label="Loading…" />
              ) : shifts.shift === null ? (
                <div className="card-elevated mx-auto max-w-md space-y-3 p-6 text-center">
                  <h2 className="font-display text-xl">No shift is open</h2>
                  <p className="text-sm text-muted-foreground">Nothing can be sold until a till has an open shift.</p>
                  <button type="button" onClick={() => setOpening(true)} className="h-11 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground">
                    Open a shift
                  </button>
                  {handling && (
                    <CloseShiftModal
                      others
                      shift={handling}
                      waiting={0}
                      onClose={(counted, note, counts, leave, handTo) => pos.closeShift(handling.id, counted, note, counts, leave, handTo).then((r) => r.shift)}
                      onCancel={() => setHandling(null)}
                      onFinished={() => (setHandling(null), setTillsSeen((n) => n + 1), void shifts.reload())}
                    />
                  )}
                  {taking && (
                    <TakeOverModal
                      shift={taking}
                      onCancel={() => setTaking(null)}
                      onTaken={() => (setTaking(null), setOpening(false), void shifts.reload())}
                    />
                  )}
                  {opening && !handling && !taking && (
                    <OpenShiftModal
                      key={`${tillsSeen}-${wantedTill ?? ""}`}
                      me={me}
                      tillId={wantedTill}
                      onContinue={
                        me.permissions.includes("POS_MANAGE")
                          ? (id) =>
                              void pos
                                .shifts()
                                .then((all) => setTaking(all.find((s) => s.id === id) ?? null))
                                .catch(() => {})
                          : undefined
                      }
                      onTakeOver={
                        me.permissions.includes("POS_MANAGE")
                          ? (id) =>
                              void pos
                                .shifts()
                                .then((all) => setHandling(all.find((s) => s.id === id) ?? null))
                                .catch(() => {})
                          : undefined
                      }
                      onClose={() => setOpening(false)}
                      onOpen={async (tillId, openingFloat, counts, note) => {
                        await shifts.open(tillId, openingFloat, counts, note);
                        setOpening(false);
                      }}
                    />
                  )}
                </div>
              ) : (
                <>
                  {tab === "till" ? (
                    <Till me={me} queue={queue} shift={shifts.shift} onCloseShift={() => setClosing(true)} onNoShift={shifts.reload} />
                  ) : openTab ? (
                    <TabScreen id={openTab} me={me} online={queue.online} discountLimit={shifts.shift.discountLimit ?? 10} />
                  ) : (
                    <Tables manager={me.permissions.includes("POS_MANAGE")} online={queue.online} />
                  )}
                  {closing && (
                    <CloseShiftModal
                      shift={shifts.shift}
                      waiting={queue.waiting}
                      onClose={(counted, note, counts, leave, handTo) => shifts.close(shifts.shift!.id, counted, note, counts, leave, handTo)}
                      onCancel={() => setClosing(false)}
                      onFinished={() => (setClosing(false), setOpening(true), void shifts.reload())}
                    />
                  )}
                </>
              )
            ) : tab === "sales" ? (
              <Sales
                everyone={me.permissions.includes("POS_MANAGE") || me.permissions.includes("POS_REPORTS")}
                queued={queue.sales}
                waiting={queue.waiting}
                canDecide={me.permissions.includes("APPROVAL_REQUEST_DECIDE")}
                canRefund={me.permissions.includes("POS_MANAGE") || me.permissions.includes("POS_REFUND")}
                canVoid={me.permissions.includes("POS_MANAGE") || me.permissions.includes("POS_VOID")}
                canSettle={me.permissions.includes("POS_MANAGE")}
                paystack={paystackOn}
              />
            ) : tab === "shifts" ? (
              <Shifts
                manager={me.permissions.includes("POS_MANAGE")}
                ownShiftId={shifts.shift?.id ?? null}
                onTaken={() => void shifts.reload()}
                onOpenShift={(tillId) => (setWantedTill(tillId), setOpening(true), (window.location.hash = "#/pos"))}
              />
            ) : tab === "retail" ? (
              <Retail />
            ) : (
              <TaxSettings canEditRates={me.permissions.includes("TAX_CONFIG_READ") && me.permissions.includes("TAX_GROUP_READ")} />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
