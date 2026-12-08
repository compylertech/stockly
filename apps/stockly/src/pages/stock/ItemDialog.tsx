import { useState } from "react";
import { Button, Checkbox, Dialog, Field, FormError, Input, Select } from "../../components/ui";
import { type Item } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { server, type PosItem } from "../../server/api";

/** Add or edit a catalogue item. SKU and expiry tracking are fixed once created; the unit can change (see updateItem for which). */
export function ItemDialog({ item, pos, onClose }: { item?: Item; /** The till's list of stock items; null when this person can't see it. */ pos?: PosItem[] | null; onClose: () => void }) {
  const { s, a, toast } = useWs();
  const [form, setForm] = useState({
    name: item?.name ?? "",
    sku: item?.sku ?? "",
    unit: item?.unit ?? s.cfg.units[0],
    dept: item?.dept ?? s.cfg.departments[0],
    home: item?.home ?? s.cfg.locations[0].id,
    cost: String(item?.cost ?? 0),
    reorder: String(item?.reorder ?? 0),
    exp: item?.exp ?? false,
  });
  // Whether the till sells it, and at what price. Offered only to people who manage the till.
  const current = item ? pos?.find((p) => p.itemId === item.id) : undefined;
  const [sell, setSell] = useState(!!current?.selling);
  const [price, setPrice] = useState(current?.price != null ? String(current.price) : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };

  return (
    <Dialog open onClose={onClose} title={item ? `Edit ${item.name}` : "Add item"}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          const { name, dept, home, unit } = form;
          const amount = Math.round((+price || 0) * 100) / 100;
          if (pos && sell && !(amount > 0)) return setBusy(false), setError("Give it a price to sell it at the POS.");
          const numbers = { reorder: Math.max(0, +form.reorder || 0), cost: Math.max(0, +form.cost || 0) };
          // The demo answers at once; the server's answer is waited for.
          const result = await (item ? a.updateItem(item.id, { name, dept, home, ...(unit !== item.unit && { unit }), ...numbers }) : a.addItem({ ...form, ...numbers }));
          setBusy(false);
          if (!result.ok) return setError(result.msg);
          // The item is saved; now whether the till sells it. A new item is found again by its SKU.
          const changed = !!pos && (item ? sell !== !!current?.selling || (sell && amount !== (current?.price ?? 0)) : sell);
          if (changed) {
            try {
              const id = item?.id ?? (await server.posItems()).find((p) => p.sku.toUpperCase() === form.sku.trim().toUpperCase())?.itemId;
              if (!id) throw new Error("It wasn't found in the till's list yet.");
              await server.setPos(id, sell, sell ? amount : (current?.price ?? null));
            } catch (e) {
              return setError(`Saved, but the POS setting wasn't: ${(e as Error).message}`);
            }
          }
          toast(result.msg);
          onClose();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_140px_110px]">
          <Field label="Name" htmlFor="item-name">
            <Input id="item-name" value={form.name} onChange={(e) => set({ name: e.target.value })} required />
          </Field>
          <Field label="SKU" htmlFor="item-sku">
            <Input id="item-sku" value={form.sku} disabled={!!item} onChange={(e) => set({ sku: e.target.value })} required placeholder="ABC-123" />
          </Field>
          <Field label="Unit" htmlFor="item-unit">
            <Select id="item-unit" value={form.unit} onChange={(e) => set({ unit: e.target.value })}>
              {s.cfg.units.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Owned by" htmlFor="item-dept">
            <Select id="item-dept" value={form.dept} onChange={(e) => set({ dept: e.target.value })}>
              {s.cfg.departments.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </Field>
          <Field label="Kept in" htmlFor="item-home">
            <Select id="item-home" value={form.home} onChange={(e) => set({ home: e.target.value })}>
              {s.cfg.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={`Unit cost (${s.cfg.currency})`} htmlFor="item-cost">
            <Input id="item-cost" type="number" min="0" step="0.01" value={form.cost} onChange={(e) => set({ cost: e.target.value })} />
          </Field>
          <Field label="Reorder at" htmlFor="item-reorder">
            <Input id="item-reorder" type="number" min="0" step="0.001" value={form.reorder} onChange={(e) => set({ reorder: e.target.value })} />
          </Field>
        </div>
        {/* The server doesn't keep batches or expiry dates through these screens yet. */}
        {!s.cfg.remote && (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={form.exp} disabled={!!item} onChange={(e) => set({ exp: e.target.checked })} />
            Track expiry dates
          </label>
        )}
        {pos && (
          <fieldset className="rounded-lg border border-border p-3">
            <legend className="px-1 text-sm font-medium">At the POS</legend>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={sell} onChange={(e) => (setSell(e.target.checked), setError(""))} />
                Sell at the POS
              </label>
              {sell && (
                <Field label={`Price (${s.cfg.currency})`} htmlFor="item-pos-price">
                  <Input id="item-pos-price" type="number" min="0" step="0.01" className="w-32" value={price} onChange={(e) => (setPrice(e.target.value), setError(""))} />
                </Field>
              )}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Off, it is stock only and the till never shows it. One sale takes one {form.unit} out of stock.</p>
          </fieldset>
        )}
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {item ? "Save changes" : "Add item"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
