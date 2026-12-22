import { useEffect, useState } from "react"
import { cardAmount, drawGiftCard, validCardAmount } from "@shoply/lib/giftcard"
import type { CardCurrency } from "@shoply/lib/giftcard"

/** The card as it will arrive, redrawn as the amount is typed. */
export function GiftCardPreview({ amount, currency, className = "" }: { amount: number; currency: CardCurrency; className?: string }) {
    const [src, setSrc] = useState<string | null>(null);
    // Until a real amount is typed the value card stays blank, so no stray figure is mistaken for the price.
    const shown = validCardAmount(amount) ? amount : null;
    useEffect(() => {
        let live = true;
        const timer = setTimeout(() => {
            drawGiftCard(shown, currency).then((c) => live && setSrc(c.toDataURL("image/jpeg", 0.85)), () => live && setSrc(null));
        }, 200);
        return () => { live = false; clearTimeout(timer); };
    }, [shown, currency]);
    return src
        ? <img src={src} alt={shown === null ? "Gift card" : `Gift card worth ${cardAmount(shown, currency)}`} className={`block w-full ${className}`} />
        : <div className={`aspect-[1200/1728] w-full animate-pulse bg-black/5 ${className}`} aria-hidden="true" />;
}
