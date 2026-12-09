import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { listAlerts, acknowledgeAlert, type AlertDto } from "../../../lib/api/alerts.functions";
import { fmtRelative } from "../../../lib/format";

export type NotifKind = "assigned" | "comment" | "status" | "sla" | "resolved";
export interface Notif {
  id: string;
  ticketId: string | null;
  kind: NotifKind;
  text: string;
  when: string;
  read: boolean;
  actionUrl: string | null;
}

function kindOf(alert: AlertDto): NotifKind {
  switch (alert.ruleCode) {
    case "TICKET_ASSIGNED":
      return "assigned";
    case "TICKET_COMMENT":
      return "comment";
    default:
      return "status";
  }
}

function toNotif(alert: AlertDto): Notif {
  const ticketId = alert.primaryReferenceType === "TICKET" ? alert.primaryReferenceId : null;
  return {
    id: alert.id,
    ticketId,
    kind: kindOf(alert),
    text: [alert.title, alert.message].filter(Boolean).join(" · "),
    when: fmtRelative(alert.alertAt),
    read: alert.status !== "ACTIVE",
    actionUrl: alert.actionUrl,
  };
}

export function useNotifications() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["notifications", "feed"],
    queryFn: () => listAlerts({ data: { assignedToMe: true, excludeResolved: true, size: 30 } }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const acknowledge = useMutation({
    mutationFn: (id: string) => acknowledgeAlert({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications", "feed"] }),
  });

  const feed = useMemo(() => data ?? [], [data]);
  const items = useMemo(() => feed.map(toNotif), [feed]);
  const unread = items.filter((i) => !i.read).length;

  // Tickets with at least one unread alert — used to flag "updated, not yet seen"
  // rows on the dashboard and ticket table.
  const unseenTicketIds = useMemo(
    () => new Set(items.filter((i) => !i.read && i.ticketId).map((i) => i.ticketId!)),
    [items],
  );

  const markRead = useCallback(
    (id: string) => {
      acknowledge.mutate(id);
    },
    [acknowledge],
  );

  const markAllRead = useCallback(() => {
    feed.filter((a) => a.status === "ACTIVE").forEach((a) => acknowledge.mutate(a.id));
  }, [feed, acknowledge]);

  // Mark every alert for one ticket as seen (called when the user opens it).
  const markTicketRead = useCallback(
    (ticketId: string) => {
      feed
        .filter(
          (a) =>
            a.status === "ACTIVE" &&
            a.primaryReferenceType === "TICKET" &&
            a.primaryReferenceId === ticketId,
        )
        .forEach((a) => acknowledge.mutate(a.id));
    },
    [feed, acknowledge],
  );

  return { items, unread, unseenTicketIds, markRead, markAllRead, markTicketRead };
}
