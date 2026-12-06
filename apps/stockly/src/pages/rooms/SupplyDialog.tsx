import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Dialog, Field, FormError, Input, Select } from "../../components/ui";
import { balances, fq, isKit, money, onHand, supplyItems, unitCost, type Space } from "../../lib/domain";
import { useWs } from "../../lib/store";

/** Record what was placed in a space. Stock leaves its store and is booked to the space. */
export function SupplyDialog({ space, onClose }: { space: Space; onClose: () => void }) {
  const { L } = useWs();
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Supply ${space.name}`}
      description={`Record what you placed in this ${L.space.toLowerCase()}. Stock leaves its store and is booked to ${space.name}.`}
    >
      <SupplyForm space={space} onClose={onClose} />
    </Dialog>
  );
}

function SupplyForm({ space, onClose }: { space: Space; onClose: () => void }) {
  const { s, me, a, toast } = useWs();
  const map = balances(s);
  // Kits first, then the rest by name.
  const options = supplyItems(s, me)
    .filter((i) => onHand(s, i.id, map) > 0)
    .sort((x, y) => Number(isKit(s, y.id)) - Number(isKit(s, x.id)) || x.name.localeCompare(y.name));
  const [lines, setLines] = useState([{ item: options[0]?.id ?? "", qty: "1" }]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const set = (index: number, patch: Partial<(typeof lines)[number]>) => {
    setLines(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)));
    setError("");
  };
  const cost = lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * unitCost(s, l.item), 0);
  const unused = options.find((i) => !lines.some((l) => l.item === i.id));

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const result = await a.supplyRoom(
          space.id,
          lines.map((l) => ({ item: l.item, qty: Number(l.qty) })),
          note,
        );
        if (!result.ok) return setError(result.msg);
        toast(result.msg);
        onClose();
      }}
    >
      {options.length ? (
        <div className="space-y-3">
          {lines.map((line, i) => {
            const item = s.items.find((x) => x.id === line.item);
            return (
              <div key={i}>
                {i === 0 && (
                  <div className="mb-1.5 flex gap-2 text-xs font-medium text-secondary-foreground" aria-hidden>
                    <span className="flex-1">Item</span>
                    <span className={lines.length > 1 ? "w-36" : "w-24"}>Qty</span>
                  </div>
                )}
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <Select aria-label={i ? `Item ${i + 1}` : "Item"} value={line.item} onChange={(e) => set(i, { item: e.target.value })}>
                      {options.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                          {isKit(s, o.id) ? " (kit)" : ""}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Input
                    aria-label={i ? `Qty ${i + 1}` : "Qty"}
                    type="number"
                    min="0"
                    step="any"
                    value={line.qty}
                    onChange={(e) => set(i, { qty: e.target.value })}
                    className="!w-24"
                  />
                  {lines.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove line ${i + 1}`}
                      onClick={() => setLines(lines.filter((_, at) => at !== i))}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {item && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {fq(onHand(s, item.id, map))} {item.unit} in stock · {money(unitCost(s, item.id))} each{isKit(s, item.id) ? " · assembled kit" : ""}
                  </p>
                )}
              </div>
            );
          })}
          {unused && (
            <button
              type="button"
              onClick={() => setLines([...lines, { item: unused.id, qty: "1" }])}
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              <Plus className="h-4 w-4" /> Add item
            </button>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Nothing is in stock to supply.</p>
      )}
      <Field label="Note" htmlFor="supply-note">
        <Input id="supply-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional, e.g. after checkout" />
      </Field>
      <FormError>{error}</FormError>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">Cost {money(cost)}</span>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!options.length}>
            Record supply
          </Button>
        </div>
      </div>
    </form>
  );
}
