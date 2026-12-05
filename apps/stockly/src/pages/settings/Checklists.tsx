import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { TemplateEditor } from "../../components/TemplateEditor";
import { Button, Field, Input, cx } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { activeSpaces, templateName } from "../../lib/domain";
import { useWs } from "../../lib/store";

const NEW = "__new";

export function Checklists() {
  const { s, a, can, L } = useWs();
  const run = useRun();
  const readOnly = !can("space.manage");
  const [open, setOpen] = useState<string | null>(null);
  const [types, setTypes] = useState(s.cfg.checklistTypes.join(", "));

  return (
    <div className="space-y-8">
      <form
        className="max-w-xl"
        onSubmit={(e) => {
          e.preventDefault();
          run(a.setChecklistTypes(types.split(",")));
        }}
      >
        <Field label={`${L.checklist} types`} htmlFor="check-types" hint="Separate with commas, e.g. Pre-check-in, Post-checkout">
          <div className="flex gap-2">
            <Input id="check-types" disabled={readOnly} value={types} onChange={(e) => setTypes(e.target.value)} />
            {!readOnly && (
              <Button type="submit" variant="outline" className="shrink-0">
                Save
              </Button>
            )}
          </div>
        </Field>
      </form>

      <div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-lg">Templates</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              What each {L.space.toLowerCase()} should contain. Changes apply to future {L.checklists.toLowerCase()} only.
            </p>
          </div>
          {!readOnly && (
            <Button size="sm" variant="outline" onClick={() => setOpen(NEW)}>
              <Plus className="h-3.5 w-3.5" /> New template
            </Button>
          )}
        </div>
        <ul className="mt-4 divide-y divide-border rounded-lg border border-border">
          {open === NEW && (
            <li className="p-4">
              <TemplateEditor onDone={() => setOpen(null)} />
            </li>
          )}
          {s.cfg.checklistTemplates.map((t) => {
            const users = activeSpaces(s).filter((x) => x.template === t.key);
            const expanded = open === t.key;
            return (
              <li key={t.key}>
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : t.key)}
                  aria-expanded={expanded}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#FCFCFD]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{templateName(t)}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {t.lines.length} items · used by {users.length ? users.map((x) => x.name).join(", ") : "nothing yet"}
                    </span>
                  </span>
                  <ChevronDown className={cx("h-4 w-4 text-muted-foreground transition-transform", expanded && "rotate-180")} />
                </button>
                {expanded && (
                  <div className="border-t border-border p-4">
                    {readOnly ? (
                      <ul className="text-sm">
                        {t.lines.map((l) => (
                          <li key={l.n}>
                            {l.n} ×{l.e}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <TemplateEditor templateKey={t.key} onDone={() => setOpen(null)} />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
