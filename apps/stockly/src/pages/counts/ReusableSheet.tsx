import { useState } from "react";
import { Empty, Field, FormError, Input, Notice, Select, Td, Th } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { reusableName, reusablePositions, type Count, type CountLine } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { BlindToggle, SheetFooter, entered } from "./shared";

export function ReusableSheet({ scope, draft, onDone }: { scope: string; draft?: Count; onDone: () => void }) {
  const { s, a, can, L } = useWs();
  const run = useRun();
  const [state, setState] = useState(scope);
  const [blind, setBlind] = useState(draft?.blind ?? false);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(entered(draft).map((l) => [l.item, String(l.cnt)])));
  const [error, setError] = useState("");
  const positions = reusablePositions(s);
  const maySubmit = can("count.submit");
  const system = (id: string) => positions[id]?.[state] ?? 0;
  const value = (id: string) => values[id] ?? "";

  const lines = (final: boolean): CountLine[] | string => {
    const out: CountLine[] = [];
    for (const r of s.ritems) {
      const base = { item: r.id, batch: "", exp: system(r.id) };
      if (value(r.id) !== "") out.push({ ...base, cnt: Number(value(r.id)) });
      else if (final && blind) return "Blind count: enter a figure for every item (0 if none).";
      else out.push({ ...base, cnt: final ? base.exp : NaN });
    }
    return out;
  };

  if (!s.ritems.length) return <Empty title={`No ${L.reusable.toLowerCase()} types yet`}>Add them on the {L.reusableNav} page first.</Empty>;

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const result = lines(true);
        if (typeof result === "string") return setError(result);
        // The demo answers at once; the server's answer is waited for.
        const outcome = await a.submitReusableCount(state, result, { blind, draftId: draft?.id });
        if (!outcome.ok) return setError(outcome.msg);
        run(outcome);
        setValues({});
        onDone();
      }}
    >
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-60">
          <Field label="Where you're counting" htmlFor="count-state">
            <Select
              id="count-state"
              value={state}
              disabled={!!draft}
              onChange={(e) => {
                setState(e.target.value);
                setValues({});
                setError("");
              }}
            >
              {s.cfg.reusableStates
                .filter((x) => !x.writeOff)
                .map((x) => (
                  <option key={x.key}>{x.key}</option>
                ))}
            </Select>
          </Field>
        </div>
        <BlindToggle blind={blind} onChange={setBlind} />
      </div>
      {!maySubmit && <Notice>Your role reviews counts but doesn't submit them.</Notice>}
      <div tabIndex={0} className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[480px]">
          <thead className="bg-[#FCFCFD]">
            <tr>
              <Th>Item</Th>
              {!blind && <Th right>System</Th>}
              <Th right>Counted</Th>
              {!blind && <Th right>Variance</Th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {s.ritems.map((r) => {
              const variance = value(r.id) === "" ? 0 : Number(value(r.id)) - system(r.id);
              return (
                <tr key={r.id}>
                  <Td>{reusableName(s, r.id)}</Td>
                  {!blind && <Td right>{system(r.id)} pcs</Td>}
                  <Td right>
                    <Input
                      aria-label={`${reusableName(s, r.id)} counted`}
                      type="number"
                      min="0"
                      step="1"
                      placeholder={blind ? "" : String(system(r.id))}
                      disabled={!maySubmit}
                      value={value(r.id)}
                      onChange={(e) => {
                        setValues({ ...values, [r.id]: e.target.value });
                        setError("");
                      }}
                      className="ml-auto h-8 !w-24 text-right"
                    />
                  </Td>
                  {!blind && (
                    <Td right className={variance ? "font-medium text-danger" : "text-muted-foreground"}>
                      {variance > 0 ? "+" : ""}
                      {variance}
                    </Td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Shortages go to Approvals as write-offs; extras go as found stock. Nothing changes until a reviewer decides. Count other states separately so pieces in
        transit aren't double-counted.
      </p>
      <FormError>{error}</FormError>
      <SheetFooter
        disabled={!maySubmit}
        onDraft={async () => {
          const result = lines(false);
          if (typeof result !== "string" && run(await a.saveCountDraft("reusable", state, result, blind, draft?.id))) onDone();
        }}
      />
    </form>
  );
}
