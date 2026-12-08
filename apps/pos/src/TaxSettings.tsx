import { Loader } from "@stockly/ui";
import { useCallback, useEffect, useState } from "react";
import { PosError, pos, type TaxChoice, type TaxReport, type TillTax } from "./api";
import { money } from "./ShiftGate";
import { TaxRates } from "@stockly/ui";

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
  const [tills, setTills] = useState<TillTax[] | null>(null);

  const load = useCallback(
    () =>
      pos
        .taxChoice()
        .then((c) => (setChoice(c), setGroup(c.group ?? "")))
        .catch((e: PosError) => setError(e.message)),
    [],
  );
  const loadTills = useCallback(() => void pos.tillTaxes().then(setTills).catch(() => setTills([])), []);
  useEffect(() => void load(), [load]);
  useEffect(() => loadTills(), [loadTills]);

  // What GH₵25.00 breaks into under a group, worked the way a receipt works it.
  const example = (code: string | null) => {
    const g = choice?.groups.find((x) => x.code === code);
    if (!g || !g.taxes.length) return null;
    let net = 25;
    const parts: number[] = [];
    const rates = g.taxes;
    // Simple and compound rates both reduce to one divisor for the example's sake.
    const factor = rates.reduce((f, t) => (t.compound ? f * (1 + t.rate / 100) : f + t.rate / 100), 1);
    net = Math.round((25 / factor) * 100) / 100;
    parts.push(Math.round((25 - net) * 100) / 100);
    return `GH₵25.00 item = GH₵${net.toFixed(2)} + GH₵${parts[0].toFixed(2)} tax`;
  };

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

      <section aria-label="Tax per till" className="card-elevated space-y-3 p-4">
        <h2 className="font-display text-xl">Tax per till</h2>
        <p className="text-sm text-muted-foreground">Each till can follow the workspace group above, use its own, or charge no tax, such as a till for a tax-free shop.</p>
        {!tills && <Loader compact label="Loading tills…" />}
        {tills && !tills.length && <p className="text-sm text-muted-foreground">There are no tills yet.</p>}
        <ul className="divide-y divide-border">
          {(tills ?? []).map((t) => (
            <li key={t.tillId} aria-label={t.name} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <span className="min-w-40 flex-1">
                <span className="font-medium">{t.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {t.group ? example(t.group) ?? "No tax in force today." : "Charges no tax. Prices are final."}
                </span>
                {!t.group && <span className="block text-xs text-[#93370D]">No tax is shown on this till's receipts.</span>}
              </span>
              <select
                aria-label={`Tax for ${t.name}`}
                className="h-10 w-56 rounded-md border border-border bg-white px-2 text-sm"
                value={t.own ? (t.group ?? "NONE") : ""}
                onChange={async (e) => {
                  setError("");
                  setSaved("");
                  try {
                    await pos.setTillTax(t.tillId, e.target.value || null);
                    setSaved(`${t.name} saved. Its next sales use it.`);
                    loadTills();
                  } catch (err) {
                    setError((err as PosError).message);
                  }
                }}
              >
                <option value="">Follow the workspace</option>
                <option value="NONE">No tax</option>
                {(choice?.groups ?? []).map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.name}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
        {choice && choice.groups.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold">Tax groups</h3>
            <ul className="mt-1 text-sm text-muted-foreground">
              {choice.groups.map((g) => (
                <li key={g.code}>
                  {g.name} · used by {(tills ?? []).filter((t) => t.group === g.code).map((t) => t.name).join(", ") || "no till"}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {canEditRates && <TaxRates api={pos} onChanged={() => void load()} />}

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
