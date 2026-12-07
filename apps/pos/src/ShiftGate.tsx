import type { Shift } from "./api";

export const money = (n: number) => new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(n);
const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));

export function ShiftSummary({ shift, onDone }: { shift: Shift; onDone?: () => void }) {
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between ${strong ? "font-medium" : "text-muted-foreground"}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
  return (
    <article aria-label={`Shift on ${shift.till}`} className="card-elevated mx-auto max-w-sm space-y-3 p-6 text-sm">
      <header>
        <h2 className="font-display text-xl">Shift on {shift.till}</h2>
        <p className="text-xs text-muted-foreground">
          {shift.cashier} · {when(shift.openedAt)}
          {shift.closedAt ? ` to ${when(shift.closedAt)}` : " · open"}
        </p>
      </header>
      <dl className="space-y-1">
        {row(`Sales (${shift.sales})`, money(shift.total), true)}
        {row("Cash taken, less change", money(shift.cash))}
        {row("Card", money(shift.card))}
        {!!shift.refunds && row("Refunds paid back", money(shift.refunds))}
        {!!shift.voids && row(`Voided sales (${shift.voids})`, "not counted")}
        {row("Mobile money", money(shift.mobileMoney))}
        <div className="border-t border-border pt-1" />
        {row("Float", money(shift.openingFloat))}
        {row("Cash that should be there", money(shift.expectedCash), true)}
        {shift.countedCash !== null && row("Cash counted", money(shift.countedCash), true)}
        {shift.difference !== null && row("Difference", `${shift.difference > 0 ? "+" : ""}${money(shift.difference)}`, shift.difference !== 0)}
      </dl>
      {shift.note && <p className="rounded-lg bg-secondary px-3 py-2 text-xs">“{shift.note}”</p>}
      {shift.lateSales > 0 && (
        <p className="text-xs text-[#93370D]">
          {shift.lateSales} sale{shift.lateSales === 1 ? "" : "s"} reached the server after this shift closed, so the cash that should be there has moved since
          it was counted.
        </p>
      )}
      {onDone && (
        <button type="button" onClick={onDone} className="h-11 w-full rounded-md bg-primary text-primary-foreground">
          Done
        </button>
      )}
    </article>
  );
}
