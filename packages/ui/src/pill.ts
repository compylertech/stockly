// The one status pill, in pixels (not rem), so it is the same size in every app whatever its root text size: 22px tall, 12px text, 8px sides, 6px corners.
// Pill (kit.tsx), Tickets' StatusPill and Frontdesk's pillClass are all this; change it here and every app follows.
export const PILL = "inline-flex items-center gap-[6px] whitespace-nowrap rounded-[6px] border px-[8px] py-[2px] text-[12px] font-medium leading-[16px]";
export const PILL_DOT = "h-[6px] w-[6px] shrink-0 rounded-full bg-current";

/** A tone's tint, text colour and hairline border, from the suite's pill tokens (or any colours: pass them as css values). */
export const pillColours = (bg: string, fg: string) => ({ background: bg, color: fg, borderColor: `color-mix(in srgb, ${fg} 22%, transparent)` });
export const pillTone = (tone: string) => pillColours(`var(--pill-${tone}-bg)`, `var(--pill-${tone}-fg)`);
