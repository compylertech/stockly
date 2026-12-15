// @ts-nocheck
import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The app's own colour tokens (see styles/globals.css). Without this, tailwind-merge
// reads `text-ink-muted` as a font size and drops the real size class next to it.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: ["brand", "brand-hover", "ink", "ink-muted", "ink-subtle", "line", "surface-subtle", "primary-ink", "primary-soft", "danger", "pill-success-bg", "pill-success-fg", "pill-success-line", "pill-warning-bg", "pill-warning-fg", "pill-warning-line", "pill-info-bg", "pill-info-fg", "pill-info-line", "pill-danger-bg", "pill-danger-fg", "pill-danger-line", "pill-neutral-bg", "pill-neutral-fg", "pill-neutral-line", "pill-brand-bg", "pill-brand-fg", "pill-brand-line"],
    },
    classGroups: {
      "font-family": [{ font: ["ui", "display"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
