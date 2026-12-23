// "A new version is ready": the service worker keeps a downloaded update waiting so a till never mixes two builds mid-shift, and it took
// every tab being closed to let it in. This lets a person take it when it suits them: one tap reloads onto the new version.
import { useEffect, useState } from "react";

export function UpdateBar() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let live = true;
    let registration: ServiceWorkerRegistration | undefined;
    // Only an update to a page the worker already controls: on a first visit there is nothing old to leave.
    const check = (reg: ServiceWorkerRegistration) => {
      if (live && reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
    };
    const found = () => {
      const next = registration?.installing;
      next?.addEventListener("statechange", () => next.state === "installed" && registration && check(registration));
    };
    void navigator.serviceWorker.ready.then((reg) => {
      if (!live) return;
      registration = reg;
      check(reg);
      reg.addEventListener("updatefound", found);
    });
    // The browser looks for a new worker when a page is opened; a tab left open all day looks again when it is brought back.
    const refresh = () => document.visibilityState === "visible" && void registration?.update().catch(() => {});
    document.addEventListener("visibilitychange", refresh);
    return () => {
      live = false;
      registration?.removeEventListener("updatefound", found);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  if (!waiting) return null;
  const update = () => {
    setBusy(true);
    // The new worker takes over, then this page is reloaded onto its files once.
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
    waiting.postMessage({ type: "SKIP_WAITING" });
  };
  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-50 flex flex-wrap items-center justify-center gap-3 border-t border-border bg-card px-4 py-3 text-sm shadow-lg">
      <span>A new version is ready. Update when you're between customers; anything unsaved on this screen is lost.</span>
      <button type="button" disabled={busy} onClick={update} className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground disabled:opacity-60">
        {busy ? "Updating…" : "Update now"}
      </button>
    </div>
  );
}
