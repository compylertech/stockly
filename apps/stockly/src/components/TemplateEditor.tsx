import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { templateName, type TemplateLine } from "../lib/domain";
import { useWs } from "../lib/store";
import { Button, Field, Input } from "./ui";
import { useRun } from "./useRun";

const COLUMNS = "grid grid-cols-[minmax(0,1fr)_88px_36px] gap-2";

export function LinesEditor({ lines, onChange }: { lines: TemplateLine[]; onChange: (lines: TemplateLine[]) => void }) {
  const set = (index: number, patch: Partial<TemplateLine>) => onChange(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-2">
      <div className={`${COLUMNS} text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground`}>
        <span>Item to check</span>
        <span className="text-right">Expected</span>
        <span />
      </div>
      {lines.map((line, index) => (
        <div key={index} className={COLUMNS}>
          <Input aria-label={`Item ${index + 1}`} value={line.n} onChange={(e) => set(index, { n: e.target.value })} placeholder="TV remote" />
          <Input
            aria-label={`Expected quantity ${index + 1}`}
            type="number"
            min="1"
            step="1"
            value={line.e}
            onChange={(e) => set(index, { e: parseInt(e.target.value, 10) || 0 })}
            className="text-right"
          />
          <button
            type="button"
            aria-label={`Remove item ${index + 1}`}
            onClick={() => onChange(lines.filter((_, i) => i !== index))}
            className="flex h-10 items-center justify-center rounded-md text-muted-foreground hover:bg-[#FEF3F2] hover:text-danger"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      <Button size="sm" variant="outline" onClick={() => onChange([...lines, { n: "", e: 1 }])}>
        <Plus className="h-3.5 w-3.5" /> Add item to check
      </Button>
    </div>
  );
}

/** Create (no `templateKey`) or edit a checklist template. */
export function TemplateEditor({ templateKey, onDone }: { templateKey?: string; onDone: () => void }) {
  const { s, a } = useWs();
  const run = useRun();
  const existing = s.cfg.checklistTemplates.find((t) => t.key === templateKey);
  const [name, setName] = useState(existing ? templateName(existing) : "");
  const [lines, setLines] = useState<TemplateLine[]>(existing ? existing.lines.map((l) => ({ ...l })) : [{ n: "", e: 1 }]);
  const id = `tpl-${templateKey ?? "new"}`;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (run(a.saveTemplate({ key: templateKey, name, lines }))) onDone();
      }}
    >
      <Field label="Template name" htmlFor={id}>
        <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="Executive suite" />
      </Field>
      <LinesEditor lines={lines} onChange={setLines} />
      <div className="flex flex-wrap justify-between gap-2">
        {templateKey ? (
          <Button variant="ghost" onClick={() => run(a.removeTemplate(templateKey)) && onDone()}>
            Remove template
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit">Save template</Button>
        </div>
      </div>
    </form>
  );
}
