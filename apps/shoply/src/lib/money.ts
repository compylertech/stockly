export type Currency = "GHS" | "USD" | "NGN" | "EUR" | "GBP";

export const CURRENCIES: Record<Currency, { name: string; symbol: string; label: string }> = {
    GHS: { name: "Ghana Cedi", symbol: "₵", label: "Ghana Cedi (GHS ₵)" },
    USD: { name: "US Dollar", symbol: "$", label: "US Dollar (USD $)" },
    NGN: { name: "Nigerian Naira", symbol: "₦", label: "Nigerian Naira (NGN ₦)" },
    EUR: { name: "Euro", symbol: "€", label: "Euro (EUR €)" },
    GBP: { name: "British Pound", symbol: "£", label: "British Pound (GBP £)" },
};

/** A currency code the shop knows, or null. */
export const knownCurrency = (c: string | null | undefined): Currency | null =>
    c && c.toUpperCase() in CURRENCIES ? (c.toUpperCase() as Currency) : null;
