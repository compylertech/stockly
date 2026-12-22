// global imports
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

// local imports
import { fetchStockAlerts } from "./api";
import { useAdminData } from "./data";
import { storefrontUrl, useBrand } from "./brand";
import { stageOf } from "./model";
import { ADMIN } from "./model";
import { NAV_GROUPS } from "./nav";
import type { BadgeKey, NavGroup, NavItem } from "./nav";
import { useAdminLayout } from "./theme";
import { confirmLeave } from "./unsavedChanges";

type Counts = Partial<Record<BadgeKey, number>>;

/**
 * The live numbers beside Orders and Inventory. Orders are the paid ones still to be fulfilled, counted from the orders
 * the portal has already loaded; Inventory is the variants running low, one small request (the same one Overview makes)
 * that is repeated as you move between pages so it stays current. A failed read just shows no badge.
 */
function useNavCounts(token: string): Counts {
    const { orders } = useAdminData();
    const { pathname } = useLocation();
    const [low, setLow] = useState(0);
    useEffect(() => {
        let live = true;
        fetchStockAlerts(token).then((a) => live && setLow(a.low)).catch(() => undefined);
        return () => { live = false; };
    }, [token, pathname]);
    return { orders: orders.filter((o) => stageOf(o) === "AWAITING_FULFILMENT").length, inventory: low };
}

const badgeText = (n: number) => (n > 99 ? "99+" : String(n));

/** A label beside the icon rail, drawn fixed so the sidebar's own scrolling can't clip it. */
function Tip({ label, at }: { label: string; at: DOMRect | null }) {
    if (!at) return null;
    return <span role="tooltip" className="pointer-events-none fixed z-50 hidden bg-[var(--a-side)] px-2.5 py-1.5 text-[12px] text-white shadow-lg ring-1 ring-white/15 md:block" style={{ left: at.right + 8, top: at.top + at.height / 2, transform: "translateY(-50%)" }}>{label}</span>;
}

function NavEntry({ item, count, collapsed }: { item: NavItem; count: number; collapsed: boolean }) {
    const ref = useRef<HTMLAnchorElement>(null);
    const [tip, setTip] = useState<DOMRect | null>(null);
    const show = () => collapsed && setTip(ref.current?.getBoundingClientRect() ?? null);
    const hide = () => setTip(null);
    useEffect(() => { if (!collapsed) setTip(null); }, [collapsed]);
    const label = count > 0 ? `${item.label}, ${badgeText(count)}` : item.label;
    return (
        <li className="contents md:block">
            <NavLink ref={ref} to={item.to} end={item.end} aria-label={label}
                onClick={(e) => { if (!confirmLeave()) e.preventDefault(); }}
                onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}
                className={({ isActive }) => `a-nav ${isActive ? "is-active" : ""} ${collapsed ? "md:justify-center md:px-0!" : ""}`}>
                <span className="a-nav-icon relative">
                    {item.icon}
                    {count > 0 && <span aria-hidden="true" className={`a-badge-dot ${collapsed ? "is-on" : ""}`} />}
                </span>
                <span className={collapsed ? "md:hidden" : ""}>{item.label}</span>
                {count > 0 && <span aria-hidden="true" className={`a-badge ${collapsed ? "md:hidden" : ""}`}>{badgeText(count)}</span>}
            </NavLink>
            <Tip label={label} at={tip} />
        </li>
    );
}

function Group({ group, index, counts, collapsed }: { group: NavGroup; index: number; counts: Counts; collapsed: boolean }) {
    const id = `admin-nav-${index}`;
    return (
        <div className="contents md:block">
            {group.label && (
                <>
                    {/* Expanded: a small heading. Collapsed: a thin rule instead. Neither shows in the phone's top bar. */}
                    <p id={id} className={`a-nav-group hidden ${collapsed ? "md:hidden" : "md:block"}`}>{group.label}</p>
                    {collapsed && <hr aria-hidden="true" className="a-nav-rule hidden md:block" />}
                </>
            )}
            <ul aria-labelledby={group.label ? id : undefined} className="contents md:m-0 md:block md:list-none md:p-0">
                {group.items.map((item) => <NavEntry key={item.to} item={item} count={(item.badge && counts[item.badge]) || 0} collapsed={collapsed} />)}
            </ul>
        </div>
    );
}

const SignOutIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4M16 8l4 4-4 4M20 12H9" /></svg>;

/** The admin's side navigation: grouped links with live counts, an icon-only rail when collapsed, the account footer. */
export function Sidebar({ email, token, onSignOut }: { email: string; token: string; onSignOut: () => void }) {
    const { collapsed, toggle } = useAdminLayout();
    const counts = useNavCounts(token);
    const name = useBrand((b) => b.name);
    const logo = useBrand((b) => b.logoUrl);
    const shop = useBrand((b) => b.website) ? storefrontUrl() : null;
    const [signOutTip, setSignOutTip] = useState<DOMRect | null>(null);
    // Labels hide only on desktop: the mobile top bar always shows them.
    const hide = collapsed ? "md:hidden" : "";
    const main = NAV_GROUPS.filter((g) => !g.pinned);
    const pinned = NAV_GROUPS.filter((g) => g.pinned);

    return (
        <aside className="bg-[var(--a-side)] text-white md:sticky md:top-[var(--a-banner-h,0px)] md:flex md:h-[calc(100vh-var(--a-banner-h,0px))] md:flex-col md:overflow-hidden">
            <div className={`flex items-center justify-between pl-5 pr-16 pt-5 md:block md:pr-5 md:shrink-0 md:pt-7 ${collapsed ? "md:flex md:justify-center md:px-0" : ""}`}>
                <Link to={ADMIN} aria-label={`${name} admin`} className="a-focus flex items-center gap-3">
                    {logo && <img src={logo} alt="" className="h-9 w-9 shrink-0 bg-white object-contain" />}
                    <span className={`block max-w-[190px] truncate text-[18px] font-semibold uppercase tracking-[0.14em] ${hide}`}>{name}</span>
                    {collapsed && <span aria-hidden="true" className="hidden h-9 w-9 items-center justify-center bg-white text-[16px] font-semibold text-[var(--a-side)] md:flex">{name.trim().charAt(0).toUpperCase()}</span>}
                </Link>
                <p className={`m-0 text-[11px] uppercase tracking-[0.2em] text-white/40 md:mt-1 ${hide}`}>Admin</p>
            </div>
            {/* Only this middle part scrolls when the window is short; the logo and the footer stay put. */}
            <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 py-4 md:mt-2 md:min-h-0 md:flex-1 md:flex-col md:gap-0 md:overflow-y-auto md:overflow-x-hidden">
                {main.map((g, i) => <Group key={g.label ?? "top"} group={g} index={i} counts={counts} collapsed={collapsed} />)}
                <div aria-hidden="true" className="hidden md:block md:min-h-4 md:flex-1" />
                {pinned.map((g, i) => <Group key={`pinned-${i}`} group={g} index={100 + i} counts={counts} collapsed={collapsed} />)}
            </nav>
            <div className="hidden border-t border-white/10 md:block md:shrink-0">
                <div className={`p-5 ${collapsed ? "md:hidden" : ""}`}>
                    <p className="m-0 truncate text-[11.5px] leading-4 text-white/45" title={email}>Signed in as {email}</p>
                    <div className="mt-3 flex items-center gap-4 text-[12px]">
                        <button onClick={onSignOut} className="a-focus text-white/70 hover:text-white">Sign out</button>
                        {shop && <a href={shop} target="_blank" rel="noreferrer" className="a-focus text-white/70 hover:text-white">View storefront</a>}
                    </div>
                </div>
                {collapsed && (
                    <div className="relative">
                        <button onClick={onSignOut} aria-label="Sign out" className="a-side-btn justify-center px-0!" style={{ borderTop: 0 }}
                            onMouseEnter={(e) => setSignOutTip(e.currentTarget.getBoundingClientRect())} onMouseLeave={() => setSignOutTip(null)}
                            onFocus={(e) => setSignOutTip(e.currentTarget.getBoundingClientRect())} onBlur={() => setSignOutTip(null)}>
                            {SignOutIcon}
                        </button>
                        <Tip label="Sign out" at={signOutTip} />
                    </div>
                )}
                <button onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : undefined}
                    className={`a-side-btn ${collapsed ? "justify-center px-0!" : ""}`}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={collapsed ? "rotate-180" : ""}><path d="M11 17l-5-5 5-5M18 17l-5-5 5-5" /></svg>
                    {!collapsed && "Collapse"}
                </button>
            </div>
        </aside>
    );
}
