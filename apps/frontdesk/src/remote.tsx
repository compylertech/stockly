// Frontdesk, inside the suite: the day at a hotel's front desk. A main app: it has its own sign-in, and the same account as every other app.
import { useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import type { RemoteProps } from "@stockly/contracts";
import { Loader, SuiteContext, appsFor, landingOf, setFavicon, setSuiteIdentity } from "@stockly/ui";
import { SIGNED_OUT, whoAmI, type Me } from "./auth/api";
import { Forgot } from "./auth/Forgot";
import { SignIn } from "./auth/SignIn";
import { IdentityProvider } from "./compat/identity";
import { PropertyProvider } from "./data/frontdesk";
import AppLayout from "./proto/AppLayout";
import AccountSettings from "./proto/pages/AccountSettings";
import AddNewBooking from "./proto/pages/AddNewBooking";
import AddNewRoom from "./proto/pages/AddNewRoom";
import BookingDetails from "./proto/pages/BookingDetails";
import Bookings from "./proto/pages/Bookings";
import Dashboard from "./proto/pages/Dashboard";
import FrontDesk from "./proto/pages/FrontDesk";
import GuestDetails from "./proto/pages/GuestDetails";
import Guests from "./proto/pages/Guests";
import AddNewProgram from "./proto/pages/AddNewProgram";
import Attendance from "./proto/pages/Attendance";
import Housekeeping from "./proto/pages/Housekeeping";
import TasksMaintenance from "./proto/pages/TasksMaintenance";
import ShiftScheduling from "./proto/pages/ShiftScheduling";
import Staff from "./proto/pages/Staff";
import GuestDirectory from "./staff/GuestDirectory";
import LoyaltyProgramDetails from "./proto/pages/LoyaltyProgramDetails";
import LoyaltyPrograms from "./proto/pages/LoyaltyPrograms";
import PaymentsInvoices from "./proto/pages/PaymentsInvoices";
import Reports from "./proto/pages/Reports";
import RevenueOverview from "./proto/pages/RevenueOverview";
import OrganisationSettings from "./proto/pages/OrganisationSettings";
import RoomAssignments from "./proto/pages/RoomAssignments";
import RoomDetails from "./proto/pages/RoomDetails";
import RoomStatus from "./proto/pages/RoomStatus";
import "./auth.css";
import "./styles.css";

export default function FrontdeskApp({ suite }: RemoteProps) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  useEffect(() => {
    document.title = "FrontDesk · Stockly";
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

  // The sign-in screens are the suite's (Stockly-like); the screens after it are the prototype's, each with its own tokens.
  const root = (children: React.ReactNode, app: "frontdesk" | "frontdesk-auth" = "frontdesk") => (
    <div data-app={app} className="min-h-screen">
      <SuiteContext.Provider value={suite}>{children}</SuiteContext.Provider>
    </div>
  );

  if (me === undefined) return <Loader label="Loading…" />;
  if (me === null)
    return root(
      <HashRouter>
        <Routes>
          <Route path="/frontdesk/forgot" element={<Forgot />} />
          <Route path="*" element={<SignIn onSignedIn={(who) => (setMe(who), (window.location.hash = "#/frontdesk"))} />} />
        </Routes>
      </HashRouter>,
      "frontdesk-auth",
    );
  if (!apps.includes("frontdesk"))
    return root(
      <div className="grid min-h-screen place-items-center px-6 text-center text-sm text-muted-foreground">
        <p>Your organisation doesn't have FrontDesk. Use the app switcher to open another app.</p>
      </div>,
      "frontdesk-auth",
    );

  return root(
    <IdentityProvider me={me}>
      <PropertyProvider user={me.userId}>
      <HashRouter>
        <Routes>
          {/* The screens are the prototype's own (see scripts/frontdesk-port.mjs); /frontdesk is its "/". */}
          <Route path="/frontdesk" element={<AppLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="front-desk" element={<FrontDesk />} />
            <Route path="bookings" element={<Bookings />} />
            <Route path="guests" element={<Guests />} />
            <Route path="room-status" element={<RoomStatus />} />
            <Route path="room-assignments" element={<RoomAssignments />} />
            <Route path="add-new-booking" element={<AddNewBooking />} />
            <Route path="booking/:bookingId" element={<BookingDetails />} />
            <Route path="guest/:guestId" element={<GuestDetails />} />
            <Route path="room/:roomId" element={<RoomDetails />} />
            <Route path="add-new-room" element={<AddNewRoom />} />
            <Route path="loyalty-programs" element={<LoyaltyPrograms />} />
            <Route path="loyalty-program/:programId" element={<LoyaltyProgramDetails />} />
            <Route path="add-new-program" element={<AddNewProgram />} />
            <Route path="staff" element={<Staff />} />
            <Route path="guest-directory" element={<GuestDirectory />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="housekeeping" element={<Housekeeping />} />
            <Route path="tasks-maintenance" element={<TasksMaintenance />} />
            <Route path="shift-scheduling" element={<ShiftScheduling />} />
            <Route path="revenue-overview" element={<RevenueOverview />} />
            <Route path="payments-invoices" element={<PaymentsInvoices />} />
            <Route path="reports" element={<Reports />} />
            <Route path="account-settings" element={<AccountSettings />} />
            <Route path="organisation-settings" element={<OrganisationSettings />} />
          </Route>
          <Route path="*" element={<Navigate to="/frontdesk" replace />} />
        </Routes>
      </HashRouter>
      </PropertyProvider>
    </IdentityProvider>,
  );
}
