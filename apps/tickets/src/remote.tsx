// Ticketly, inside the suite: tickets, clients, people, reporting. Rebuilt from the standalone Ticketly app (ADTECH v2) screen for screen;
// its data comes from the same server functions, run by the suite's BFF for the signed-in person.
import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { QueryClient } from "@tanstack/react-query";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import type { RemoteProps } from "@stockly/contracts";
import { Loader, SuiteContext, appsFor, landingOf, setFavicon, setSuiteIdentity } from "@stockly/ui";
import { UserProvider, type TicketsUser } from "./compat/router";
import { SignInPage } from "./pages/SignIn";
import { ForgotPage } from "./pages/Forgot";
import type { SignedIn } from "./lib/api/auth.functions";
import { AppProviders } from "./app/providers";
import { SIGNED_OUT_EVENT } from "./lib/rpc";
import "./styles.css";

// Each screen is loaded when it is opened: the charts of Reporting are not paid for by someone who only reads tickets.
const OverviewPage = lazy(() => import("./pages/Overview").then((m) => ({ default: m.OverviewPage })));
const TicketsPage = lazy(() => import("./pages/Tickets").then((m) => ({ default: m.TicketsPage })));
const TicketDetailPage = lazy(() => import("./pages/TicketDetail").then((m) => ({ default: m.TicketDetailPage })));
const ClientsPage = lazy(() => import("./pages/Clients").then((m) => ({ default: m.ClientsPage })));
const ClientDetailPage = lazy(() => import("./pages/ClientDetail").then((m) => ({ default: m.ClientDetailPage })));
const ClientGroupDetailPage = lazy(() => import("./pages/ClientGroupDetail").then((m) => ({ default: m.ClientGroupDetailPage })));
const PeoplePage = lazy(() => import("./pages/People").then((m) => ({ default: m.PeoplePage })));
const PersonDetailPage = lazy(() => import("./pages/PersonDetail").then((m) => ({ default: m.PersonDetailPage })));
const ReportingPage = lazy(() => import("./pages/Reporting").then((m) => ({ default: m.ReportingPage })));
const ReportingUserDetailPage = lazy(() => import("./pages/ReportingUserDetail").then((m) => ({ default: m.ReportingUserDetailPage })));
const SettingsPage = lazy(() => import("./pages/Settings").then((m) => ({ default: m.SettingsPage })));

interface Me {
  userId: string;
  email: string;
  name: string;
  roles?: string[];
  permissions: string[];
  modules?: string[] | null;
  organisation?: string;
}

/** Ticketly keeps one role per person; the suite has a list, so the one that decides what Ticketly shows is picked from it. */
const defaultRoleOf = (roles: string[] = []) => roles.find((r) => r === "CRM_CLIENT_USER") ?? roles.find((r) => r === "ADMIN") ?? roles.find((r) => r === "AUTH_MANAGER") ?? roles[0] ?? null;

const userOf = (me: Me): TicketsUser => {
  const [first, ...rest] = me.name.trim().split(/\s+/);
  return { id: me.userId, firstName: first || null, lastName: rest.join(" ") || null, email: me.email, defaultRole: defaultRoleOf(me.roles), photoUrl: null };
};

export default function TicketsApp({ suite }: RemoteProps) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } }));

  useEffect(() => {
    document.title = "Tickets · Stockly";
    setFavicon("tickets");
    fetch("/api/bff/me")
      .then((r) => (r.ok ? (r.json() as Promise<Me>) : null))
      .then(setMe)
      .catch(() => setMe(null));
    // Nobody is signed in any more: back to the suite's sign-in.
    const out = () => (queryClient.clear(), setMe(null));
    window.addEventListener(SIGNED_OUT_EVENT, out);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, out);
  }, [queryClient]);

  useEffect(() => {
    if (me) setSuiteIdentity({ user: me.userId, organisation: me.organisation, apps: appsFor(me) });
    else if (me === null) setSuiteIdentity({});
  }, [me]);

  const user = useMemo(() => (me ? userOf(me) : null), [me]);
  // The organisation they signed in to may not have Tickets: they are taken to the first app it does have.
  const apps = me ? appsFor(me) : [];
  useEffect(() => {
    if (me && !apps.includes("tickets") && apps[0]) window.location.replace("/" + landingOf(apps[0]));
  }, [me, apps]);

  if (me === undefined) return <Loader label="Loading…" />;
  // Tickets is a main app: it has its own sign-in, and its own way to ask for a new password.
  if (me === null)
    return (
      <div data-app="tickets" className="min-h-screen">
        <AppProviders queryClient={queryClient}>
          <HashRouter>
            <Routes>
              <Route path="/tickets/forgot" element={<ForgotPage />} />
              <Route path="*" element={<SignInPage onSignedIn={(who: SignedIn) => (setMe(who), (window.location.hash = "#/tickets/dashboard"))} />} />
            </Routes>
          </HashRouter>
        </AppProviders>
      </div>
    );
  if (!user) return <Loader label="Loading…" />;
  if (!apps.includes("tickets"))
    return (
      <div data-app="tickets" className="grid min-h-screen place-items-center px-6 text-center text-sm text-muted-foreground">
        <p>Your organisation doesn't have Tickets. Use the app switcher to open another app.</p>
      </div>
    );

  return (
    <div data-app="tickets" className="min-h-screen">
      <SuiteContext.Provider value={suite}>
      <AppProviders queryClient={queryClient}>
        <UserProvider value={{ user }}>
          <HashRouter>
            <Suspense fallback={<Loader label="Loading…" />}>
            <Routes>
              <Route path="/tickets/dashboard" element={<OverviewPage />} />
              <Route path="/tickets/ticket-management" element={<TicketsPage />} />
              <Route path="/tickets/ticket-management/:id" element={<TicketDetailPage />} />
              <Route path="/tickets/clients" element={<ClientsPage />} />
              <Route path="/tickets/clients/groups/:groupId" element={<ClientGroupDetailPage />} />
              <Route path="/tickets/clients/:id" element={<ClientDetailPage />} />
              <Route path="/tickets/people/:id" element={<PersonDetailPage />} />
              <Route path="/tickets/user-management" element={<PeoplePage />} />
              <Route path="/tickets/reporting" element={<ReportingPage />} />
              <Route path="/tickets/reporting/:userId" element={<ReportingUserDetailPage />} />
              <Route path="/tickets/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/tickets/dashboard" replace />} />
            </Routes>
            </Suspense>
          </HashRouter>
        </UserProvider>
      </AppProviders>
      </SuiteContext.Provider>
    </div>
  );
}
