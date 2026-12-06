import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Dialog, Field, FormError, Input, Notice, Select } from "../../components/ui";
import { itemById, money, type Recipe, unitCost } from "../../lib/domain";
import { useWs } from "../../lib/store";

const COLUMNS = "grid grid-cols-[minmax(0,1fr)_130px_36px] gap-2";

export function RecipeDialog({ kind, recipe, onClose }: { kind: Recipe["kind"]; recipe?: Recipe; onClose: () => void }) {
  const { s, a, toast, L } = useWs();
  const menu = kind === "menu";
  const [form, setForm] = useState({ name: recipe?.name ?? "", dept: recipe?.dept ?? s.cfg.departments[0], output: recipe?.output ?? "" });
  const [lines, setLines] = useState(recipe ? recipe.lines.map((l) => ({ item: l.item, qty: String(l.qty) })) : [{ item: "", qty: "" }]);
  const [error, setError] = useState("");
  const set = (index: number, patch: Partial<(typeof lines)[number]>) => {
    setLines(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)));
    setError("");
  };
  const cost = lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * unitCost(s, l.item), 0);
  const noun = menu ? "ingredient" : "component";

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={recipe ? `Edit ${recipe.name}` : menu ? "New recipe" : "New kit"}
      description={
        recipe?.active
          ? `Saving changes pauses this ${menu ? "recipe" : "kit"} until a reviewer re-tests and activates it.`
          : menu
            ? "List the ingredients for one portion, in each ingredient's own unit."
            : "Choose the item this kit becomes, then list what goes into one kit."
      }
    >
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await a.saveRecipe({ id: recipe?.id, kind, ...form, lines: lines.map((l) => ({ item: l.item, qty: Number(l.qty) })) });
          if (!result.ok) return setError(result.msg);
          toast(result.msg);
          onClose();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Field label="Name" htmlFor="recipe-name">
              <Input
                id="recipe-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={menu ? "Jollof rice (plate)" : "Welcome amenity kit"}
                required
              />
            </Field>
          </div>
          <Field label={L.department} htmlFor="recipe-dept">
            <Select id="recipe-dept" value={form.dept} onChange={(e) => setForm({ ...form, dept: e.target.value })}>
              {s.cfg.departments.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </Field>
        </div>
        {!menu && (
          <Field label="Output item" htmlFor="recipe-output" hint="Add the kit to the catalogue first if it isn't there">
            <Select id="recipe-output" value={form.output} onChange={(e) => setForm({ ...form, output: e.target.value })}>
              <option value="">Choose a catalogue item</option>
              {s.items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="space-y-2">
          <div className={`${COLUMNS} text-xs font-medium text-secondary-foreground`}>
            <span>{menu ? "Ingredient" : "Component"}</span>
            <span className="text-right">Quantity per 1</span>
            <span />
          </div>
          {lines.map((line, i) => (
            <div key={i} className={COLUMNS}>
              <Select aria-label={`Component ${i + 1}`} value={line.item} onChange={(e) => set(i, { item: e.target.value })}>
                <option value="">Choose an item</option>
                {s.items
                  .filter((x) => x.id !== form.output)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </Select>
              <div className="relative">
                <Input
                  aria-label={`Quantity ${i + 1}`}
                  type="number"
                  min="0"
                  step="0.001"
                  value={line.qty}
                  onChange={(e) => set(i, { qty: e.target.value })}
                  className="pr-14 text-right"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  {itemById(s, line.item)?.unit}
                </span>
              </div>
              <button
                type="button"
                aria-label={`Remove component ${i + 1}`}
                disabled={lines.length === 1}
                onClick={() => setLines(lines.filter((_, at) => at !== i))}
                className="flex h-10 items-center justify-center rounded-md text-muted-foreground hover:bg-[#FEF3F2] hover:text-danger disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button size="sm" variant="outline" onClick={() => setLines([...lines, { item: "", qty: "" }])}>
              <Plus className="h-3.5 w-3.5" /> Add {noun}
            </Button>
            <span className="text-sm text-muted-foreground">
              Cost per 1: <span className="font-medium text-foreground">{money(cost)}</span>
            </span>
          </div>
        </div>
        {!s.items.length && <Notice tone="warning">Add items to the {L.consumables.toLowerCase()} catalogue first.</Notice>}
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{menu ? "Save recipe" : "Save kit"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
