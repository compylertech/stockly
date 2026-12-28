import { useMemo, useState } from "react";
import { Empty, Field, FormError, Input, Notice, Select, Td, Th } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { balances, fq, itemById, locationName, money, round3, type Count, type CountLine, unitCost } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { BlindToggle, SheetFooter, entered } from "./shared";

export function StockSheet({ scope, draft, onDone }: { scope: string; draft?: Count; onDone: () => void }) {
  const { s, a, me, can, L } = useWs();
  const run = useRun();
  const [loc, setLoc] = useState(scope);
  // Without all-department rights, the sheet holds only your own department's items.
  const ownOnly = !can("stock.all_depts");
  const [chosen, setDept] = useState("");
  const dept = ownOnly ? me.dept : chosen;
  const [blind, setBlind] = useState(draft?.blind ?? false);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(entered(draft).map((l) => [`${l.item}|${l.batch}`, String(l.cnt)])));
  const [error, setError] = useState("");
  const map = useMemo(() => balances(s), [s]);

  // Everything on record here, plus undated items that belong here and might be found.
  const all = useMemo(() => {
    const onRecord = [...map]
      // A tracked item's pieces are counted by state on its own screen, where a difference can be settled by state.
      .filter(([key, qty]) => key.split("|")[1] === loc && qty !== 0 && !itemById(s, key.split("|")[0])?.track)
      .map(([key, qty]) => {
        const [item, , batch] = key.split("|");
        return { key: `${item}|${batch}`, item: itemById(s, item)!, batch, qty };
      });
    const expected = s.items
      .filter((i) => i.home === loc && !i.exp && !i.track && !onRecord.some((r) => r.item.id === i.id))
      .map((i) => ({ key: `${i.id}|`, item: i, batch: "", qty: 0 }));
    return [...onRecord, ...expected].sort((x, y) => x.item.name.localeCompare(y.item.name));
  }, [s, map, loc]);
  // The department filter narrows the view only; entered figures are never dropped.
  const shown = all.filter((r) => !dept || r.item.dept === dept);
  const maySubmit = can("count.submit");
  const value = (key: string) => values[key] ?? "";
  const net = all.reduce((sum, r) => (value(r.key) === "" ? sum : sum + (round3(+value(r.key)) - r.qty) * unitCost(s, r.item.id)), 0);

  /** Lines for the filtered sheet plus anything already typed; `final` treats blank as matching. */
  const lines = (final: boolean): CountLine[] | string => {
    const out: CountLine[] = [];
    for (const row of all.filter((r) => shown.includes(r) || value(r.key) !== "")) {
      const base = { item: row.item.id, batch: row.batch, exp: row.qty };
      if (value(row.key) !== "") out.push({ ...base, cnt: round3(+value(row.key)) });
      else if (final && blind) return "Blind count: enter a figure for every line (0 if none).";
      else out.push({ ...base, cnt: final ? row.qty : NaN });
    }
    return out;
  };

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const result = lines(true);
        if (typeof result === "string") return setError(result);
        // The demo answers at once; the server's answer is waited for.
        if (run(await a.submitCount(loc, result, { blind, draftId: draft?.id, partial: result.length < all.length }))) {
          setValues({});
          onDone();
        }
      }}
    >
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-56">
          <Field label={L.location} htmlFor="count-loc">
            <Select
              id="count-loc"
              value={loc}
              disabled={!!draft}
              onChange={(e) => {
                setLoc(e.target.value);
                setValues({});
                setError("");
              }}
            >
              {s.cfg.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="w-56">
          <Field label={L.department} htmlFor="count-dept">
            <Select id="count-dept" value={dept} disabled={ownOnly} onChange={(e) => setDept(e.target.value)}>
              <option value="">All {L.departments.toLowerCase()}</option>
              {[...new Set([...s.cfg.departments, ...(ownOnly ? [me.dept] : [])])].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </Field>
        </div>
        <BlindToggle blind={blind} onChange={setBlind} />
      </div>
      {!maySubmit && <Notice>Your role reviews counts but doesn't submit them.</Notice>}

      {shown.length ? (
        <div tabIndex={0} className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[560px]">
            <thead className="bg-[#FCFCFD]">
              <tr>
                <Th>Item · batch</Th>
                {!blind && <Th right>System</Th>}
                <Th right>Counted</Th>
                {!blind && <Th right>Variance</Th>}
                {!blind && <Th right>Value</Th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((r) => {
                const variance = value(r.key) === "" ? 0 : round3(+value(r.key) - r.qty);
                return (
                  <tr key={r.key}>
                    <Td>
                      {r.item.name}
                      <div className="text-xs text-muted-foreground">
                        {r.batch ? <span className="font-mono">{r.batch}</span> : r.item.dept}
                        {r.qty === 0 && " · not on record here"}
                      </div>
                    </Td>
                    {!blind && (
                      <Td right>
                        {fq(r.qty)} {r.item.unit}
                      </Td>
                    )}
                    <Td right>
                      <div className="flex items-center justify-end gap-2">
                        <Input
                          aria-label={`${r.item.name}${r.batch ? ` ${r.batch}` : ""} counted`}
                          type="number"
                          min="0"
                          step="0.001"
                          placeholder={blind ? "" : fq(r.qty)}
                          disabled={!maySubmit}
                          value={value(r.key)}
                          onChange={(e) => {
                            setValues({ ...values, [r.key]: e.target.value });
                            setError("");
                          }}
                          className="h-8 !w-24 text-right"
                        />
                        <span className="w-12 text-left text-xs text-muted-foreground">{r.item.unit}</span>
                      </div>
                    </Td>
                    {!blind && (
                      <Td right className={variance ? "font-medium text-danger" : "text-muted-foreground"}>
                        {variance > 0 ? "+" : ""}
                        {fq(variance)}
                      </Td>
                    )}
                    {!blind && (
                      <Td right className={variance ? "text-danger" : "text-muted-foreground"}>
                        {variance ? money(variance * unitCost(s, r.item.id)) : "—"}
                      </Td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title={`Nothing recorded in ${locationName(s, loc)}`}>Items kept here appear once they're in the catalogue.</Empty>
      )}

      {shown.length < all.length && (
        <Notice>
          You're counting only {dept}. This {L.location.toLowerCase()} stays due until everything in it is counted.
        </Notice>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {blind
            ? "Enter every figure, including zeros. System quantities and variances are shown to reviewers after you submit."
            : "Leave a line blank if it matches. Lines marked “not on record here” let you report stock found that the system doesn't know about."}
        </p>
        {!blind && <span className={net ? "text-sm font-medium text-danger" : "text-sm text-muted-foreground"}>Net variance {money(net)}</span>}
      </div>
      <FormError>{error}</FormError>
      <SheetFooter
        disabled={!maySubmit || !shown.length}
        onDraft={async () => {
          const result = lines(false);
          if (typeof result !== "string" && run(await a.saveCountDraft("stock", loc, result, blind, draft?.id))) onDone();
        }}
      />
    </form>
  );
}
