import { type ReactNode } from "react";
import { Loader } from "@stockly/ui";
import { Navigate, Route, Routes } from "react-router-dom";
import { pageAccess, type Page } from "./lib/domain";
import { useStore } from "./lib/store";
import { Approvals } from "./pages/Approvals";
import { Counts } from "./pages/counts/Counts";
import { Assets } from "./pages/assets/Assets";
import { Overview } from "./pages/Overview";
import { Recipes } from "./pages/recipes/Recipes";
import { Reports } from "./pages/reports/Reports";
import { Reusables } from "./pages/reusables/Reusables";
import { RoomRoute } from "./pages/rooms/Room";
import { Rooms } from "./pages/rooms/Rooms";
import { Stock } from "./pages/stock/Stock";
import { Settings } from "./pages/settings/Settings";
import { SignIn } from "./pages/SignIn";
import { SetPassword, invitationIn } from "./server/SetPassword";
import { VerifyEmail, verificationIn } from "./server/VerifyEmail";

const PAGES: [Page, ReactNode][] = [
  ["dashboard", <Overview />],
  ["stock", <Stock />],
  ["recipes", <Recipes />],
  ["reusables", <Reusables />],
  ["checklists", <Rooms />],
  ["assets", <Assets />],
  ["counts", <Counts />],
  ["approvals", <Approvals />],
  ["reports", <Reports />],
  ["settings", <Settings />],
];

/** Signed out goes to sign-in; a page the user may not see goes to Overview. */
function Guard({ page, children }: { page: Page; children: ReactNode }) {
  const { s, me, restoring } = useStore();
  if (restoring) return <Loader full label="Opening your workspace…" />;
  if (!s || !me) return <Navigate to="/" replace />;
  if (!pageAccess(s, me)[page]) return <Navigate to="/app/dashboard" replace />;
  return children;
}

export function App() {
  // The emailed link arrives on its own path, outside the hash routes.
  const link = invitationIn(window.location);
  if (link) return <SetPassword link={link} />;
  const verification = verificationIn(window.location);
  if (verification) return <VerifyEmail link={verification} />;
  return (
    <Routes>
      <Route path="/" element={<SignIn />} />
      {/* Signing in to a real account is now the first screen. */}
      <Route path="/server" element={<Navigate to="/" replace />} />
      {PAGES.map(([page, element]) => (
        <Route key={page} path={`/app/${page}`} element={<Guard page={page}>{element}</Guard>} />
      ))}
      <Route
        path="/app/checklists/:id"
        element={
          <Guard page="checklists">
            <RoomRoute />
          </Guard>
        }
      />
      <Route path="*" element={<Navigate to="/app/dashboard" replace />} />
    </Routes>
  );
}
