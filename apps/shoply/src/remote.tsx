// Shoply, inside the suite: the online-store admin (orders, products, inventory, customers, emails, discounts, gift cards, shipping,
// pop-ups, campaigns and pages) for whichever shop the person signed in to. Ported from the Ometsey admin portal and made
// tenant-neutral: the suite signs people in, and the server (BFF) speaks to the core API as them, for their organisation.
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import type { RemoteProps } from "@stockly/contracts";
import { AppSwitcher, Loader, SuiteContext, appsFor, landingOf, setFavicon, setSuiteIdentity } from "@stockly/ui";
import AdminApp from "./admin/AdminApp";
import { UnauthorizedError, setCurrentSession, shoply } from "./admin/api";
import { useBrand } from "./admin/brand";
import { setCardShopName } from "./lib/giftcard";
import { SignIn } from "./SignIn";
import { suiteAuth, type Me } from "./lib/bff";
import type { AdminSession } from "./admin/types";
import "./styles.css";

interface Shop {
  name: string | null;
  logoUrl?: string | null;
  website: string | null;
}

export default function ShoplyApp({ suite }: RemoteProps) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  useEffect(() => {
    document.title = "Shoply";
    setFavicon("shoply");
    suiteAuth.me().then(setMe);
  }, []);

  useEffect(() => {
    if (me) setSuiteIdentity({ user: me.userId, organisation: me.organisation, apps: appsFor(me) });
    else if (me === null) setSuiteIdentity({});
  }, [me]);

  // The shop's own name and website, from its public settings, so the admin is the shop's and not a generic one.
  useEffect(() => {
    if (!me) return;
    let live = true;
    useBrand.getState().set({ name: me.organisation });
    shoply<Shop>("/api/v1/storefront/shop")
      .then((shop) => {
        if (!live) return;
        useBrand.getState().set({ name: shop.name ?? me.organisation, website: shop.website, logoUrl: shop.logoUrl ?? null });
        setCardShopName(shop.name ?? me.organisation);
      })
      .catch((err) => {
        if (err instanceof UnauthorizedError && live) setMe(null);
      });
    return () => {
      live = false;
    };
  }, [me]);

  const apps = me ? appsFor(me) : [];
  // The organisation they signed in to may not have Shoply: they are taken to the first app it does have.
  useEffect(() => {
    if (me && !apps.includes("shoply") && apps[0]) window.location.replace("/" + landingOf(apps[0]));
  }, [me, apps]);

  const session = useMemo<AdminSession | null>(() => (me ? { token: "suite", email: me.email, name: me.name } : null), [me]);
  useEffect(() => setCurrentSession(session), [session]);

  // Signing out ends the suite's session; a call the server refused as signed-out lands here too, so the sign-in shows instead of
  // a screen of errors. Telling the server is best effort: the cookie is gone either way.
  const expired = useCallback(() => {
    void suiteAuth.signOut().then(() => {
      setCurrentSession(null);
      setMe(null);
    });
  }, []);

  if (me === undefined) return <Loader label="Loading…" />;
  if (me === null)
    return (
      <div data-app="shoply">
        <div className="admin" data-admin-theme="mono">
          <SignIn onSignedIn={(who) => (setMe(who), (window.location.hash = "#/shoply"))} />
        </div>
      </div>
    );
  if (!apps.includes("shoply"))
    return (
      <div data-app="shoply" className="grid min-h-screen place-items-center px-6 text-center text-sm text-muted-foreground">
        <p>Your organisation doesn't have Shoply. Use the app switcher to open another app.</p>
      </div>
    );

  return (
    <div data-app="shoply">
      <SuiteContext.Provider value={suite}>
        <HashRouter>
          <Routes>
            <Route path="/shoply/*" element={<AdminApp session={session!} onSignOut={expired} />} />
            <Route path="*" element={<Navigate to="/shoply" replace />} />
          </Routes>
        </HashRouter>
        {/* Outside the admin's own root, whose resets would flatten the switcher's round button and tiles. */}
        {createPortal(
          <div data-app="shoply">
            <div className="fixed right-3 top-3 z-[70]">
              <AppSwitcher suite={suite} />
            </div>
          </div>,
          document.body,
        )}
      </SuiteContext.Provider>
    </div>
  );
}
