import { create } from "zustand";

/** Who this admin is for. The name and website come from the shop's own settings once it is known; until then a plain name stands in. */
interface BrandState { name: string; website: string | null; logoUrl: string | null; set: (next: { name?: string | null; website?: string | null; logoUrl?: string | null }) => void }

export const useBrand = create<BrandState>()((set) => ({
    name: "Your shop",
    website: null,
    logoUrl: null,
    set: (next) => set((s) => ({ name: next.name?.trim() || s.name, website: next.website === undefined ? s.website : normaliseSite(next.website), logoUrl: next.logoUrl === undefined ? s.logoUrl : next.logoUrl?.trim() || null })),
}));

/** "ometsey.com" and "https://www.ometsey.com/" both become "https://www.ometsey.com"; anything that is not a web address becomes null. */
function normaliseSite(value: string | null): string | null {
    const text = (value ?? "").trim();
    if (!text) return null;
    try {
        const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
        return url.origin;
    } catch {
        return null;
    }
}

export const brandName = () => useBrand.getState().name;

/** An address on the shop's own website ("/collections/x" becomes "https://shop.example/collections/x"); null when the website is not known. */
export function storefrontUrl(path = "/"): string | null {
    const site = useBrand.getState().website;
    return site ? `${site}${path.startsWith("/") ? path : `/${path}`}` : null;
}

/** A name safe to use in a file name. */
export const brandSlug = () => brandName().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "shop";
