import { BedDouble, CalendarCheck, CalendarRange, ClipboardList, KeyRound, LogOut, Menu, Users, type LucideIcon } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { AppSwitcher } from "@stockly/ui";
import { signOut, type Me } from "../auth/api";
import { clock, longDay } from "../data/domain";
import { useRecords } from "../data/store";
import { Avatar, Logo, OrgMark, cx } from "../ui";

const SessionContext = createContext<Me | null>(null);
export const SessionProvider = SessionContext.Provider;
export const useSession = () => {
  const me = useContext(SessionContext);
  if (!me) throw new Error("Frontdesk's screens are used before anyone is signed in");
  return me;
};

interface Item {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

/** The pages, in the order a day at the desk goes. */
const groups = (arrivals: number, needRoom: number): { group: string; items: Item[] }[] => [
  {
    group: "FRONT DESK",
    items: [
      { to: "/frontdesk/today", label: "Today", icon: CalendarCheck, badge: arrivals || undefined },
      { to: "/frontdesk/calendar", label: "Calendar", icon: CalendarRange },
      { to: "/frontdesk/bookings", label: "Bookings", icon: ClipboardList },
      { to: "/frontdesk/guests", label: "Guests", icon: Users },
    ],
  },
  {
    group: "ROOMS",
    items: [
      { to: "/frontdesk/rooms", label: "Room status", icon: BedDouble },
      { to: "/frontdesk/assignments", label: "Room assignments", icon: KeyRound, badge: needRoom || undefined },
    ],
  },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** What every screen sits in: the sidebar, and the header with its title. Like Stockly's own, in Frontdesk's colour. */
export function Shell({ title, eyebrow, actions, children }: { title: string; eyebrow?: string; actions?: ReactNode; children: ReactNode }) {
  const me = useSession();
  const records = useRecords();
  const [drawer, setDrawer] = useState(false);
  const today = clock.today();
  const arrivals = records.bookings.filter((b) => b.checkIn === today && (b.status === "pending" || b.status === "confirmed")).length;
  const needRoom = records.bookings.filter((b) => !b.roomId && (b.status === "pending" || b.status === "confirmed")).length;

  useEffect(() => {
    document.title = `${title} · Frontdesk`;
  }, [title]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer]);

  return (
    <div className="flex min-h-screen w-full bg-background">
      {drawer && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setDrawer(false)} aria-hidden />}
      <aside
        aria-label="Sidebar"
        className={cx(
          "fixed inset-y-0 left-0 z-50 flex h-screen w-62 shrink-0 flex-col border-r border-border bg-card",
          "lg:visible lg:sticky lg:top-0 lg:z-auto lg:translate-x-0",
          drawer ? "visible translate-x-0 transition-transform duration-200" : "invisible -translate-x-full",
        )}
      >
        <div className="flex h-14 shrink-0 items-center border-b border-border px-5">
          <Link to="/frontdesk/today" onClick={() => setDrawer(false)} aria-label="Frontdesk, today">
            <Logo wordmark />
          </Link>
        </div>
        <div className="mx-3 mt-3 flex items-center gap-2.5 rounded-lg border border-border bg-[#FCFCFD] px-2.5 py-2">
          <OrgMark short={initials(me.organisation ?? "Hotel")} size={28} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium text-foreground">{me.organisation ?? "Your hotel"}</span>
            <span className="block truncate text-[11px] text-muted-foreground">Front desk</span>
          </span>
        </div>
        <nav aria-label="Pages" className="flex-1 overflow-y-auto px-3 pb-4">
          {groups(arrivals, needRoom).map(({ group, items }) => (
            <div key={group} className="mt-5 first:mt-2">
              <div className="px-3 pb-2 text-[10px] font-medium tracking-[0.18em] text-muted-foreground">{group}</div>
              <ul className="space-y-0.5">
                {items.map(({ to, label, icon: Icon, badge }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      onClick={() => setDrawer(false)}
                      className={({ isActive }) =>
                        cx(
                          "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                          isActive ? "bg-primary text-primary-foreground" : "text-secondary-foreground hover:bg-background hover:text-foreground",
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={isActive ? 2.25 : 1.75} />
                          <span className="truncate">{label}</span>
                          {!!badge && <span className={cx("ml-auto rounded-full px-1.5 text-[11px] font-semibold", isActive ? "bg-white/20 text-white" : "bg-primary-soft text-primary-ink")}>{badge}</span>}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-2.5 border-t border-border p-3">
          <Avatar name={me.name} size={32} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium text-foreground">{me.name}</span>
            <span className="block truncate text-[11px] text-muted-foreground">{me.email}</span>
          </span>
          <button type="button" onClick={() => void signOut()} aria-label="Sign out" title="Sign out" className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setDrawer(true)} className="rounded-md p-2 hover:bg-muted lg:hidden" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-baseline gap-3">
              <h1 className="truncate font-display text-lg leading-none text-foreground">{title}</h1>
              {eyebrow && <span className="hidden truncate text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground sm:inline">{eyebrow}</span>}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground md:inline">{longDay(today)}</span>
            <AppSwitcher />
          </div>
        </header>
        <main className="flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-8">
          {actions && <div className="mb-6 flex flex-wrap items-center justify-end gap-2">{actions}</div>}
          {children}
        </main>
      </div>
    </div>
  );
}
