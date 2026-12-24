/**
 * Where a visit with no address of its own lands. Stockly keeps its own addresses, so a bare address or its dashboard is what a visitor gets
 * by default; a hotel's own portal opens on the app it works in instead. Only the first address of a visit is changed: the app switcher
 * can still take a person to Stockly's dashboard afterwards.
 */
export const LANDING_BY_HOST: Record<string, string> = {
  "portal.elysiumsuites.com": "#/frontdesk",
};

const DEFAULT_ADDRESS = /^(#\/?|#\/app\/?|#\/app\/dashboard\/?)$/;

/** The address to land on, or undefined to leave the one asked for. */
export function landingFor(host: string, hash: string, table: Record<string, string> = LANDING_BY_HOST): string | undefined {
  const target = table[host.toLowerCase()];
  return target && (hash === "" || DEFAULT_ADDRESS.test(hash)) ? target : undefined;
}
