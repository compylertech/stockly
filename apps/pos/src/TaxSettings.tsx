import { useCallback, useEffect, useState } from "react";
import { PosError, pos, type TaxChoice, type TaxReport } from "./api";
import { money } from "./ShiftGate";
import { TaxRates } from "./TaxRates";

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Which tax group the till takes out of its prices, and the taxes collected between two dates. For managers. */
export function TaxSettings({ canEditRates }: { canEditRates: boolean }) {
  const [choice, setChoice] = useState<TaxChoice | null>(null);
  const [group, setGroup] = useState("");
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const today = new Date();
  const [from, setFrom] = useState(iso(new Date(Date.UTC(today.getFullYear(), today.getMonth(), 1))));
  const [to, setTo] = useState(iso(today));
  const [report, setReport] = useState<TaxReport | null>(null);

  const load = useCallback(
    () =>
      pos
        .taxChoice()
        .then((c) => (setChoice(c), setGroup(c.group ?? "")))
        .catch((e: PosError) => setError(e.message)),
    [],
  );
  useEffect(() => void load(), [load]);

  const show = (g: { taxes: { name: string; rate: number; compound: boolean }[] }) =>
    g.taxes.map((t) => `${t.name} ${t.rate}%${t.compound ? " (on top of the taxes before it)" : ""}`).join(", ");
  const chosen = choice?.groups.find((g) => g.code === group);
  const field = "mt-1 h-10 rounded-md border border-border bg-white px-3 text-sm";

  return (
    <div className="space-y-6">
      <section aria-label="Tax on sales" className="card-elevated space-y-3 p-4">
        <h2 className="font-display text-xl">Tax on sales</h2>
        <p className="text-sm text-muted-foreground">
          Prices at the till are what the customer pays, tax included. The group you choose here decides how much of each price is tax. With none, prices are
          final and no tax is shown.
        </p>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            setSaved("");
            try {
              await pos.setTax(group || null);
              setSaved(group ? "Saved. New sales use it from now on." : "Saved. New sales carry no tax.");
              await load();
            } catch (err) {
              setError((err as PosError).message);
            }
          }}
        >
          <label className="text-sm font-medium">
            Tax group
            <select className={`${field} block w-64`} value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">No tax</option>
              {(choice?.groups ?? []).map((g) => (
                <option key={g.code} value={g.code}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={!choice || group === (choice.group ?? "")}
            className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            Save
          </button>
        </form>
        {chosen && <p className="text-sm">{show(chosen) || "This group has no tax in force today."}</p>}
        {choice && !choice.groups.length && (
          <p className="text-sm text-muted-foreground">There are no tax groups yet. They are set up in the tax settings of the core system.</p>
        )}
        {saved && (
          <p role="status" className="text-sm">
            {saved}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </section>

      {canEditRates && <TaxRates onChanged={() => void load()} />}

      <section aria-label="Tax report" className="card-elevated space-y-3 p-4">
        <h2 className="font-display text-xl">Tax collected</h2>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              setReport(await pos.taxReport(from, to));
            } catch (err) {
              setReport(null);
              setError((err as PosError).message);
            }
          }}
        >
          <label className="text-sm font-medium">
            From
            <input type="date" className={`${field} block`} value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="text-sm font-medium">
            To
            <input type="date" className={`${field} block`} value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <button type="submit" className="h-10 rounded-md border border-border px-4 text-sm">
            Show
          </button>
        </form>
        {report && (
          <div className="space-y-2 text-sm">
            <p>
              {report.sales} sale{report.sales === 1 ? "" : "s"} · {money(report.gross)} in all · {money(report.net)} before tax
            </p>
            {report.taxes.length ? (
              <div tabIndex={0} className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left">
                  <thead className="text-xs text-muted-foreground">
                    <tr>
                      <th className="py-1">Tax</th>
                      <th className="py-1 text-right">Collected</th>
                      <th className="py-1 text-right">Refunded</th>
                      <th className="py-1 text-right">Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {report.taxes.map((t) => (
                      <tr key={t.name}>
                        <td className="py-1.5">
                          {t.name} ({t.rate}%)
                        </td>
                        <td className="py-1.5 text-right">{money(t.collected)}</td>
                        <td className="py-1.5 text-right">{money(t.refunded)}</td>
                        <td className="py-1.5 text-right font-medium">{money(t.due)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-muted-foreground">No tax was collected in these dates.</p>
            )}
            <p className="text-xs text-muted-foreground">
              Taxes are shown as each sale recorded them, so a later change of rate does not move them. Voided sales are left out.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
