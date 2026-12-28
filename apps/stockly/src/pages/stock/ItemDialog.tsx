import { useState } from "react";
import { Button, Checkbox, Dialog, Field, FormError, Input, Select } from "../../components/ui";
import { statesLinked, type Item } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { server, type PosItem } from "../../server/api";

/** Add or edit a catalogue item. SKU and expiry tracking are fixed once created; the unit can change (see updateItem for which). */
export function ItemDialog({ item, pos, onClose }: { item?: Item; /** The till's list of stock items; null when this person can't see it. */ pos?: PosItem[] | null; onClose: () => void }) {
  const { s, a, toast, L } = useWs();
  const [form, setForm] = useState({
    name: item?.name ?? "",
    sku: item?.sku ?? "",
    // A new item starts with nothing chosen, so each of these is a decision and not a default that slips through.
    unit: item?.unit ?? "",
    dept: item?.dept ?? "",
    home: item?.home ?? "",
    cost: item ? String(item.cost) : "",
    reorder: item ? String(item.reorder) : "",
    exp: item?.exp ?? false,
    track: item?.track ?? false,
    size: item?.size ?? "",
  });
  // Following an item's state (clean, in rooms, in the wash…) needs the server's linen states, each tied to a store.
  const mayTrack = !!s.cfg.remote && s.cfg.modules.reusables;
  const linked = statesLinked(s);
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
    <Dialog open onClose={onClose} title={item ? `Edit ${item.name}` : "Add stock item"} wide>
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
          const result = await (item ? a.updateItem(item.id, { name, dept, home, track: form.track, size: form.track ? form.size.trim() : "", ...(unit !== item.unit && { unit }), ...numbers }) : a.addItem({ ...form, size: form.track ? form.size.trim() : "", ...numbers }));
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
        <SectionHead>Item details</SectionHead>
        <Field label="Item name" htmlFor="item-name">
          <Input id="item-name" value={form.name} onChange={(e) => set({ name: e.target.value })} required placeholder="e.g. Laundry detergent" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="SKU" htmlFor="item-sku">
            <Input id="item-sku" value={form.sku} disabled={!!item} onChange={(e) => set({ sku: e.target.value })} required placeholder="e.g. LAU-DET" />
          </Field>
          <Field label="Stock unit" htmlFor="item-unit">
            <Select id="item-unit" value={form.unit} onChange={(e) => set({ unit: e.target.value })} required>
              <option value="">Select unit</option>
              {s.cfg.units.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </Select>
          </Field>
          <Field label="Owned by" htmlFor="item-dept">
            <Select id="item-dept" value={form.dept} onChange={(e) => set({ dept: e.target.value })} required>
              <option value="">Select department</option>
              {s.cfg.departments.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </Field>
          <Field label="Storage location" htmlFor="item-home">
            <Select id="item-home" value={form.home} onChange={(e) => set({ home: e.target.value })} required>
              <option value="">Select store</option>
              {s.cfg.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <SectionHead>Cost and reorder level</SectionHead>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Cost per stock unit" htmlFor="item-cost">
            <div className="flex items-stretch overflow-hidden rounded-lg border border-border bg-white focus-within:ring-2 focus-within:ring-ring">
              <span className="flex items-center border-r border-border px-3 text-sm text-muted-foreground">{s.cfg.currency}</span>
              <input id="item-cost" type="number" min="0" step="0.01" placeholder="0.00" className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none" value={form.cost} onChange={(e) => set({ cost: e.target.value })} />
            </div>
          </Field>
          <Field label="Reorder level" htmlFor="item-reorder" hint="Alert at or below this quantity.">
            <Input id="item-reorder" type="number" min="0" step="0.001" placeholder="0" value={form.reorder} onChange={(e) => set({ reorder: e.target.value })} />
          </Field>
        </div>
        {/* The server doesn't keep batches or expiry dates through these screens yet. */}
        {!s.cfg.remote && (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={form.exp} disabled={!!item} onChange={(e) => set({ exp: e.target.checked })} />
            Track expiry dates
          </label>
        )}
        {mayTrack && (
          <div className="rounded-lg border border-border p-4">
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <span>
                <span className="block text-base font-medium">Track as {L.reusable.toLowerCase()}</span>
                <span className="block text-sm text-muted-foreground">
                  {linked || form.track
                    ? `Follow the state of each piece (${s.cfg.reusableStates
                        .slice(0, 3)
                        .map((x) => x.key.toLowerCase())
                        .join(", ")}…) on the ${L.reusableNav} page. New pieces are received here, then moved between states there.`
                    : `Link each state to a store first, on the ${L.reusableNav} page.`}
                </span>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-label={`Track as ${L.reusable.toLowerCase()}`}
                checked={form.track}
                disabled={!linked && !form.track}
                onChange={(e) => set({ track: e.target.checked })}
                className="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-gray-300 transition-colors before:absolute before:left-0.5 before:top-0.5 before:h-6 before:w-6 before:rounded-full before:bg-white before:shadow before:transition-transform before:content-[''] checked:bg-primary checked:before:translate-x-5 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </label>
            {form.track && (
              <div className="mt-3 max-w-xs">
                <Field label="Size (optional)" htmlFor="item-size" hint="Each size is its own stock item, e.g. King or Queen. Items with the same name are grouped.">
                  <Input id="item-size" maxLength={60} value={form.size} onChange={(e) => set({ size: e.target.value })} placeholder="e.g. King" />
                </Field>
              </div>
            )}
          </div>
        )}
        {pos && (
          <div className="rounded-lg border border-border p-4">
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <span>
                <span className="block text-base font-medium">Sell at POS</span>
                <span className="block text-sm text-muted-foreground">Turn on to make this item available at the till. One sale takes one {form.unit || "stock unit"} out of stock.</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-label="Sell at POS"
                checked={sell}
                onChange={(e) => (setSell(e.target.checked), setError(""))}
                className="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-gray-300 transition-colors before:absolute before:left-0.5 before:top-0.5 before:h-6 before:w-6 before:rounded-full before:bg-white before:shadow before:transition-transform before:content-[''] checked:bg-primary checked:before:translate-x-5"
              />
            </label>
            {sell && (
              <div className="mt-3 w-40">
                <Field label={`Price (${s.cfg.currency})`} htmlFor="item-pos-price">
                  <Input id="item-pos-price" type="number" min="0" step="0.01" value={price} onChange={(e) => (setPrice(e.target.value), setError(""))} />
                </Field>
              </div>
            )}
          </div>
        )}
        <FormError>{error}</FormError>
        <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
          <p className="text-sm text-muted-foreground">{item ? "" : "Record opening stock after adding the item."}</p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {item ? "Save changes" : "Add stock item"}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}

/** A section's name in the form, with a rule running on from it. */
function SectionHead({ children }: { children: string }) {
  return (
    <div className="flex items-center gap-4 pt-2">
      <h3 className="font-display text-lg text-primary">{children}</h3>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}
