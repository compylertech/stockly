import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getVapidPublicKey, subscribeToPush } from "../../../lib/api/push.functions";

function errMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : String(err);
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const base64Safe = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64Safe);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

type PushState = "unsupported" | "checking" | "subscribed" | "denied" | "available";

/**
 * Web Push opt-in flow: registers the service worker, requests notification
 * permission, and subscribes via PushManager — handing the subscription to the
 * backend so it can push to this device later (see push.functions.ts).
 */
export function usePushSubscription() {
  const [state, setState] = useState<PushState>("checking");
  const [enabling, setEnabling] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        if (!cancelled) setState("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        if (!cancelled) setState("denied");
        return;
      }
      try {
        const registration = await navigator.serviceWorker.register("/sw.js");
        const existing = await registration.pushManager.getSubscription();
        if (!cancelled) setState(existing ? "subscribed" : "available");
      } catch {
        if (!cancelled) setState("available");
      }
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = useCallback(async () => {
    setEnabling(true);
    try {
      let registration: ServiceWorkerRegistration;
      try {
        registration = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
      } catch (err) {
        toast.error(`Couldn't register the service worker: ${errMessage(err)}`);
        throw err;
      }

      let permission: NotificationPermission;
      try {
        permission = await Notification.requestPermission();
      } catch (err) {
        toast.error(`Couldn't request notification permission: ${errMessage(err)}`);
        throw err;
      }
      if (permission !== "granted") {
        toast.error(
          permission === "denied"
            ? "Notification permission was denied."
            : "Notification permission was dismissed without a choice.",
        );
        setState(permission === "denied" ? "denied" : "available");
        return;
      }

      let publicKey: string;
      try {
        publicKey = await getVapidPublicKey();
        if (!publicKey) throw new Error("Server returned an empty VAPID public key");
      } catch (err) {
        toast.error(`Couldn't fetch the push key from the server: ${errMessage(err)}`);
        throw err;
      }

      let subscription: PushSubscription;
      try {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
        });
      } catch (err) {
        toast.error(`Couldn't create a push subscription: ${errMessage(err)}`);
        throw err;
      }

      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        toast.error("The browser's push subscription is missing required fields.");
        throw new Error("Push subscription is missing required fields");
      }

      try {
        await subscribeToPush({
          data: {
            endpoint: json.endpoint,
            p256dh: json.keys.p256dh,
            auth: json.keys.auth,
            userAgent: navigator.userAgent,
          },
        });
      } catch (err) {
        toast.error(`Couldn't save the subscription on the server: ${errMessage(err)}`);
        throw err;
      }

      toast.success("Push notifications are on for this device.");
      setState("subscribed");
    } catch (err) {
      console.error("Failed to enable push notifications", err);
      setState("available");
    } finally {
      setEnabling(false);
    }
  }, []);

  return { state, enabling, enable };
}
