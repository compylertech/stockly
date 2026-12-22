import { useEffect, useState } from "react"
import { shoply } from "@shoply/admin/api"

export interface GiftCardOptions { enabled: boolean; currencies: { currency: string; min: number; max: number }[]; validityMonths: number; maxScheduleMonths: number }

const OFF: GiftCardOptions = { enabled: false, currencies: [], validityMonths: 12, maxScheduleMonths: 12 };

/**
 * The shop's gift card switch and limits; null while asking. If it can't be asked, gift cards are treated as off,
 * so nothing is offered that might not work.
 */
export function useGiftCardOptions(): GiftCardOptions | null {
    const [options, setOptions] = useState<GiftCardOptions | null>(null);
    useEffect(() => {
        let live = true;
        shoply<GiftCardOptions>("/api/v1/storefront/gift-cards/options", { method: "GET" })
            .then((o) => live && setOptions(o?.enabled && o.currencies?.length ? o : OFF))
            .catch(() => live && setOptions(OFF));
        return () => { live = false; };
    }, []);
    return options;
}
