import {
  ArrowLeftRight,
  Bell,
  ChartColumn,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  ClipboardList,
  House,
  Layers,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Repeat,
  Settings,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AppSwitcher, appsFor, setFavicon, setSuiteIdentity } from "@stockly/ui";
import { ReportIssueDialog } from "../components/ReportIssueDialog";
import { Avatar, Logo, OrgMark, Pill, cx } from "../components/ui";
import { alerts, fBusinessDate, fRel, pageAccess, pageOfPath, pendingCount, type Labels, type Page } from "../lib/domain";
import { useStore, useWs } from "../lib/store";

export interface NavItem {
  page: Page;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

/** Sidebar contents before access filtering. Page names come from the workspace's labels. */
export const navGroups = (labels: Labels, pending: number): { group: string; items: NavItem[] }[] => [
  {
    group: "WORKSPACE",
    items: [
      { page: "dashboard", label: "Overview", icon: House },
      { page: "stock", label: labels.consumables, icon: Package },
      { page: "recipes", label: labels.recipesNav, icon: Layers },
      { page: "reusables", label: labels.reusableNav, icon: Repeat },
      { page: "checklists", label: labels.checklistsNav, icon: ClipboardList },
      { page: "assets", label: labels.assetsNav, icon: Wrench },
    ],
  },
  {
    group: "CONTROLS",
    items: [
      { page: "counts", label: "Stock counts", icon: ClipboardCheck },
      { page: "approvals", label: "Approvals", icon: ShieldCheck, badge: pending },
      { page: "reports", label: "Reports & audit", icon: ChartColumn },
    ],
  },
  { group: "ACCOUNT", items: [{ page: "settings", label: "Workspace settings", icon: Settings }] },
];

export function AppLayout({ title, eyebrow, children }: { title: string; eyebrow?: string; children: ReactNode }) {
  const { s } = useWs();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    document.title = `${title} · ${s.cfg.name} · Stockly`;
    setFavicon("stockly");
  }, [title, s.cfg.name]);

  return (
    <div className="flex min-h-screen w-full bg-background">
      <Sidebar drawerOpen={drawerOpen} onCloseDrawer={() => setDrawerOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar title={title} eyebrow={eyebrow} onMenu={() => setDrawerOpen(true)} />
        <main className="flex-1 px-4 pb-16 pt-8 sm:px-6 lg:px-10">{children}</main>
      </div>
    </div>
  );
}

// Each page renders its own layout, so remember the collapsed rail outside it.
let railCollapsed = false;

function Sidebar({ drawerOpen, onCloseDrawer }: { drawerOpen: boolean; onCloseDrawer: () => void }) {
  const { s, me, a, L, role } = useWs();
  const { leaveWorkspace, onServer, serverWorkspaces } = useStore();
  const navigate = useNavigate();
  // A signed-in person with more than one workspace can move between them without signing out.
  const mayMove = onServer && serverWorkspaces.length > 1;
  const [collapsed, setCollapsed] = useState(railCollapsed);
  const collapse = (next: boolean) => {
    railCollapsed = next;
    setCollapsed(next);
  };
  const access = pageAccess(s, me);
  const groups = navGroups(L, pendingCount(s))
    // On the server the only setting so far is who works here.
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => access[item.page]),
    }))
    .filter((g) => g.items.length);
  // Collapsing only applies to the desktop rail, never the drawer.
  const hideWhenCollapsed = collapsed && "lg:hidden";

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseDrawer();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen, onCloseDrawer]);

  return (
    <>
      {drawerOpen && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onCloseDrawer} aria-hidden />}
      <aside
        aria-label="Sidebar"
        className={cx(
          "fixed inset-y-0 left-0 z-50 flex h-screen w-62 shrink-0 flex-col border-r border-border bg-card",
          "lg:visible lg:sticky lg:top-0 lg:z-auto lg:translate-x-0",
          drawerOpen ? "visible translate-x-0 transition-transform duration-200" : "invisible -translate-x-full",
          collapsed ? "lg:w-18" : "lg:w-62",
        )}
      >
        <div className={cx("flex h-14 shrink-0 items-center border-b border-border px-5", collapsed ? "lg:justify-center" : "justify-between")}>
          <Link to="/app/dashboard" onClick={onCloseDrawer} aria-label="Stockly overview">
            <span className={cx(collapsed && "lg:hidden")}>
              <Logo wordmark />
            </span>
            {collapsed && (
              <span className="hidden lg:block">
                <Logo />
              </span>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => collapse(true)}
              className="hidden rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground lg:block"
              aria-label="Collapse sidebar"
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <div className="hidden justify-center pb-2 pt-4 lg:flex">
            <button
              type="button"
              onClick={() => collapse(false)}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Expand sidebar"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            if (onServer) return mayMove ? navigate("/?switch=1") : undefined;
            leaveWorkspace();
            navigate("/");
          }}
          title={onServer && !mayMove ? s.cfg.name : "Switch workspace"}
          aria-label={onServer && !mayMove ? s.cfg.name : `Switch workspace (${s.cfg.name})`}
          className={cx(
            "mx-3 mt-3 flex items-center gap-2.5 rounded-lg border border-border bg-[#FCFCFD] px-2.5 py-2 text-left hover:border-[#CBD5E1]",
            collapsed && "lg:mx-2 lg:justify-center lg:px-0",
          )}
        >
          <OrgMark short={s.cfg.short} size={28} />
          <span className={cx("min-w-0 flex-1", hideWhenCollapsed)}>
            <span className="block truncate text-[13px] font-medium text-foreground">{s.cfg.name}</span>
            <span className="block truncate text-[11px] text-muted-foreground">{s.cfg.industry}</span>
          </span>
          {(!onServer || mayMove) && <ArrowLeftRight className={cx("h-3.5 w-3.5 shrink-0 text-muted-foreground", hideWhenCollapsed)} />}
        </button>

        <nav aria-label="Pages" className="flex-1 overflow-y-auto px-3 pb-4">
          {groups.map(({ group, items }) => (
            <div key={group} className="mt-5 first:mt-2">
              <div className={cx("px-3 pb-2 text-[10px] font-medium tracking-[0.18em] text-muted-foreground", hideWhenCollapsed)}>{group}</div>
              <ul className="space-y-0.5">
                {items.map(({ page, label, icon: Icon, badge }) => (
                  <li key={page}>
                    <NavLink
                      to={`/app/${page}`}
                      onClick={onCloseDrawer}
                      title={collapsed ? label : undefined}
                      className={({ isActive }) =>
                        cx(
                          "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                          isActive ? "bg-primary text-primary-foreground" : "text-secondary-foreground hover:bg-background hover:text-foreground",
                          collapsed && "lg:justify-center lg:px-0",
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={isActive ? 2.25 : 1.75} />
                          <span className={cx("truncate", collapsed && "lg:sr-only")}>{label}</span>
                          {!!badge && (
                            <span
                              className={cx(
                                "ml-auto rounded-full px-1.5 text-[11px] font-semibold",
                                isActive ? "bg-white/20 text-white" : "bg-[#FEF3F2] text-[#B42318]",
                                collapsed && "lg:absolute lg:right-1 lg:top-0.5",
                              )}
                            >
                              {badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className={cx("mt-auto flex items-center gap-3 border-t border-border px-4 py-4", collapsed && "lg:flex-col lg:px-2")}>
          <Avatar name={me.name} size={36} />
          <div className={cx("min-w-0 flex-1", hideWhenCollapsed)}>
            <div className="truncate text-sm font-medium text-foreground">{me.name}</div>
            <div className="truncate text-xs text-muted-foreground">{role.label}</div>
          </div>
          {mayMove && (
            <button
              type="button"
              onClick={() => navigate("/?switch=1")}
              className="shrink-0 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Switch workspace"
              title="Switch workspace"
            >
              <Repeat className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              a.signOut();
              navigate("/");
            }}
            className="shrink-0 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>
    </>
  );
}

function TopBar({ title, eyebrow, onMenu }: { title: string; eyebrow?: string; onMenu: () => void }) {
  const { s, me, can } = useWs();
  const { onServer, account } = useStore();
  const [alertsOpen, setAlertsOpen] = useState(false);
  // The suite's switcher needs to know whose routes to remember and which apps this person may open. A demo may open both.
  useEffect(() => {
    setSuiteIdentity({ user: account?.id ?? me.id, organisation: s.cfg.name, apps: account ? appsFor(account) : undefined });
  }, [account, me.id, s.cfg.name]);
  const [reporting, setReporting] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const access = pageAccess(s, me);
  const mine = alerts(s).filter((alert) => access[pageOfPath(alert.to)]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node)) setAlertsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAlertsOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6 lg:px-10">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" onClick={onMenu} className="rounded-md p-2 hover:bg-muted lg:hidden" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex min-w-0 items-baseline gap-3">
          <h1 className="font-display truncate text-lg leading-tight text-foreground">{title}</h1>
          {eyebrow && <div className="eyebrow hidden truncate sm:block">{eyebrow}</div>}
        </div>
        {/* A demo session is not a real account, and the header says so. */}
        {!onServer && <Pill tone="warning">Demo</Pill>}
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        <span className="hidden text-xs text-muted-foreground xl:inline">
          Business date · {fBusinessDate(Date.now())} · {s.cfg.currency}
        </span>
        {can("issue.report") && (
          <button
            type="button"
            onClick={() => setReporting(true)}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Report issue"
            title="Report an issue"
          >
            <Megaphone className="h-4 w-4" />
            <span className="hidden sm:inline">Report issue</span>
          </button>
        )}
        <ReportIssueDialog open={reporting} onClose={() => setReporting(false)} />
        <AppSwitcher />
        <div ref={menu} className="relative">
          <button
            type="button"
            onClick={() => setAlertsOpen((v) => !v)}
            className="relative rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={`${mine.length} alerts`}
            aria-expanded={alertsOpen}
          >
            <Bell className="h-4 w-4" />
            {mine.length > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-danger" />}
          </button>
          {alertsOpen && (
            <div className="absolute right-0 top-11 w-[min(360px,calc(100vw-2rem))] rounded-xl border border-border bg-white">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <span className="font-display text-sm">Needs attention</span>
                <span className="text-xs text-muted-foreground">{mine.length}</span>
              </div>
              <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                {mine.map((alert, i) => (
                  <li key={i}>
                    <Link to={alert.to} onClick={() => setAlertsOpen(false)} className="block px-4 py-3 hover:bg-[#FCFCFD]">
                      <div className="flex items-center justify-between gap-2">
                        <Pill tone={alert.tone}>{alert.kind}</Pill>
                        {alert.when && <span className="text-[11px] text-muted-foreground">{fRel(alert.when)}</span>}
                      </div>
                      <p className="mt-1.5 text-sm text-foreground">{alert.text}</p>
                    </Link>
                  </li>
                ))}
                {!mine.length && <li className="px-4 py-6 text-center text-sm text-muted-foreground">All clear.</li>}
              </ul>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
