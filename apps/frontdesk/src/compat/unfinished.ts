/**
 * Screens still showing the prototype's sample figures are kept out of the way, so that nobody takes them for the hotel's own
 * (docs/frontdesk/AUDIT.md). Take a path off this list once its screen reads real data.
 */
export const UNFINISHED = new Set(["/", "/front-desk", "/room-assignments", "/loyalty-programs", "/revenue-overview", "/payments-invoices", "/reports", "/account-settings", "/organisation-settings", "/add-new-room"]);

/** To show them anyway, for a demonstration or while building one: localStorage.setItem("frontdesk:unfinished", "show"), then reload. */
export function showUnfinished(): boolean {
  try {
    return window.localStorage.getItem("frontdesk:unfinished") === "show";
  } catch {
    return false;
  }
}

export const hidden = (path: string): boolean => UNFINISHED.has(path) && !showUnfinished();
