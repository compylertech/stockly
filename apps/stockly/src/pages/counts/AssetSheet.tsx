import { useState } from "react";
import { Button, Empty, Field, FormError, Input, Notice, Select, Td, Th, cx } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { assetPlacesInUse, type Count, type CountLine } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { SheetFooter } from "./shared";

interface Entry {
  found?: boolean;
  cond?: string;
  note?: string;
}

export function AssetSheet({ scope, draft, onDone }: { scope: string; draft?: Count; onDone: () => void }) {
  const { s, a, can, L } = useWs();
  const run = useRun();
  const places = assetPlacesInUse(s);
  const [picked, setPlace] = useState(scope);
  const [entries, setEntries] = useState<Record<string, Entry>>(() =>
    Object.fromEntries((draft?.lines ?? []).map((l) => [l.item, { found: l.found, cond: l.cond, note: l.note ?? "" }])),
  );
  const [error, setError] = useState("");
  const place = places.includes(picked) ? picked : (places[0] ?? "");
  const assets = s.assets.filter((x) => !x.retired && x.where === place);
  const mayVerify = can("count.submit") || can("asset.manage");
  const marked = assets.filter((x) => entries[x.code]?.found !== undefined).length;
  const set = (code: string, patch: Entry) => {
    setEntries({ ...entries, [code]: { ...entries[code], ...patch } });
    setError("");
  };
  /** A draft keeps only conditions the counter set, so it can't overwrite newer ones. */
  const lines = (forDraft = false): CountLine[] =>
    assets.map((x) => {
      const entry = entries[x.code];
      return {
        item: x.code,
        batch: "",
        exp: 1,
        cnt: entry?.found ? 1 : 0,
        found: entry?.found,
        cond: entry?.cond ?? (forDraft ? undefined : x.cond),
        note: entry?.note || undefined,
      };
    });

  if (!places.length) return <Empty title="No equipment registered">Register equipment first, then verify it area by area.</Empty>;

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (marked < assets.length) return setError(`Mark all ${assets.length} assets as found or not found (${marked} done).`);
        if (run(await a.submitAssetCount(place, lines(), { draftId: draft?.id }))) {
          setEntries({});
          onDone();
        }
      }}
    >
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-60">
          <Field label={`${L.space}, ${L.location.toLowerCase()} or area`} htmlFor="count-place">
            <Select
              id="count-place"
              value={place}
              disabled={!!draft}
              onChange={(e) => {
                setPlace(e.target.value);
                setEntries({});
              }}
            >
              {places.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Button
          variant="outline"
          disabled={!mayVerify}
          onClick={() => setEntries(Object.fromEntries(assets.map((x) => [x.code, { ...entries[x.code], found: true }])))}
        >
          Mark all found
        </Button>
      </div>
      {!mayVerify && <Notice>Your role can't verify equipment.</Notice>}
      <div tabIndex={0} className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[720px]">
          <thead className="bg-[#FCFCFD]">
            <tr>
              <Th>Asset</Th>
              <Th>Serial</Th>
              <Th>Found?</Th>
              <Th>Condition now</Th>
              <Th>Note</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {assets.map((x) => {
              const entry = entries[x.code];
              return (
                <tr key={x.code} className={cx(entry?.found === false && "bg-[#FEF3F2]/60")}>
                  <Td>
                    <div className="font-mono text-xs text-muted-foreground">{x.code}</div>
                    <div className="font-medium">{x.name}</div>
                  </Td>
                  <Td className="font-mono text-xs">{x.serial || "—"}</Td>
                  <Td>
                    <div role="group" aria-label={`${x.code} found`} className="inline-flex overflow-hidden rounded-md border border-border">
                      {[true, false].map((found) => (
                        <button
                          key={String(found)}
                          type="button"
                          disabled={!mayVerify}
                          aria-pressed={entry?.found === found}
                          onClick={() => set(x.code, { found })}
                          className={cx(
                            "h-8 whitespace-nowrap px-3 text-xs font-medium",
                            entry?.found === found
                              ? found
                                ? "bg-[#ECFDF3] text-[#067647]"
                                : "bg-[#FEF3F2] text-[#B42318]"
                              : "bg-white text-muted-foreground hover:bg-secondary",
                          )}
                        >
                          {found ? "Found" : "Not found"}
                        </button>
                      ))}
                    </div>
                  </Td>
                  <Td>
                    <Select
                      aria-label={`${x.code} condition`}
                      disabled={!mayVerify || entry?.found === false}
                      value={entry?.cond ?? x.cond}
                      onChange={(e) => set(x.code, { cond: e.target.value })}
                      className="h-8 !w-36 text-xs"
                    >
                      {["Working", "Not working", "Damaged"].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </Select>
                  </Td>
                  <Td>
                    <Input
                      aria-label={`${x.code} note`}
                      disabled={!mayVerify}
                      value={entry?.note ?? ""}
                      onChange={(e) => set(x.code, { note: e.target.value })}
                      className="h-8 min-w-[160px] text-xs"
                      placeholder={entry?.found === false ? "Where was it last seen?" : "Optional"}
                    />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Assets not found become “missing” issues for follow-up; they stay on the register until someone resolves or retires them. Condition changes are written
        to each asset's history.
      </p>
      <FormError>{error}</FormError>
      <SheetFooter
        disabled={!mayVerify || !assets.length}
        submitLabel="Submit verification"
        onDraft={async () => {
          if (run(await a.saveCountDraft("asset", place, lines(true), false, draft?.id))) onDone();
        }}
      />
    </form>
  );
}
