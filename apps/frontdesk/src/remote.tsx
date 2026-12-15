// Frontdesk, inside the suite: the day at a hotel's front desk. A main app: it has its own sign-in, and the same account as every other app.
import { useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import type { RemoteProps } from "@stockly/contracts";
import { Loader, SuiteContext, appsFor, landingOf, setFavicon, setSuiteIdentity } from "@stockly/ui";
import { SIGNED_OUT, whoAmI, type Me } from "./auth/api";
import { Forgot } from "./auth/Forgot";
import { SignIn } from "./auth/SignIn";
import { SessionProvider } from "./layout/Shell";
import { Assignments } from "./pages/Assignments";
import { BookingDetails } from "./pages/BookingDetails";
import { Bookings } from "./pages/Bookings";
import { Calendar } from "./pages/Calendar";
import { GuestDetails } from "./pages/GuestDetails";
import { Guests } from "./pages/Guests";
import { NewBooking } from "./pages/NewBooking";
import { Rooms } from "./pages/Rooms";
import { Today } from "./pages/Today";
import "./styles.css";

export default function FrontdeskApp({ suite }: RemoteProps) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  useEffect(() => {
    document.title = "Frontdesk · Stockly";
    setFavicon("frontdesk");
    void whoAmI().then(setMe);
    const out = () => setMe(null);
    window.addEventListener(SIGNED_OUT, out);
    return () => window.removeEventListener(SIGNED_OUT, out);
  }, []);

  useEffect(() => {
    if (me) setSuiteIdentity({ user: me.userId, organisation: me.organisation, apps: appsFor(me) });
    else if (me === null) setSuiteIdentity({});
  }, [me]);

  // The organisation they signed in to may not have Frontdesk: they are taken to the first app it does have.
  const apps = me ? appsFor(me) : [];
  useEffect(() => {
    if (me && !apps.includes("frontdesk") && apps[0]) window.location.replace("/" + landingOf(apps[0]));
  }, [me, apps]);

  const root = (children: React.ReactNode) => (
    <div data-app="frontdesk" className="min-h-screen">
      <SuiteContext.Provider value={suite}>{children}</SuiteContext.Provider>
    </div>
  );

  if (me === undefined) return <Loader label="Loading…" />;
  if (me === null)
    return root(
      <HashRouter>
        <Routes>
          <Route path="/frontdesk/forgot" element={<Forgot />} />
          <Route path="*" element={<SignIn onSignedIn={(who) => (setMe(who), (window.location.hash = "#/frontdesk/today"))} />} />
        </Routes>
      </HashRouter>,
    );
  if (!apps.includes("frontdesk"))
    return root(
      <div className="grid min-h-screen place-items-center px-6 text-center text-sm text-muted-foreground">
        <p>Your organisation doesn't have Frontdesk. Use the app switcher to open another app.</p>
      </div>,
    );

  return root(
    <SessionProvider value={me}>
      <HashRouter>
        <Routes>
          <Route path="/frontdesk/today" element={<Today />} />
          <Route path="/frontdesk/calendar" element={<Calendar />} />
          <Route path="/frontdesk/bookings" element={<Bookings />} />
          <Route path="/frontdesk/bookings/new" element={<NewBooking />} />
          <Route path="/frontdesk/bookings/:id" element={<BookingDetails />} />
          <Route path="/frontdesk/guests" element={<Guests />} />
          <Route path="/frontdesk/guests/:id" element={<GuestDetails />} />
          <Route path="/frontdesk/rooms" element={<Rooms />} />
          <Route path="/frontdesk/assignments" element={<Assignments />} />
          <Route path="*" element={<Navigate to="/frontdesk/today" replace />} />
        </Routes>
      </HashRouter>
    </SessionProvider>,
  );
}
