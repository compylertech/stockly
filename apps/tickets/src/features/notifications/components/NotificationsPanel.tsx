import { useState } from "react";
import { useNavigate } from "../../../compat/router";
import {
  Bell,
  Ticket,
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  MessageSquare,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../../../components/ui/popover";
import { cn } from "../../../lib/utils";
import { useNotifications, type NotifKind } from "../hooks/useNotifications";

const ICON: Record<NotifKind, { Icon: typeof Bell; color: string; bg: string }> = {
  assigned: { Icon: Ticket, color: "#175CD3", bg: "#EFF4FF" },
  comment: { Icon: MessageSquare, color: "#5925DC", bg: "#F4F3FF" },
  status: { Icon: ArrowRightLeft, color: "#B54708", bg: "#FFFAEB" },
  sla: { Icon: AlertTriangle, color: "#D92D20", bg: "#FEF3F2" },
  resolved: { Icon: CheckCircle2, color: "#067647", bg: "#ECFDF3" },
};

export function NotificationsPanel() {
  const [open, setOpen] = useState(false);
  const { items, unread, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();

  function openNotification(id: string, ticketId: string | null) {
    markRead(id);
    if (ticketId) {
      setOpen(false);
      navigate({ to: "/app/ticket-management/$id", params: { id: ticketId } });
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label={`Notifications${unread ? ` — ${unread} unread` : ""}`}
        >
          <Bell className="h-[18px] w-[18px]" />
          {unread > 0 && (
            <span
              className="absolute right-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white tabular-nums"
              style={{ backgroundColor: "#D92D20" }}
            >
              {unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[360px] rounded-xl border border-[#E4E7EC] bg-white p-0"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-semibold text-foreground">Notifications</h3>
            {unread > 0 && (
              <span className="text-[11px] font-medium text-muted-foreground">{unread} new</span>
            )}
          </div>
          <button
            onClick={markAllRead}
            disabled={unread === 0}
            className="text-[11px] font-medium text-primary hover:underline disabled:text-muted-foreground disabled:no-underline disabled:cursor-default"
          >
            Mark all read
          </button>
        </div>
        {/* Push notifications are not in the suite yet: they need their own service worker, and the suite's is the offline till's. */}
        <ul className="max-h-[420px] divide-y divide-border overflow-y-auto">
          {items.map((n) => {
            const { Icon, color, bg } = ICON[n.kind];
            return (
              <li key={n.id}>
                <button
                  onClick={() => openNotification(n.id, n.ticketId)}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F9FAFB]",
                    !n.read && "bg-[#F8FAFF]",
                  )}
                >
                  <span
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: bg, color }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs leading-snug text-foreground">{n.text}</div>
                    <div className="mt-1 text-[11px] text-muted-foreground">{n.when}</div>
                  </div>
                  {!n.read && (
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: "#175CD3" }}
                    />
                  )}
                </button>
              </li>
            );
          })}
          {items.length === 0 && (
            <li className="px-4 py-10 text-center text-xs text-muted-foreground">
              You're all caught up.
            </li>
          )}
        </ul>
        <div className="border-t border-border px-4 py-2.5 text-center">
          <button className="text-[11px] font-medium text-muted-foreground hover:text-foreground">
            View all activity
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
