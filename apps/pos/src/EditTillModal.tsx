import { useEffect, useState } from "react";
import { PosError, pos, type Store, type TaxChoice, type Till, type TillTax } from "./api";
import { Modal } from "./Modal";

const field = "mt-1 h-11 w-full rounded-xl border border-border bg-white px-3 text-sm";

/** A till's details: its name, the store it sells from, the tax it charges, and whether it is in use. Only what changed is sent. */
export function EditTillModal({ till, stores, onClose, onSaved }: { till: Till; stores: Store[]; onClose: () => void; onSaved: (message: string) => void }) {
  const [name, setName] = useState(till.name);
  const [storeId, setStoreId] = useState(till.storeId ?? "");
  const [active, setActive] = useState(till.active);
  const [choice, setChoice] = useState<TaxChoice | null>(null);
  const [mine, setMine] = useState<TillTax | null>(null);
  // "" follows the workspace, "NONE" charges no tax, otherwise a group's code.
  const [tax, setTax] = useState<string | null>(null);
  const [first, setFirst] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([pos.taxChoice(), pos.tillTaxes()])
      .then(([c, all]) => {
        const row = all.find((t) => t.tillId === till.id) ?? null;
        const value = row ? (row.own ? (row.group ?? "NONE") : "") : "";
        setChoice(c);
        setMine(row);
        setTax(value);
        setFirst(value);
      })
      .catch(() => (setChoice({ group: null, groups: [] }), setTax(""), setFirst("")));
  }, [till.id]);

  const changed = name.trim() !== till.name || storeId !== (till.storeId ?? "") || active !== till.active || (tax !== null && tax !== first);
  const ready = changed && name.trim() !== "" && !busy && tax !== null;

  async function save() {
    setBusy(true);
    setError("");
    try {
      const details: { name?: string; active?: boolean } = {};
      if (name.trim() !== till.name) details.name = name.trim();
      if (active !== till.active) details.active = active;
      if (Object.keys(details).length) await pos.changeTill(till.id, details);
      if (storeId !== (till.storeId ?? "")) await pos.setTillStore(till.id, storeId || null);
      if (tax !== null && tax !== first) await pos.setTillTax(till.id, tax || null);
      onSaved(`${name.trim()} saved.`);
    } catch (e) {
      setError(e instanceof PosError ? e.message : "That couldn't be saved.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Edit ${till.name}`}
      description="Change what this till is called, which store it sells from, and which tax it charges."
      onClose={onClose}
      dirty={changed}
      status={error ? <span role="alert" className="text-danger">{error}</span> : "Changes go into the audit trail."}
      actions={
        <>
          <button type="button" onClick={onClose} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Cancel
          </button>
          <button type="button" disabled={!ready} onClick={() => void save()} className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
            Save changes
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block text-sm font-medium">
          Name
          <input className={field} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block text-sm font-medium">
          Sells from
          <select className={field} value={storeId} onChange={(e) => setStoreId(e.target.value)}>
            <option value="">Any store</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Tax
          <select className={field} value={tax ?? ""} disabled={tax === null} onChange={(e) => setTax(e.target.value)}>
            <option value="">Follow the workspace{choice?.group ? ` (${choice.groups.find((g) => g.code === choice.group)?.name ?? choice.group})` : " (no tax)"}</option>
            <option value="NONE">No tax</option>
            {(choice?.groups ?? []).map((g) => (
              <option key={g.code} value={g.code}>
                {g.name}
              </option>
            ))}
          </select>
          {mine === null && tax !== null && <span className="mt-1 block text-xs font-normal text-muted-foreground">The workspace's tax groups are set in Stockly under Workspace settings → Tax.</span>}
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-border p-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--primary)]" checked={active} disabled={!!till.openBy && till.active} onChange={(e) => setActive(e.target.checked)} />
          <span>
            <span className="block font-medium">In use</span>
            <span className="block text-xs text-muted-foreground">
              {till.openBy && till.active ? "It has a shift open, so it can't be taken out of use until that is closed." : "A till taken out of use can't be opened, and comes back when this is ticked again. Its past shifts and sales stay."}
            </span>
          </span>
        </label>
      </div>
    </Modal>
  );
}
