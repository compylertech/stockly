import { useState } from "react";
import { Button, Field, Notice, Select } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { statesLinked } from "../../lib/domain";
import { useWs } from "../../lib/store";

/**
 * Each state a piece can be in is a place in the stock records. When pieces move between states in different places, the stock
 * ledger records the move too, so the two never disagree. Nothing is followed until every state has a place.
 */
export function StateStores() {
  const { s, a, can, L } = useWs();
  const run = useRun();
  const placed = s.cfg.reusableStates.filter((x) => !x.writeOff);
  const [picked, setPicked] = useState<Record<string, string>>(() => Object.fromEntries(placed.map((x) => [x.key, x.store ?? ""])));
  const linked = statesLinked(s);
  const mayLink = can("settings.manage");
  const changed = placed.some((x) => (x.store ?? "") !== (picked[x.key] ?? ""));
  const complete = placed.every((x) => picked[x.key]);

  if (!placed.length || (linked && !mayLink)) return null;
  if (!mayLink) return <Notice>Following {L.reusable.toLowerCase()} by state isn't set up yet. An administrator links each state to a store.</Notice>;
  return (
    <section aria-label="Where each state is kept" className="card-elevated p-6">
      <h3 className="font-display text-xl leading-none">Where each state is kept</h3>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Each state is a store in the stock records. Moving pieces from one state to another in a different store is posted to the stock ledger, so the ledger always shows the
        state each piece was in. Pieces written off leave stock.{" "}
        {linked ? "Once an item is tracked, these can't be changed." : `Link every state, then switch on “Track as ${L.reusable.toLowerCase()}” on an item.`}
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {placed.map((x) => (
          <Field key={x.key} label={x.key} htmlFor={`state-store-${x.key}`}>
            <Select id={`state-store-${x.key}`} value={picked[x.key] ?? ""} onChange={(e) => setPicked((p) => ({ ...p, [x.key]: e.target.value }))}>
              <option value="">Choose a store</option>
              {s.cfg.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
        ))}
      </div>
      <div className="mt-4 flex justify-end">
        <Button disabled={!changed || !complete} onClick={async () => run(await a.linkReusableStates(placed.map((x) => ({ key: x.key, store: picked[x.key] }))))}>
          Save places
        </Button>
      </div>
    </section>
  );
}
