import type { MouseEvent } from "react";
import type { Popup } from "@shoply/lib/storefront-types";

const SERIF = { fontFamily: '"Playfair Display", "Cormorant Garamond", Georgia, serif' };

/**
 * The pop-up card: a top bar with a heading and close, a picture, then the message and a button. Shared by the
 * storefront and the admin's live preview, so what the shop designs is what shoppers see.
 */
export function PopupCard({ popup, onClose, onAction }: {
    popup: Pick<Popup, "headline" | "eyebrow" | "title" | "body" | "imageUrl" | "stickerUrl" | "buttonLabel" | "buttonLink" | "dismissLabel">;
    onClose?: () => void;
    onAction?: (e: MouseEvent<HTMLAnchorElement>) => void;
}) {
    const { headline, eyebrow, title, body, imageUrl, stickerUrl, buttonLabel, buttonLink, dismissLabel } = popup;
    return (
        <div className="relative w-full overflow-hidden bg-[#f3eeea] text-[#262520] shadow-2xl">
            <div className="flex items-center justify-between gap-4 bg-[#f9f7f4] px-6 py-5 sm:px-8 sm:py-6" style={{ borderBottom: "1px solid #d9d6d1" }}>
                <p className="text-[26px] leading-tight sm:text-[30px]" style={SERIF}>{headline || " "}</p>
                <button type="button" onClick={onClose} aria-label="Close" data-popup-close className="-m-2 p-2 opacity-80 hover:opacity-100">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20" /></svg>
                </button>
            </div>
            {imageUrl && <img src={imageUrl} alt="" className="block aspect-[11/5] w-full object-cover" />}
            <div className="px-6 pb-9 pt-8 text-center sm:px-10">
                {eyebrow && <p className="mb-5 text-[11px] font-medium uppercase tracking-[0.35em]">{eyebrow}</p>}
                {title && <h2 className="mb-4 text-[34px] uppercase leading-[1.1] sm:text-[42px]" style={{ ...SERIF, fontWeight: 400 }}>{title}</h2>}
                {body && <p className="mx-auto mb-7 max-w-[34ch] text-[15px] leading-relaxed">{body}</p>}
                {buttonLabel && buttonLink && (
                    <a href={buttonLink} onClick={onAction} style={{ color: "#fff", textDecoration: "none" }} className="mx-auto flex w-full max-w-[300px] items-center justify-between bg-[#262520] px-6 py-4 text-[14px] text-white transition-opacity hover:opacity-90">
                        <span>{buttonLabel}</span>
                        <svg width="20" height="14" viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><path d="M1 7h17M12 1l6 6-6 6" /></svg>
                    </a>
                )}
                <div className="mt-6">
                    <button type="button" onClick={onClose} className="border-b border-[#262520] pb-0.5 text-[14px]">{dismissLabel || "Continue exploring"}</button>
                </div>
            </div>
            {stickerUrl && <img src={stickerUrl} alt="" aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 w-[84px] -rotate-6 drop-shadow-lg sm:w-[110px]" />}
        </div>
    );
}
