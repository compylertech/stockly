import { useState } from "react";
import { LinesEditor } from "../../components/TemplateEditor";
import { Button, Dialog, Field, FormError, Input, Select } from "../../components/ui";
import { templateName, type Space } from "../../lib/domain";
import { useWs } from "../../lib/store";

const NEW = "__new";

/** Add or edit a space, creating or adjusting its checklist template along the way. */
export function SpaceDialog({ space, onClose }: { space?: Space; onClose: () => void }) {
  const { s, a, toast, L } = useWs();
  const templates = s.cfg.checklistTemplates;
  const [form, setForm] = useState({
    name: space?.name ?? "",
    kind: space?.kind ?? s.cfg.spaceKinds[0] ?? "",
    template: space?.template ?? templates[0]?.key ?? NEW,
  });
  const [templateTitle, setTemplateTitle] = useState("");
  const [lines, setLines] = useState([{ n: "", e: 1 }]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };
  const isNew = form.template === NEW;
  const current = templates.find((t) => t.key === form.template);
  const sharedWith = current ? s.cfg.spaces.filter((x) => x.template === current.key && x.id !== space?.id).length : 0;
  const noun = L.space.toLowerCase();

  const save = async () => {
    // Check the name first, so a refused space doesn't leave a stray template behind.
    const name = form.name.trim();
    if (!name) return setError(`Give the ${noun} a name.`);
    if (s.cfg.spaces.some((x) => x.name.toLowerCase() === name.toLowerCase() && x.id !== space?.id))
      return setError(`A ${noun} called “${name}” already exists.`);
    let template = form.template;
    if (isNew || editing) {
      const saved = await a.saveTemplate({ key: isNew ? undefined : template, name: isNew ? templateTitle || `${name} checklist` : templateTitle, lines });
      if (!saved.ok) return setError(saved.msg);
      template = saved.key ?? template;
    }
    const result = await a.saveSpace({ id: space?.id, name, kind: form.kind, template });
    if (!result.ok) return setError(result.msg);
    toast(result.msg);
    onClose();
  };

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={space ? `Edit ${space.name}` : `Add ${noun}`}
      description={`A ${noun} is checked against a template listing what should be there.`}
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`${L.space} name`} htmlFor="space-name">
            <Input id="space-name" value={form.name} onChange={(e) => set({ name: e.target.value })} required />
          </Field>
          <Field label={`${L.space} type`} htmlFor="space-kind">
            <Select id="space-kind" value={form.kind} onChange={(e) => set({ kind: e.target.value })}>
              {s.cfg.spaceKinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field
          label="Checklist template"
          htmlFor="space-template"
          hint={current && !editing ? `${current.lines.length} items: ${current.lines.map((l) => `${l.n} ×${l.e}`).join(", ")}` : undefined}
        >
          <Select
            id="space-template"
            value={form.template}
            onChange={(e) => {
              set({ template: e.target.value });
              setEditing(false);
              setTemplateTitle("");
              setLines([{ n: "", e: 1 }]);
            }}
          >
            {templates.map((t) => (
              <option key={t.key} value={t.key}>
                {templateName(t)}
              </option>
            ))}
            <option value={NEW}>+ New template…</option>
          </Select>
        </Field>
        {current && !editing && (
          <button
            type="button"
            className="text-sm font-medium text-primary hover:underline"
            onClick={() => {
              setTemplateTitle(templateName(current));
              setLines(current.lines.map((l) => ({ ...l })));
              setEditing(true);
            }}
          >
            Edit this template's items
          </button>
        )}
        {(isNew || editing) && (
          <div className="space-y-4 rounded-lg border border-border bg-[#FCFCFD] p-4">
            <Field
              label="Template name"
              htmlFor="space-template-name"
              hint={
                editing && sharedWith
                  ? `Also used by ${sharedWith} other ${sharedWith === 1 ? noun : L.spaces.toLowerCase()}; changes apply to their next ${L.checklist.toLowerCase()} too.`
                  : undefined
              }
            >
              <Input
                id="space-template-name"
                value={templateTitle}
                onChange={(e) => setTemplateTitle(e.target.value)}
                placeholder={`${form.name || L.space} checklist`}
              />
            </Field>
            <LinesEditor lines={lines} onChange={setLines} />
          </div>
        )}
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{space ? "Save changes" : `Add ${noun}`}</Button>
        </div>
      </form>
    </Dialog>
  );
}
