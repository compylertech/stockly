import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Input } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { type ListKey } from "../../lib/actions";
import { useWs } from "../../lib/store";

export function PlacesAndLists() {
  const { s, a, can, L } = useWs();
  const run = useRun();
  const disabled = !can("settings.manage");

  const list = (key: ListKey, title: string, hint: string) => (
    <EditableList
      title={title}
      hint={hint}
      disabled={disabled}
      entries={s.cfg[key].map((x) => ({ id: x, label: x }))}
      onAdd={async (value) => run(await a.listAdd(key, value))}
      onRename={async (id, value) => run(await a.listRename(key, id, value))}
      onRemove={async (id) => run(await a.listRemove(key, id))}
    />
  );

  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <EditableList
        title={`Stock ${L.locations.toLowerCase()}`}
        hint="Where stock is kept. A location holding stock can't be removed."
        disabled={disabled}
        entries={s.cfg.locations.map((l) => ({ id: l.id, label: l.name }))}
        onAdd={async (value) => run(await a.addLocation(value))}
        onRename={async (id, value) => run(await a.renameLocation(id, value))}
        onRemove={async (id) => run(await a.removeLocation(id))}
      />
      {list("departments", L.departments, "How catalogue items are grouped. Staff can be limited to their own.")}
      {list("units", "Units of measure", "Units can't be removed while an item uses them.")}
      {list("spaceKinds", `${L.space} types`, `Used when adding ${L.spaces.toLowerCase()}.`)}
      {list("assetCategories", "Equipment categories", "For filtering the register.")}
      {list(
        "assetPlaces",
        "Other equipment places",
        `Places outside ${L.spaces.toLowerCase()} and ${L.locations.toLowerCase()} where equipment can live, such as a workshop.`,
      )}
      {list("issueAreas", "Other issue areas", "Extra places staff can report problems in.")}
    </div>
  );
}

function EditableList({
  title,
  hint,
  entries,
  disabled,
  onAdd,
  onRename,
  onRemove,
}: {
  title: string;
  hint: string;
  entries: { id: string; label: string }[];
  disabled: boolean;
  onAdd: (value: string) => boolean | Promise<boolean>;
  onRename: (id: string, value: string) => boolean | Promise<boolean>;
  onRemove: (id: string) => boolean | Promise<boolean>;
}) {
  const [drafts, setDrafts] = useState<Record<string, string | undefined>>({});
  const [adding, setAdding] = useState("");
  const rename = async (id: string, value: string) => {
    if (await onRename(id, value)) setDrafts((d) => ({ ...d, [id]: undefined }));
  };

  return (
    <section aria-label={title}>
      <h3 className="font-display text-lg">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      <ul className="mt-3 space-y-2">
        {entries.map((entry) => {
          const value = drafts[entry.id] ?? entry.label;
          return (
            <li key={entry.id} className="flex gap-2">
              <Input
                aria-label={`${title}: ${entry.label}`}
                value={value}
                disabled={disabled}
                onChange={(e) => setDrafts((d) => ({ ...d, [entry.id]: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  rename(entry.id, value);
                }}
              />
              {!disabled && value !== entry.label && (
                <Button size="sm" className="h-10" onClick={() => rename(entry.id, value)}>
                  Save
                </Button>
              )}
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Remove ${entry.label}`}
                  onClick={() => onRemove(entry.id)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-[#FEF3F2] hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {!disabled && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onAdd(adding)) setAdding("");
          }}
        >
          <Input aria-label={`New entry for ${title}`} value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="Add new…" />
          <Button type="submit" variant="outline" className="shrink-0">
            <Plus className="h-4 w-4" /> Add
          </Button>
        </form>
      )}
    </section>
  );
}
