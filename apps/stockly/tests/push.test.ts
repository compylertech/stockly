import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

/** The service worker's push handling, run against a stand-in for the worker's own world. */
function worker() {
  const listeners: Record<string, (event: any) => void> = {};
  const shown: { title: string; options: any }[] = [];
  const opened: string[] = [];
  const navigated: string[] = [];
  let open: { navigate: (url: string) => Promise<void>; focus: () => Promise<void> }[] = [];
  const self = {
    addEventListener: (type: string, handler: (event: any) => void) => (listeners[type] = handler),
    registration: { scope: "https://portal.example/", showNotification: vi.fn(async (title: string, options: unknown) => void shown.push({ title, options })) },
    clients: {
      matchAll: async () => open,
      openWindow: async (url: string) => void opened.push(url),
      claim: async () => {},
    },
  };
  const source = readFileSync(new URL("../../../scripts/sw-template.js", import.meta.url), "utf8");
  new Function("self", "caches", "crypto", "fetch", "atob", "btoa", source)(self, {}, {}, async () => new Response(), atob, btoa);
  const run = async (type: string, event: Record<string, unknown>) => {
    const waits: Promise<unknown>[] = [];
    listeners[type]({ ...event, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  };
  return {
    shown,
    opened,
    navigated,
    withWindowOpen: () => {
      open = [{ navigate: async (url) => void navigated.push(url), focus: async () => {} }];
    },
    push: (data: unknown) => run("push", { data: data === undefined ? null : { json: () => data } }),
    click: (url?: string) => run("notificationclick", { notification: { close: () => {}, data: url ? { url } : undefined } }),
  };
}

describe("push notifications for Tickets", () => {
  it("shows what the push says, and points Ticketly's addresses at the suite's", async () => {
    const w = worker();
    await w.push({ title: "TKT-1001 assigned to you", body: "The ATM at Osu is down", url: "/app/ticket-management/t1" });
    expect(w.shown).toEqual([{ title: "TKT-1001 assigned to you", options: { body: "The ATM at Osu is down", data: { url: "https://portal.example/#/tickets/ticket-management/t1" } } }]);
  });

  it("has words of its own when the push carries none, and never lets a push open another site", async () => {
    const w = worker();
    await w.push(undefined);
    await w.push({ title: "Hi", url: "https://evil.example/phish" });
    expect(w.shown[0]).toMatchObject({ title: "Tickets", options: { body: "You have a new notification.", data: { url: "https://portal.example/#/tickets/dashboard" } } });
    expect(w.shown[1].options.data.url).toBe("https://portal.example/#/tickets/dashboard");
  });

  it("takes an open window to the screen, or opens one", async () => {
    const w = worker();
    await w.click("https://portal.example/#/tickets/ticket-management/t1");
    expect(w.opened).toEqual(["https://portal.example/#/tickets/ticket-management/t1"]);
    w.withWindowOpen();
    await w.click("https://portal.example/#/tickets/clients");
    expect(w.navigated).toEqual(["https://portal.example/#/tickets/clients"]);
    await w.click();
    expect(w.navigated.at(-1)).toBe("https://portal.example/#/tickets/dashboard");
  });
});
