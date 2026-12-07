import { useEffect, useState } from "react";
import { PosError, pos, type Floor } from "./api";
import { Modal } from "./Modal";

/** Choose a free table. Used to put a held sale on one and to move a party. */
export function PickTable({ title, description, onPick, onClose }: { title: string; description: string; onPick: (tableId: string) => Promise<void>; onClose: () => void }) {
  const [floor, setFloor] = useState<Floor | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => void pos.floor().then(setFloor).catch((e: PosError) => setError(e.message)), []);
  const free = (floor?.areas ?? []).map((a) => ({ ...a, tables: a.tables.filter((t) => t.status === "FREE") })).filter((a) => a.tables.length);
  return (
    <Modal
      title={title}
      description={description}
      onClose={onClose}
      actions={
        <button type="button" onClick={onClose} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
          Cancel
        </button>
      }
    >
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {floor && !free.length && <p className="text-sm text-muted-foreground">No table is free.</p>}
      <div className="space-y-4">
        {free.map((a) => (
          <section key={a.id} aria-label={a.name}>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{a.name}</h3>
            <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {a.tables.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Table ${t.label}`}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onPick(t.id);
                      } catch (e) {
                        setError((e as PosError).message);
                        setBusy(false);
                      }
                    }}
                    className="flex h-16 w-full flex-col items-center justify-center rounded-xl border border-border bg-white hover:border-primary"
                  >
                    <span className="font-display text-lg font-semibold">{t.label}</span>
                    <span className="text-xs text-muted-foreground">{t.seats} seats</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}
