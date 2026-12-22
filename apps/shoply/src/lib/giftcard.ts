/**
 * The gift card the admin previews and attaches to its email, for any amount: a dark front with the shop's name and under it
 * a value card with the amount. Every shop has its own card design; until one is uploaded this plain one stands in.
 */
const WIDTH = 1200;
const HEIGHT = 852;
const GAP = 24;

export type CardCurrency = "GHS" | "USD";

/** The name printed on the card; set once the shop's name is known. */
let shopName = "Gift card";
export const setCardShopName = (name: string | null | undefined) => { shopName = (name ?? "").trim() || "Gift card"; };

/** "GHS 1,000" the way the card prints it; cents only when there are some. */
export function cardAmount(amount: number, currency: CardCurrency): string {
    const cents = Math.round(amount * 100) % 100 !== 0;
    return `${currency} ${amount.toLocaleString("en-GB", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export const validCardAmount = (amount: number) => Number.isFinite(amount) && amount > 0 && amount <= 1_000_000;

export async function drawGiftCard(amount: number | null, currency: CardCurrency): Promise<HTMLCanvasElement> {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT * 2 + GAP;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Front
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    let size = 110;
    do { ctx.font = `600 ${size}px Georgia, "Times New Roman", serif`; size -= 4; } while (ctx.measureText(shopName).width > 900 && size > 36);
    ctx.fillText(shopName, WIDTH / 2, HEIGHT / 2);
    ctx.font = `400 38px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = "rgba(255,255,255,.65)";
    ctx.fillText("GIFT CARD", WIDTH / 2, HEIGHT / 2 + 80);

    // Value
    const top = HEIGHT + GAP;
    ctx.fillStyle = "#f4f4f4";
    ctx.fillRect(0, top, WIDTH, HEIGHT);
    ctx.strokeStyle = "#0a0a0a";
    ctx.lineWidth = 4;
    ctx.strokeRect(60, top + 60, WIDTH - 120, HEIGHT - 120);
    if (amount === null) return canvas;
    const text = cardAmount(amount, currency);
    ctx.fillStyle = "#0a0a0a";
    let big = 150;
    do { ctx.font = `600 ${big}px Georgia, "Times New Roman", serif`; big -= 4; } while (ctx.measureText(text).width > 780 && big > 40);
    const m = ctx.measureText(text);
    ctx.fillText(text, WIDTH / 2, top + HEIGHT / 2 + m.actualBoundingBoxAscent / 2);
    return canvas;
}

export async function giftCardFile(amount: number, currency: CardCurrency): Promise<File> {
    const canvas = await drawGiftCard(amount, currency);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The card image couldn’t be made."))), "image/jpeg", 0.9));
    const slug = shopName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "gift-card";
    return new File([blob], `${slug}-gift-card-${currency}-${amount}.jpg`, { type: "image/jpeg" });
}
