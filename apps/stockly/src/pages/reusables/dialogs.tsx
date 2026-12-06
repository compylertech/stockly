import { Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, Dialog, Field, FormError, Input, Notice, Select } from "../../components/ui";
import { type Result } from "../../lib/actions";
import { homeState, reusablePositions, writeOffState, type RType, type WorkspaceState } from "../../lib/domain";
import { useWs } from "../../lib/store";

const sizesOf = (s: WorkspaceState, typeId: string) => s.ritems.filter((r) => r.type === typeId);

/** A form in a dialog that closes when its action succeeds and shows why when it doesn't. */
function ActionDialog({
  title,
  description,
  submitLabel,
  run,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  submitLabel: string;
  run: () => Result | Promise<Result>;
  onClose: () => void;
  children: ReactNode;
}) {
  const { toast } = useWs();
  const [error, setError] = useState("");
  return (
    <Dialog open onClose={onClose} title={title} description={description}>
      <form
        className="space-y-4"
        onChange={() => setError("")}
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await run();
          if (!result.ok) return setError(result.msg);
          toast(result.msg);
          onClose();
        }}
      >
        {children}
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{submitLabel}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function SizePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { s } = useWs();
  const picked = s.ritems.find((r) => r.id === value) ?? s.ritems[0];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Type" htmlFor="pick-type">
        <Select id="pick-type" value={picked.type} onChange={(e) => onChange(sizesOf(s, e.target.value)[0].id)}>
          {s.rtypes
            .filter((t) => sizesOf(s, t.id).length)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </Select>
      </Field>
      <Field label="Size" htmlFor="pick-size">
        <Select id="pick-size" value={picked.id} onChange={(e) => onChange(e.target.value)}>
          {sizesOf(s, picked.type).map((r) => (
            <option key={r.id} value={r.id}>
              {r.size}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}

export function MoveReusableDialog({ itemId, onClose }: { itemId?: string; onClose: () => void }) {
  const { s, a, L } = useWs();
  const [form, setForm] = useState({
    item: itemId ?? s.ritems[0].id,
    from: homeState(s),
    to: s.cfg.reusableStates.find((x) => x.key !== homeState(s))!.key,
    qty: "",
    ref: "",
    reason: "",
  });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const lost = writeOffState(s);
  const here = reusablePositions(s)[form.item][form.from] ?? 0;
  const needsReason = form.to === lost || /damag|repair/i.test(form.to);

  return (
    <ActionDialog
      title={`Move ${L.reusable.toLowerCase()}`}
      description="Record where pieces went. Total ownership doesn't change."
      submitLabel={form.to === lost ? "Send for approval" : "Record movement"}
      onClose={onClose}
      run={() => a.moveReusable(form.item, form.from, form.to, Number(form.qty), form.ref.trim(), form.reason.trim())}
    >
      <SizePicker value={form.item} onChange={(item) => set({ item })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="From" htmlFor="move-from" hint={`${here} pieces here`}>
          <Select id="move-from" value={form.from} onChange={(e) => set({ from: e.target.value })}>
            {s.cfg.reusableStates
              .filter((x) => !x.writeOff)
              .map((x) => (
                <option key={x.key}>{x.key}</option>
              ))}
          </Select>
        </Field>
        <Field label="To" htmlFor="move-to">
          <Select id="move-to" value={form.to} onChange={(e) => set({ to: e.target.value })}>
            {s.cfg.reusableStates.map((x) => (
              <option key={x.key}>{x.key}</option>
            ))}
          </Select>
        </Field>
        <Field label="Pieces" htmlFor="move-qty">
          <Input id="move-qty" type="number" min="1" step="1" inputMode="numeric" required value={form.qty} onChange={(e) => set({ qty: e.target.value })} />
        </Field>
        <Field label="Reference" htmlFor="move-ref">
          <Input id="move-ref" value={form.ref} onChange={(e) => set({ ref: e.target.value })} placeholder={s.cfg.spaces[0]?.name ?? "Reference"} />
        </Field>
      </div>
      <Field label={needsReason ? "Reason (required)" : "Remarks"} htmlFor="move-reason">
        <Input id="move-reason" value={form.reason} onChange={(e) => set({ reason: e.target.value })} />
      </Field>
      {form.to === lost && <Notice>A write-off needs an independent reviewer. Pieces stay where they are until it's approved.</Notice>}
    </ActionDialog>
  );
}

export function ReceiveReusableDialog({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const { s, a } = useWs();
  const [item, setItem] = useState(itemId);
  const [qty, setQty] = useState("");
  return (
    <ActionDialog
      title="New pieces received"
      description={`Purchases are the only thing that increase ownership. They go into ${homeState(s).toLowerCase()}.`}
      submitLabel="Receive"
      onClose={onClose}
      run={() => a.receiveReusable(item, Number(qty))}
    >
      <SizePicker value={item} onChange={setItem} />
      <Field label="Pieces received" htmlFor="receive-qty">
        <Input id="receive-qty" type="number" min="1" step="1" required value={qty} onChange={(e) => setQty(e.target.value)} />
      </Field>
    </ActionDialog>
  );
}

const SIZE_COLUMNS = "grid grid-cols-[minmax(0,1fr)_120px_36px] gap-2";

export function NewTypeDialog({ onClose }: { onClose: () => void }) {
  const { s, a, L } = useWs();
  const [name, setName] = useState("");
  const [sizes, setSizes] = useState([{ size: "", opening: "" }]);
  const set = (index: number, patch: Partial<(typeof sizes)[number]>) => setSizes(sizes.map((x, i) => (i === index ? { ...x, ...patch } : x)));
  return (
    <ActionDialog
      title={`New ${L.reusable.toLowerCase()} type`}
      description={`Add the type once, with every size you stock. Opening counts go into ${homeState(s).toLowerCase()}.`}
      submitLabel="Create type"
      onClose={onClose}
      run={() =>
        a.addReusableType(
          name,
          sizes.filter((x) => x.size.trim() || x.opening).map((x) => ({ size: x.size, opening: Number(x.opening || 0) })),
        )
      }
    >
      <Field label="Type name" htmlFor="type-name">
        <Input id="type-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Bath towel" required />
      </Field>
      <div className="space-y-2">
        <div className={`${SIZE_COLUMNS} text-xs font-medium text-secondary-foreground`}>
          <span>Size</span>
          <span className="text-right">Opening count</span>
          <span />
        </div>
        {sizes.map((x, i) => (
          <div key={i} className={SIZE_COLUMNS}>
            <Input
              aria-label={`Size ${i + 1}`}
              value={x.size}
              onChange={(e) => set(i, { size: e.target.value })}
              placeholder={["Large", "Medium", "Small"][i] ?? "Size"}
            />
            <Input
              aria-label={`Opening count ${i + 1}`}
              type="number"
              min="0"
              step="1"
              value={x.opening}
              onChange={(e) => set(i, { opening: e.target.value })}
              className="text-right"
              placeholder="0"
            />
            <button
              type="button"
              aria-label={`Remove size ${i + 1}`}
              disabled={sizes.length === 1}
              onClick={() => setSizes(sizes.filter((_, at) => at !== i))}
              className="flex h-10 items-center justify-center rounded-md text-muted-foreground hover:bg-[#FEF3F2] hover:text-danger disabled:opacity-30"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => setSizes([...sizes, { size: "", opening: "" }])}>
          <Plus className="h-3.5 w-3.5" /> Add another size
        </Button>
      </div>
    </ActionDialog>
  );
}

export function AddSizeDialog({ type, onClose }: { type: RType; onClose: () => void }) {
  const { s, a } = useWs();
  const [size, setSize] = useState("");
  const [opening, setOpening] = useState("");
  return (
    <ActionDialog
      title={`Add a size to ${type.name}`}
      description={`Existing sizes: ${
        sizesOf(s, type.id)
          .map((r) => r.size)
          .join(", ") || "none"
      }.`}
      submitLabel="Add size"
      onClose={onClose}
      run={() => a.addVariant(type.id, size, Number(opening || 0))}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Size" htmlFor="add-size">
          <Input id="add-size" value={size} onChange={(e) => setSize(e.target.value)} placeholder="Medium" required />
        </Field>
        <Field label="Opening count" htmlFor="add-opening">
          <Input id="add-opening" type="number" min="0" step="1" value={opening} onChange={(e) => setOpening(e.target.value)} placeholder="0" />
        </Field>
      </div>
    </ActionDialog>
  );
}

export function RenameTypeDialog({ type, onClose }: { type: RType; onClose: () => void }) {
  const { a } = useWs();
  const [name, setName] = useState(type.name);
  return (
    <ActionDialog title={`Rename ${type.name}`} submitLabel="Save" onClose={onClose} run={() => a.renameReusableType(type.id, name)}>
      <Field label="Type name" htmlFor="rename-type">
        <Input id="rename-type" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
    </ActionDialog>
  );
}
