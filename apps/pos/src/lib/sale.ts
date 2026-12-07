// What a sale comes to, worked out the way the server works it out, so the panel shows what the receipt will say.

export interface TaxPart {
  rate: number;
  compound: boolean;
}
export interface DiscountInput {
  kind: "AMOUNT" | "PERCENT";
  value: number;
}
export interface SaleLine {
  price: number;
  count: number;
}

const cents = (n: number) => Math.round(n * 100);

/** The tax inside a price that already includes it: the price less its base, where one divisor covers every tax in the stack. */
function taxInside(grossCents: number, parts: TaxPart[]): number {
  if (!parts.length || grossCents === 0) return 0;
  let running = 0;
  for (const part of parts) running += ((part.compound ? 1 + running : 1) * part.rate) / 100;
  return grossCents - Math.round(grossCents / (1 + running));
}

/** What comes off: an amount, or a percent of the sale, never more than the sale. */
export function discountAmount(list: number, discount: DiscountInput | null): number {
  if (!discount || !(discount.value > 0)) return 0;
  const listC = cents(list);
  const off = discount.kind === "PERCENT" ? Math.round((listC * discount.value) / 100) : cents(discount.value);
  return Math.min(off, listC) / 100;
}

/** Whether a discount is over what a cashier may give: a percent of the sale against the limit. */
export function overLimit(list: number, off: number, limitPercent: number): boolean {
  return list > 0 && off * 100 > limitPercent * list;
}

export function totalsOf(lines: SaleLine[], discount: DiscountInput | null, parts: TaxPart[]) {
  const listC = lines.reduce((sum, l) => sum + cents(l.price) * l.count, 0);
  const offC = cents(discountAmount(listC / 100, discount));
  const totalC = listC - offC;
  let allocated = 0;
  let taxC = 0;
  lines.forEach((l, i) => {
    const own = cents(l.price) * l.count;
    // Each line takes its share of the discount, the last taking what rounding leaves, as the server does.
    const line = offC === 0 ? own : i === lines.length - 1 ? totalC - allocated : Math.round((own * totalC) / listC);
    allocated += line;
    taxC += taxInside(line, parts);
  });
  return { list: listC / 100, discount: offC / 100, total: totalC / 100, tax: taxC / 100 };
}

/** The next whole amounts a customer is likely to hand over: the nearest round notes above the total. */
export function quickAmounts(total: number): number[] {
  const out: number[] = [];
  for (const step of [10, 50, 100, 500]) {
    const next = (Math.floor(total / step) + 1) * step;
    if (next > total && !out.includes(next)) out.push(next);
  }
  return out.slice(0, 3);
}
