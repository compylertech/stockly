import { useMemo, useState } from "react";
import { Button, Dialog, Field, FormError, Input, Select, Td, Th } from "../../components/ui";
import { balances, fefo, fq, itemById, locationName, round3, type Recipe } from "../../lib/domain";
import { useWs } from "../../lib/store";

/** Record sales of a dish, or assemble kits, previewing the batches that will be taken. */
export function UseRecipeDialog({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const { s, a, toast, L } = useWs();
  const menu = recipe.kind === "menu";
  const homes = [...new Set(recipe.lines.map((l) => itemById(s, l.item)?.home))];
  const [form, setForm] = useState({
    qty: "",
    from: homes.length === 1 && homes[0] ? homes[0] : "*",
    to: recipe.output ? (itemById(s, recipe.output)?.home ?? s.cfg.locations[0].id) : "",
    ref: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };
  const map = useMemo(() => balances(s), [s]);
  const count = parseInt(form.qty, 10) || 0;
  const available = (item: string) =>
    round3([...map].filter(([key, q]) => q > 0 && key.startsWith(form.from === "*" ? `${item}|` : `${item}|${form.from}|`)).reduce((sum, [, q]) => sum + q, 0));

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={menu ? `Record sales: ${recipe.name}` : `Assemble: ${recipe.name}`}
      description={
        // The server keeps no batches yet: it takes from each item's own store first.
        s.cfg.remote
          ? menu
            ? "Ingredients leave stock when you record the sale."
            : `Components leave stock and the finished kits are received into the ${L.location.toLowerCase()} you choose.`
          : menu
            ? "Ingredients are deducted soonest expiry first."
            : `Components are taken soonest expiry first and the finished kits are received into the ${L.location.toLowerCase()} you choose.`
      }
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          // The demo answers at once; the server's answer is waited for.
          const result = await a.recordRecipe(recipe.id, count, form.from, form.ref, menu ? undefined : form.to);
          setBusy(false);
          if (!result.ok) return setError(result.msg);
          toast(result.msg);
          onClose();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={menu ? "Portions sold" : "Kits to assemble"} htmlFor="use-qty">
            <Input id="use-qty" type="number" min="1" step="1" value={form.qty} onChange={(e) => set({ qty: e.target.value })} required />
          </Field>
          <Field
            label={menu ? "Sale reference" : "Batch reference (optional)"}
            htmlFor="use-ref"
            hint={menu ? "POS receipt or day batch; can't be used twice" : undefined}
          >
            <Input id="use-ref" value={form.ref} onChange={(e) => set({ ref: e.target.value })} placeholder={menu ? "POS-DAY-1118" : "Auto-numbered"} />
          </Field>
          <Field label="Take from" htmlFor="use-from">
            <Select id="use-from" value={form.from} onChange={(e) => set({ from: e.target.value })}>
              <option value="*">Wherever it's stocked</option>
              {s.cfg.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
          {!menu && (
            <Field label="Put finished kits in" htmlFor="use-to">
              <Select id="use-to" value={form.to} onChange={(e) => set({ to: e.target.value })}>
                {s.cfg.locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
        <div tabIndex={0} className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[460px]">
            <thead className="bg-[#FCFCFD]">
              <tr>
                <Th>{menu ? "Ingredient" : "Component"}</Th>
                <Th right>Needed</Th>
                <Th right>{form.from === "*" ? "In stock" : `At ${locationName(s, form.from)}`}</Th>
                <Th>Will be taken from</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {recipe.lines.map((l) => {
                const item = itemById(s, l.item)!;
                const need = round3(l.qty * count);
                const have = available(l.item);
                const plan = need ? fefo(s, l.item, need, form.from, map) : [];
                return (
                  <tr key={l.item}>
                    <Td>{item.name}</Td>
                    <Td right>
                      {fq(need)} {item.unit}
                    </Td>
                    <Td right className={need > have ? "font-medium text-danger" : "text-muted-foreground"}>
                      {fq(have)} {item.unit}
                    </Td>
                    <Td className="text-xs text-muted-foreground">
                      {!need ? (
                        "—"
                      ) : plan ? (
                        <ul>
                          {plan.map((p) => (
                            <li key={p.loc + p.batch}>
                              {fq(p.qty)} {item.unit} · {locationName(s, p.loc)}
                              {p.batch ? ` · ${p.batch}` : ""}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-danger">Not enough stock</span>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {menu && (
          <p className="text-xs text-muted-foreground">
            Record extra use or waste separately on the {L.consumables} page, so the recipe stays a clean baseline.
          </p>
        )}
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{menu ? "Record sale" : "Assemble"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
