// What Shoply (the online store's admin) may ask of the core API through this server. The page never holds a token or names an
// organisation: it asks /api/bff/shoply/<core path>, and the server makes the call as the signed-in person, for their organisation.
// Only the parts of the core API the store admin uses are open; anything else is "no such address", so this is not a way to reach
// the rest of the core API from a browser.

export const SHOPLY_PREFIX = "/api/bff/shoply";

const ID = "[0-9a-fA-F-]{36}";
const ANY = ["GET", "POST", "PUT", "PATCH", "DELETE"];

const RULES: { path: RegExp; methods: string[] }[] = [
  // Orders, products, inventory, customers, emails, discounts, gift cards, shipping, pop-ups, campaigns, pages, settings.
  { path: /^\/api\/v1\/admin\/storefront\/.+/, methods: ANY },
  // The shop's Paystack keys.
  { path: /^\/api\/v1\/admin\/payment-providers\/paystack(\/.*)?$/, methods: ANY },
  // A product's content and its variants, edited from the product page.
  { path: new RegExp(`^/api/v1/catalog/products/${ID}$`), methods: ["GET", "PUT"] },
  { path: new RegExp(`^/api/v1/catalog/variants/${ID}$`), methods: ["PUT"] },
  { path: new RegExp(`^/api/v1/catalog/variants/by-product/${ID}$`), methods: ["GET"] },
  // Pictures for products, pages, pop-ups and emails.
  { path: /^\/api\/v1\/media\/upload$/, methods: ["POST"] },
  // What the shop's public side says (its name, its gift card limits), and pricing a basket for a manual order.
  { path: /^\/api\/v1\/storefront\/quote$/, methods: ["POST"] },
  { path: /^\/api\/v1\/storefront\/.+/, methods: ["GET"] },
];

/**
 * The core API address a request to this server stands for ("/api/v1/..." and its query), or null when it is not one Shoply may
 * make. Anything that tries to climb out of the allowed paths (dots, encoded slashes, backslashes) is refused outright.
 */
export function shoplyTarget(rawUrl: string, method: string): string | null {
  if (/%2f|%5c|%2e|%00|\\|\.\.|[\u0000-\u001f]/i.test(rawUrl.split("?")[0])) return null;
  let url: URL;
  try {
    url = new URL(rawUrl, "http://server.invalid");
  } catch {
    return null;
  }
  if (!url.pathname.startsWith(SHOPLY_PREFIX + "/")) return null;
  const path = url.pathname.slice(SHOPLY_PREFIX.length);
  return RULES.some((rule) => rule.path.test(path) && rule.methods.includes(method.toUpperCase())) ? path + url.search : null;
}
