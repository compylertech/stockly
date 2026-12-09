import { Bell, BellOff, BellRing } from "lucide-react";
import { usePushSubscription } from "../hooks/usePushSubscription";

/** Prompt inside the notifications panel to opt into OS-level push notifications. */
export function EnablePushButton() {
  const { state, enabling, enable } = usePushSubscription();

  if (state === "unsupported" || state === "checking") {
    return null;
  }

  if (state === "subscribed") {
    return (
      <div className="flex items-center gap-2 border-b border-border bg-[#F8FAFF] px-4 py-2 text-[11px] text-muted-foreground">
        <BellRing className="h-3.5 w-3.5 shrink-0 text-primary" />
        Push notifications are on for this device.
      </div>
    );
  }

  if (state === "denied") {
    return (
      <div className="flex items-center gap-2 border-b border-border px-4 py-2 text-[11px] text-muted-foreground">
        <BellOff className="h-3.5 w-3.5 shrink-0" />
        Notifications are blocked for this site in your browser settings.
      </div>
    );
  }

  return (
    <button
      onClick={() => void enable()}
      disabled={enabling}
      className="flex w-full items-center gap-2 border-b border-border px-4 py-2.5 text-left text-[11px] font-medium text-primary transition-colors hover:bg-[#F9FAFB] disabled:opacity-60"
    >
      <Bell className="h-3.5 w-3.5 shrink-0" />
      {enabling ? "Enabling…" : "Enable push notifications on this device"}
    </button>
  );
}
