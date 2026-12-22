import type { ShippingZone } from "@shoply/lib/storefront-types"

const words = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Which delivery zone an address falls in: the first active one, in order, that covers the country and, if it lists
 * areas, names one of them as a whole word in the city or region. The same rule the server charges by.
 */
export function matchZone(zones: ShippingZone[], country: string, city: string, region: string): ShippingZone | null {
    const place = ` ${words(`${city} ${region}`)} `;
    const code = country.trim().toUpperCase();
    return zones.find((z) => z.active && !z.pickup && z.countries.some((c) => c === "*" || c.toUpperCase() === code)
        && (!z.areas.length || z.areas.some((a) => { const w = words(a); return w !== "" && place.includes(` ${w} `); }))) ?? null;
}
