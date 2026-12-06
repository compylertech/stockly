import { useState } from "react";
import { Button, Dialog, Field, FormError, Input, Select } from "../../components/ui";
import { equipmentPlaces, fdt, nextAssetCode, userName, type Asset } from "../../lib/domain";
import { useWs } from "../../lib/store";

export const CONDITIONS = ["Working", "Not working", "Damaged"];
const REASONS = ["Beyond economical repair", "Disposed", "Sold", "Stolen or lost", "Donated"];
const OTHER = "__other";

function History({ asset }: { asset: Asset }) {
  const { s } = useWs();
  return (
    <div>
      <div className="eyebrow mb-2">History</div>
      <ul tabIndex={0} className="max-h-40 space-y-1.5 overflow-y-auto text-xs text-muted-foreground">
        {[...asset.hist].reverse().map((h, i) => (
          <li key={i}>
            {fdt(h.ts)} · {userName(s, h.by)} · {h.note}
          </li>
        ))}
        {!asset.hist.length && <li>No changes yet.</li>}
      </ul>
    </div>
  );
}

/** Register new equipment, or view and edit its identification and purchase details. */
export function AssetDialog({ asset, onClose }: { asset?: Asset; onClose: () => void }) {
  const { s, a, can, toast } = useWs();
  const places = equipmentPlaces(s);
  const readOnly = !can("asset.manage") || !!asset?.retired;
  const [form, setForm] = useState({
    name: asset?.name ?? "",
    category: asset?.category ?? s.cfg.assetCategories[0] ?? "",
    model: asset?.model ?? "",
    where: asset?.where ?? places[0] ?? "",
    purchased: asset?.purchased ?? "",
    cost: asset?.cost != null ? String(asset.cost) : "",
    cond: asset?.cond ?? "Working",
    serial: asset?.serial ?? "",
    inst: asset?.inst ?? true,
  });
  const [error, setError] = useState("");
  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };
  const code = asset?.code ?? nextAssetCode(s, form.category);

  const save = async () => {
    const details = {
      name: form.name.trim(),
      category: form.category,
      serial: form.serial.trim(),
      model: form.model.trim() || undefined,
      purchased: form.purchased || undefined,
      cost: form.cost === "" ? undefined : Number(form.cost),
    };
    if (asset && !details.name) return setError("Name can't be empty.");
    const result = await (asset
      ? a.editAssetDetails(asset.code, details)
      : a.registerAsset({ ...details, code, where: form.where, cond: form.cond, inst: form.inst }));
    if (!result.ok) return setError(result.msg);
    toast(result.msg);
    onClose();
  };

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={asset ? `${asset.code} details` : "Register equipment"}
      description={asset ? (readOnly ? undefined : "Use Update for condition, installation and place.") : `The asset code is generated: ${code}.`}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="asset-name">
            <Input id="asset-name" value={form.name} onChange={(e) => set({ name: e.target.value })} required />
          </Field>
          <Field label="Category" htmlFor="asset-category">
            <Select id="asset-category" value={form.category} onChange={(e) => set({ category: e.target.value })}>
              {s.cfg.assetCategories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Model" htmlFor="asset-model">
            <Input id="asset-model" value={form.model} onChange={(e) => set({ model: e.target.value })} />
          </Field>
          <Field label="Serial number" htmlFor="asset-serial" hint="Must be unique if given">
            <Input id="asset-serial" value={form.serial} onChange={(e) => set({ serial: e.target.value })} />
          </Field>
          {!asset && (
            <Field label="Place" htmlFor="asset-place">
              <Select id="asset-place" value={form.where} onChange={(e) => set({ where: e.target.value })}>
                {places.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Purchase date" htmlFor="asset-purchased">
            <Input id="asset-purchased" type="date" value={form.purchased} onChange={(e) => set({ purchased: e.target.value })} />
          </Field>
          <Field label={`Cost (${s.cfg.currency})`} htmlFor="asset-cost">
            <Input id="asset-cost" type="number" min="0" step="0.01" value={form.cost} onChange={(e) => set({ cost: e.target.value })} />
          </Field>
          {!asset && (
            <>
              <Field label="Condition" htmlFor="asset-cond">
                <Select id="asset-cond" value={form.cond} onChange={(e) => set({ cond: e.target.value })}>
                  {CONDITIONS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Installation" htmlFor="asset-inst">
                <Select id="asset-inst" value={form.inst ? "yes" : "no"} onChange={(e) => set({ inst: e.target.value === "yes" })}>
                  <option value="yes">Installed</option>
                  <option value="no">Not installed</option>
                </Select>
              </Field>
            </>
          )}
        </fieldset>
        {asset && <History asset={asset} />}
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {readOnly ? "Close" : "Cancel"}
          </Button>
          {!readOnly && <Button type="submit">{asset ? "Save details" : "Register"}</Button>}
        </div>
      </form>
    </Dialog>
  );
}

export function UpdateAssetDialog({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const { s, a, toast } = useWs();
  const [form, setForm] = useState({ cond: asset.cond, inst: asset.inst, where: asset.where, note: "" });
  const [error, setError] = useState("");
  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={`${asset.code} · ${asset.name}`}
      description="Condition, installation and place. Every change is kept in the asset's history."
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await a.updateAsset(asset.code, { cond: form.cond, inst: form.inst, where: form.where }, form.note);
          if (!result.ok) return setError(result.msg);
          toast(result.msg);
          onClose();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Condition" htmlFor="update-cond">
            <Select id="update-cond" value={form.cond} onChange={(e) => set({ cond: e.target.value })}>
              {CONDITIONS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Installation" htmlFor="update-inst">
            <Select id="update-inst" value={form.inst ? "yes" : "no"} onChange={(e) => set({ inst: e.target.value === "yes" })}>
              <option value="yes">Installed</option>
              <option value="no">Not installed</option>
            </Select>
          </Field>
          <Field label="Place" htmlFor="update-place">
            <Select id="update-place" value={form.where} onChange={(e) => set({ where: e.target.value })}>
              {[...new Set([...equipmentPlaces(s), asset.where])].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Note" htmlFor="update-note">
          <Input id="update-note" value={form.note} onChange={(e) => set({ note: e.target.value })} placeholder="Wall bracket fitted" />
        </Field>
        <History asset={asset} />
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function RetireAssetDialog({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const { a, toast } = useWs();
  const [choice, setChoice] = useState("");
  const [other, setOther] = useState("");
  const [error, setError] = useState("");
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Retire ${asset.code}?`}
      description={`Someone else must approve. ${asset.name} stays in service until then, and its history is kept for audit.`}
    >
      <form
        className="space-y-4"
        onChange={() => setError("")}
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await a.retireAsset(asset.code, choice === OTHER ? other : choice);
          if (!result.ok) return setError(result.msg);
          toast(result.msg);
          onClose();
        }}
      >
        <Field label="Reason" htmlFor="retire-reason">
          <Select id="retire-reason" value={choice} onChange={(e) => setChoice(e.target.value)}>
            <option value="">Choose a reason</option>
            {REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
            <option value={OTHER}>Other…</option>
          </Select>
        </Field>
        {choice === OTHER && <Input aria-label="Other reason" value={other} onChange={(e) => setOther(e.target.value)} placeholder="Describe the reason" />}
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger">
            Send for approval
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
