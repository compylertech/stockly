// @ts-nocheck
import { useIdentity } from "../../compat/identity";
import {
  LayoutDashboard,
  Users,
  Calendar,
  UserCircle,
  Award,
  DoorOpen,
  ClipboardList,
  Sparkles,
  Wrench,
  UserCog,
  Clock,
  CalendarClock,
  Radio,
  Star,
  Building,
  Menu,
  DollarSign,
  CreditCard,
  BarChart3,
  X,
  Package,
  ShoppingCart,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "./ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip";
import { Link, useLocation } from "../../compat/router";

interface MenuItem {
  icon: React.ReactNode;
  label: string;
  path: string;
  active?: boolean;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
}

interface SidebarProps {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  isCollapsed,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const who = useIdentity();
  const location = useLocation();
  
  const allSections: MenuSection[] = [
    {
      title: "MAIN",
      items: [
        {
          icon: <LayoutDashboard className="w-4 h-4" />,
          label: "Dashboard",
          path: "/",
        },
      ],
    },
    {
      title: "GUEST MANAGEMENT",
      items: [
        {
          icon: <DoorOpen className="w-4 h-4" />,
          label: "Front Desk",
          path: "/front-desk",
        },
        {
          icon: <Calendar className="w-4 h-4" />,
          label: "Bookings",
          path: "/bookings",
        },
        {
          icon: <Users className="w-4 h-4" />,
          label: "Guests",
          path: "/guests",
        },
        {
          icon: <Award className="w-4 h-4" />,
          label: "Loyalty Programs",
          path: "/loyalty-programs",
        },
      ],
    },
    {
      title: "ROOM MANAGEMENT",
      items: [
        {
          icon: <DoorOpen className="w-4 h-4" />,
          label: "Room Status and Availability",
          path: "/room-status",
        },
        {
          icon: <ClipboardList className="w-4 h-4" />,
          label: "Room Assignments",
          path: "/room-assignments",
        },
      ],
    },
    {
      title: "HOUSEKEEPING & MAINTENANCE",
      items: [
        {
          icon: <Sparkles className="w-4 h-4" />,
          label: "Housekeeping",
          path: "/housekeeping",
        },
        {
          icon: <Wrench className="w-4 h-4" />,
          label: "Tasks & Maintenance",
          path: "/tasks-maintenance",
        },
      ],
    },
    {
      title: "STAFF MANAGEMENT",
      items: [
        {
          icon: <UserCog className="w-4 h-4" />,
          label: "Staff",
          path: "/staff",
        },
        {
          icon: <Clock className="w-4 h-4" />,
          label: "Attendance",
          path: "/attendance",
        },
        {
          icon: <CalendarClock className="w-4 h-4" />,
          label: "Shift Scheduling",
          path: "/shift-scheduling",
        },
      ],
    },
    // {
    //   title: "BOOKING CHANNELS",
    //   items: [
    //     {
    //       icon: <Radio className="w-4 h-4" />,
    //       label: "Channels",
    //       path: "/channels",
    //     },
    //   ],
    // },
    // {
    //   title: "GUEST FEEDBACK & REVIEWS",
    //   items: [
    //     {
    //       icon: <Star className="w-4 h-4" />,
    //       label: "Reviews",
    //       path: "/reviews",
    //     },
    //   ],
    // },
    {
      title: "INVENTORY & POS",
      items: [
        {
          icon: <Package className="w-4 h-4" />,
          label: "Inventory Management",
          path: "/inventory-management",
        },
        {
          icon: <ShoppingCart className="w-4 h-4" />,
          label: "POS Terminal",
          path: "/pos-terminal",
        },
      ],
    },
    {
      title: "FINANCIAL MANAGEMENT",
      items: [
        {
          icon: <DollarSign className="w-4 h-4" />,
          label: "Revenue Overview",
          path: "/revenue-overview",
        },
        {
          icon: <CreditCard className="w-4 h-4" />,
          label: "Payments & Invoices",
          path: "/payments-invoices",
        },
      ],
    },
    {
      title: "REPORTS & ANALYTICS",
      items: [
        {
          icon: <BarChart3 className="w-4 h-4" />,
          label: "Reports",
          path: "/reports",
        },
      ],
    },
  ];

  const ported = new Set(["/","/front-desk","/bookings","/guests","/loyalty-programs","/room-status","/room-assignments","/revenue-overview","/payments-invoices","/reports"]);
  const menuSections = allSections.map((s) => ({ ...s, items: s.items.filter((i) => ported.has(i.path)) })).filter((s) => s.items.length);

  return (
    <TooltipProvider>
      <aside
        className={`bg-card border-r border-border h-screen flex flex-col transition-all duration-300 ${
          isCollapsed ? "w-16" : "w-64"
        } ${
          isMobileOpen
            ? "fixed left-0 top-0 z-50 md:relative"
            : "fixed left-0 top-0 -translate-x-full md:translate-x-0 md:relative z-50"
        }`}
      >
        {/* Logo Section - Same height as header */}
        <div
          className={`min-h-14 h-14 border-b border-border flex items-center shrink-0 ${
            isCollapsed
              ? "justify-center px-2 md:justify-center"
              : "justify-between gap-3 px-4"
          }`}
        >
          {isCollapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary"><span className="text-[15px] font-bold leading-none text-primary-foreground">F</span></div>
                </div>
              </TooltipTrigger>
              <TooltipContent side="right">
                <p>{who.organisation} Hotel Management</p>
              </TooltipContent>
            </Tooltip>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary"><span className="text-[15px] font-bold leading-none text-primary-foreground">F</span></div>
                <span className="font-display text-[17px] leading-none text-foreground">Frontdesk</span>
              </div>
              {/* Close button for mobile */}
              <button
                onClick={onCloseMobile}
                className="md:hidden p-2 hover:bg-muted rounded-md transition-colors cursor-pointer"
              >
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </>
          )}
        </div>

        {/* Organisation, as Stockly's workspace card */}
        {isCollapsed ? (
          <div className="flex justify-center pt-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-[12px] font-medium text-primary-ink">ES</span>
          </div>
        ) : (
          <div className="mx-3 mt-3 flex items-center gap-2.5 rounded-lg border border-border bg-[#FCFCFD] px-2.5 py-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-[11px] font-medium text-primary-ink">ES</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-foreground">
                {who.organisation}
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">Hotel Management</span>
            </span>
          </div>
        )}

        {/* Menu Sections */}
        <nav
          className={`flex-1 overflow-y-auto pb-4 ${isCollapsed ? "px-2 pt-2" : "px-3 pt-2"}`}
        >
          {menuSections.map((section, sectionIndex) => (
            <div key={sectionIndex} className="mt-5 first:mt-2">
              {!isCollapsed && (
                <div className="px-3 pb-2 text-[10px] font-medium tracking-[0.18em] text-muted-foreground">
                  {section.title}
                </div>
              )}
              <div className="space-y-0.5">
                {section.items.map((item, itemIndex) =>
                  isCollapsed ? (
                    <Tooltip key={itemIndex}>
                      <TooltipTrigger asChild>
                        <Link
                          to={item.path}
                          onClick={onCloseMobile}
                          className={`w-full flex items-center justify-center px-2 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                            location.pathname === item.path
                              ? "bg-primary text-primary-foreground"
                              : "text-secondary-foreground hover:bg-background hover:text-foreground"
                          }`}
                        >
                          {item.icon}
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent side="right">
                        <p>{item.label}</p>
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    <Link
                      key={itemIndex}
                      to={item.path}
                      onClick={onCloseMobile}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                        location.pathname === item.path
                          ? "bg-primary text-primary-foreground"
                          : "text-secondary-foreground hover:bg-background hover:text-foreground"
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  ),
                )}
              </div>
            </div>
          ))}
        </nav>
        {/* User Profile */}
        <div
          className={`mt-auto border-t border-border ${isCollapsed ? "h-[72px] flex items-center justify-center" : "px-4 py-4"}`}
        >
          {isCollapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center justify-center">
                  <Avatar className="w-8 h-8">
                    <AvatarImage src="" />
                    <AvatarFallback className="bg-primary-soft text-primary-ink">
                      {who.initials}
                    </AvatarFallback>
                  </Avatar>
                </div>
              </TooltipTrigger>
              <TooltipContent side="right">
                <div>
                  <div className="text-sm">{who.name}</div>
                  <div className="text-xs text-gray-400">
                    {who.role}
                  </div>
                </div>
              </TooltipContent>
            </Tooltip>
          ) : (
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarImage src="" />
                <AvatarFallback className="bg-primary-soft text-primary-ink">
                  {who.initials}
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="text-sm font-medium text-foreground">
                  {who.name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {who.role}
                </div>
              </div>
            </div>
          )}
        </div>

      </aside>
    </TooltipProvider>
  );
}