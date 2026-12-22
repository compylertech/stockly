/** The message the admin sends a previewed page with the draft to show, and the one the page sends back when it is ready for it. */
export const PREVIEW_TYPE = "ometsey-page-preview";
export const PREVIEW_READY = "ometsey-page-preview-ready";

/**
 * True when this page is the admin's preview: loaded in a frame with ?preview=1. Only then does a page take the draft it is
 * sent instead of what the shop has saved, and only from a window on this same site.
 */
export function isPreviewFrame(): boolean {
    try { return window.parent !== window && new URLSearchParams(window.location.search).get("preview") === "1"; } catch { return false; }
}
