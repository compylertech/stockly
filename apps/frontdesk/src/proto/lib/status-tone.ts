// @ts-nocheck
import { PILL } from "@stockly/ui";
// One look for every status pill: a soft tint, darker text of the same hue and a hairline border
// (Stockly's pill tokens, see styles/globals.css). The classes are Tailwind colours, so they win over a Badge's defaults.
export type Tone = "success" | "warning" | "info" | "danger" | "neutral" | "brand";

/** Tint, text colour and border of a tone, for a pill whose padding and shape are set where it is used. */
// Written out in full so Tailwind finds them.
const TONE: Record<Tone, string> = {
  success: "bg-pill-success-bg text-pill-success-fg border border-pill-success-line hover:bg-pill-success-bg",
  warning: "bg-pill-warning-bg text-pill-warning-fg border border-pill-warning-line hover:bg-pill-warning-bg",
  info: "bg-pill-info-bg text-pill-info-fg border border-pill-info-line hover:bg-pill-info-bg",
  danger: "bg-pill-danger-bg text-pill-danger-fg border border-pill-danger-line hover:bg-pill-danger-bg",
  neutral: "bg-pill-neutral-bg text-pill-neutral-fg border border-pill-neutral-line hover:bg-pill-neutral-bg",
  brand: "bg-pill-brand-bg text-pill-brand-fg border border-pill-brand-line hover:bg-pill-brand-bg",
};
export const toneClass = (tone: Tone) => TONE[tone];

/** A complete pill. Put a <span className="h-1.5 w-1.5 rounded-full bg-current" /> inside for a dot. */
export const pillClass = (tone: Tone) => `${toneClass(tone)} ${PILL}`;

/** The tone's text colour, for a dot drawn with an inline style. */
export const toneDot = (tone: Tone) => `var(--pill-${tone}-fg)`;

/** Soft fill and border of a tone, for boxes that are not pills (a stay on the room calendar). Neutral is a plain card. */
const SURFACE: Record<Tone, string> = {
  success: "bg-pill-success-bg border border-pill-success-line",
  warning: "bg-pill-warning-bg border border-pill-warning-line",
  info: "bg-pill-info-bg border border-pill-info-line",
  danger: "bg-pill-danger-bg border border-pill-danger-line",
  brand: "bg-pill-brand-bg border border-pill-brand-line",
  neutral: "bg-card border border-border",
};
export const toneSurface = (tone: Tone) => SURFACE[tone];

const BOOKING: Record<string, Tone> = {
  Confirmed: "success",
  Reserved: "warning",
  "Checked in": "info",
  "Checked-out": "neutral",
  "Under Maintenance": "warning",
  Cancelled: "danger",
  "Awaiting confirmation": "warning",
  "Due in": "success",
  "Check in": "info",
  "Due out": "info",
  "Checked out": "neutral",
};
export const bookingTone = (status: string): Tone => BOOKING[status] ?? "neutral";

export const priorityTone = (priority: string): Tone => (priority === "high" ? "danger" : priority === "medium" ? "warning" : "info");

const ROOM: Record<string, Tone> = { available: "success", occupied: "danger", maintenance: "warning", cleaning: "info" };
export const roomTone = (status: string): Tone => ROOM[status.toLowerCase()] ?? "neutral";
