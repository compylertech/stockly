// global imports
import { useEffect, useRef } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";

// local imports
import "./admin.css";
import { AdminDataProvider } from "./data";
import { useBrand } from "./brand";
import { ADMIN } from "./model";
import { useAdminLayout, useAdminTheme } from "./theme";
import { fetchPaystackSettings } from "./api";
import { usePaymentMode } from "./paymentMode";
import { Sidebar } from "./Sidebar";
import { Customers } from "./pages/Customers";
import { Discounts } from "./pages/Discounts";
import { Emails } from "./pages/emails/Emails";
import { GiftCards } from "./pages/GiftCards";
import { Inventory } from "./pages/Inventory";
import { Orders } from "./pages/Orders";
import { Overview } from "./pages/Overview";
import { Products } from "./pages/Products";
import { Settings } from "./pages/Settings";
import { Pages } from "./pages/Pages";
import { Popups } from "./pages/Popups";
import { Campaigns } from "./pages/Campaigns";
import { Shipping } from "./pages/Shipping";
import type { AdminSession } from "./types";

/**
 * Reads which Paystack keys are in use and, while the TEST keys are, says so across the top of every page.
 * A failed read just means no banner: the Settings card shows the real state and any error.
 */
function TestModeBanner({ token }: { token: string }) {
    const { testMode, update } = usePaymentMode();
    useEffect(() => {
        let live = true;
        fetchPaystackSettings(token).then((s) => live && update(s)).catch(() => undefined);
        return () => { live = false; };
    }, [token, update]);
    // The banner stays pinned to the top of the window. The sidebar is pinned too, so it is told how tall the
    // banner is and sits just below it instead of sliding underneath.
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const root = box.current?.closest(".admin") as HTMLElement | null;
        const el = box.current;
        if (!root) return;
        if (!testMode || !el) {
            root.style.removeProperty("--a-banner-h");
            return;
        }
        const apply = () => root.style.setProperty("--a-banner-h", `${el.offsetHeight}px`);
        apply();
        const watcher = new ResizeObserver(apply);
        watcher.observe(el);
        return () => { watcher.disconnect(); root.style.removeProperty("--a-banner-h"); };
    }, [testMode]);
    if (!testMode) return <div ref={box} hidden />;
    return (
        <div ref={box} role="alert" className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-[#b91c1c] px-4 py-2.5 text-center text-[13px] text-white">
            <strong className="tracking-wide">TEST MODE</strong>
            <span>Payments are not real: customers cannot actually pay.</span>
            <Link to={`${ADMIN}/settings`} className="font-medium text-white underline">Payment settings</Link>
        </div>
    );
}

/**
 * The shop's admin, inside the suite: the same screens the shop's own admin portal has, for whichever shop the person signed in to.
 * The suite signs people in and out; this only draws what they can run.
 */
export default function AdminApp({ session, onSignOut }: { session: AdminSession; onSignOut: () => void }) {
    const theme = useAdminTheme((t) => t.theme);
    const { collapsed } = useAdminLayout();
    const name = useBrand((b) => b.name);

    return (
        <div className="admin" data-admin-theme={theme}>
            <AdminDataProvider token={session.token} onUnauthorized={onSignOut}>
                <TestModeBanner token={session.token} />
                <div className={`min-h-screen bg-[var(--a-bg)] md:grid md:transition-[grid-template-columns] md:duration-200 ${collapsed ? "md:grid-cols-[72px_1fr]" : "md:grid-cols-[236px_1fr]"}`}>
                    <Sidebar email={session.email} token={session.token} onSignOut={onSignOut} />
                    <main className="min-w-0 px-5 pb-8 pt-16 md:px-10 md:pb-10" aria-label={`${name} admin`}>
                        <div className="mx-auto max-w-[1180px]">
                            <Routes>
                                <Route index element={<Overview />} />
                                <Route path="orders" element={<Orders />} />
                                <Route path="products" element={<Products />} />
                                <Route path="inventory/*" element={<Inventory />} />
                                <Route path="customers" element={<Customers />} />
                                <Route path="emails/*" element={<Emails />} />
                                <Route path="discounts" element={<Discounts />} />
                                <Route path="gift-cards" element={<GiftCards />} />
                                <Route path="shipping" element={<Shipping />} />
                                <Route path="popups" element={<Popups />} />
                                <Route path="campaigns" element={<Campaigns />} />
                                <Route path="pages" element={<Pages />} />
                                <Route path="settings" element={<Settings onSignOut={onSignOut} session={session} />} />
                                <Route path="*" element={<Navigate to={ADMIN} replace />} />
                            </Routes>
                        </div>
                    </main>
                </div>
            </AdminDataProvider>
        </div>
    );
}
