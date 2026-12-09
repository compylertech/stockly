import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useRouterState, getRouteApi, useNavigate } from "../compat/router";
import { Ticket, Users, Settings, ChevronsLeft, ChevronsRight, Home, LogOut, Building2, BarChart3 } from "lucide-react";
import { cn } from "../lib/utils";
import { roleLabel } from "../lib/format";
import { isClientUser } from "../lib/roles";
import { Logo } from "../components/shared/Logo";
import { Avatar } from "../components/shared/Avatar";
import { logout } from "../lib/api/auth.functions";

const appRoute = getRouteApi("/app");

const nav = [
  { to: "/app/dashboard", label: "Overview", icon: Home, section: "WORKSPACE" },
  { to: "/app/ticket-management", label: "Tickets", icon: Ticket, section: "WORKSPACE" },
  { to: "/app/clients", label: "Clients", icon: Building2, section: "WORKSPACE" },
  { to: "/app/user-management", label: "People", icon: Users, section: "WORKSPACE" },
  { to: "/app/reporting", label: "Reporting", icon: BarChart3, section: "WORKSPACE" },
  { to: "/app/settings", label: "Settings", icon: Settings, section: "ACCOUNT" },
] as const;

const groups = ["WORKSPACE", "ACCOUNT"] as const;

export function Sidebar({
  collapsed, onToggle, mobileOpen = false, onMobileClose,
}: {
  collapsed: boolean;
  onToggle: (c: boolean) => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { user } = appRoute.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [loggingOut, setLoggingOut] = useState(false);

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "User";
  const role = user.defaultRole ?? "Member";

  // CRM client users don't manage Clients/People or see internal reporting.
  const isClient = isClientUser(user.defaultRole);
  const CLIENT_HIDDEN = new Set(["/app/clients", "/app/user-management", "/app/reporting"]);
  const visibleNav = nav.filter((n) => !(isClient && CLIENT_HIDDEN.has(n.to)));

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      // Drop every cached query so the next user never sees the previous
      // user's data (people/clients/tickets, etc.) before a refetch.
      queryClient.clear();
      // Session cookie is cleared server-side; go back to login (guards re-run).
      navigate({ to: "/" });
    }
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-screen w-62 shrink-0 flex-col border-r border-border bg-sidebar shadow-xl transition-transform duration-200",
          "md:sticky md:top-0 md:z-auto md:translate-x-0 md:shadow-none md:transition-[width]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "md:w-18" : "md:w-62",
        )}
      >
      <div className={cn("flex h-14 shrink-0 items-center px-5 border-b border-border", collapsed ? "justify-center" : "justify-between")}>
        {collapsed ? <Logo /> : <Logo withWordmark />}
        {!collapsed && (
          <button
            onClick={() => onToggle(true)}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Collapse sidebar"
          >
            <ChevronsLeft className="h-4 w-4" />
          </button>
        )}
      </div>
      {collapsed && (
        <div className="flex justify-center pt-4 pb-2">
          <button
            onClick={() => onToggle(false)}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Expand sidebar"
          >
            <ChevronsRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((g) => (
          <div key={g} className="mt-5 first:mt-2">
            {!collapsed && (
              <div className="px-3 pb-2 text-[10px] font-medium tracking-[0.18em] text-muted-foreground/70">
                {g}
              </div>
            )}
            <ul className="space-y-0.5">
              {visibleNav.filter((n) => n.section === g).map((item) => {
                const Icon = item.icon;
                const active = path.startsWith(item.to);
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={onMobileClose}
                      className={cn(
                        "group relative flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground",
                        collapsed && "justify-center px-0",
                      )}
                    >
                      <Icon className="h-[16px] w-[16px] shrink-0" strokeWidth={active ? 2.25 : 1.75} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {collapsed ? (
        <div className="mt-auto flex flex-col items-center gap-3 border-t border-border px-2 py-4">
          <Avatar name={fullName} size={36} className="text-xs" />
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="mt-auto flex items-center gap-3 border-t border-border px-4 py-4">
          <Avatar name={fullName} size={36} className="text-xs" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-foreground">{fullName}</div>
            <div className="truncate text-xs text-muted-foreground">{roleLabel(role)}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="shrink-0 rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      )}
      </aside>
    </>
  );
}
