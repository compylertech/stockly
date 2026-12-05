// Where passwords are sent, so it is checked before anything starts.

const LOOPBACK = ["127.0.0.1", "[::1]"];

/**
 * "localhost" becomes 127.0.0.1: a hosts file can give the name a second, public address, which would be tried
 * when nothing is listening locally. Anywhere else must use HTTPS unless that is switched off on purpose.
 */
export function backendUrl(value: string, allowPlainHttp = false): string {
  const url = new URL(value);
  if (url.hostname === "localhost") url.hostname = "127.0.0.1";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && (LOOPBACK.includes(url.hostname) || allowPlainHttp)))
    throw new Error(`BACKEND_URL must use https:// unless it is on this machine (got ${url.protocol}//${url.hostname})`);
  return url.toString().replace(/\/$/, "");
}
