/**
 * Where a dialog, menu or popover is drawn. Radix puts them at the end of <body> unless told otherwise, which is outside this app's root:
 * its styles and colours are scoped to [data-app="tickets"], so a modal drawn there would have none of them. Inside the root it does.
 */
export const portalRoot = (): HTMLElement | undefined => (typeof document === "undefined" ? undefined : (document.querySelector<HTMLElement>('[data-app="tickets"]') ?? undefined));
