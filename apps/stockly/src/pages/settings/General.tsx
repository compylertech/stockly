import { RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Checkbox, Dialog, Field, Input, Section, Select } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { type Labels, type Modules } from "../../lib/domain";
import { useStore, useWs } from "../../lib/store";
import { CURRENCIES, LOCALES, TIME_ZONES } from "../options";

const LABEL_FIELDS: [keyof Labels, string][] = [
  ["consumables", "Stock ledger (menu)"],
  ["department", "Department (singular)"],
  ["departments", "Departments (plural)"],
  ["location", "Stock location (singular)"],
  ["locations", "Stock locations (plural)"],
  ["space", "Space (singular)"],
  ["spaces", "Spaces (plural)"],
  ["checklist", "Checklist (singular)"],
  ["checklists", "Checklists (plural)"],
  ["checklistsNav", "Checklists (menu)"],
  ["reusable", "Reusable item (singular)"],
  ["reusableNav", "Reusable items (menu)"],
  ["assetsNav", "Equipment (menu)"],
  ["recipesNav", "Recipes and kits (menu)"],
];

export function General() {
  const { s, a, can } = useWs();
  const run = useRun();
  const readOnly = !can("settings.manage");
  const { name, short, tagline, currency, timezone, locale, modules, labels } = s.cfg;
  const [form, setForm] = useState({ name, short, tagline, currency, timezone, locale, modules, labels });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const moduleNames: [keyof Modules, string][] = [
    ["reusables", form.labels.reusableNav],
    ["checklists", form.labels.checklistsNav],
    ["assets", form.labels.assetsNav],
    ["recipes", form.labels.recipesNav],
  ];
  const selects = [
    ["currency", "Currency", CURRENCIES],
    ["timezone", "Time zone", TIME_ZONES],
    ["locale", "Locale", LOCALES],
  ] as const;

  return (
    <form
      className="space-y-8"
      onSubmit={async (e) => {
        e.preventDefault();
        run(await a.updateProfile(form));
      }}
    >
      <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <Field label="Organisation name" htmlFor="g-name">
          <Input id="g-name" value={form.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Short code" htmlFor="g-short">
          <Input id="g-short" maxLength={3} value={form.short} onChange={(e) => set({ short: e.target.value.toUpperCase() })} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Sign-in tagline" htmlFor="g-tagline">
            <Input id="g-tagline" value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} />
          </Field>
        </div>
        <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
          {selects.map(([key, label, options]) => (
            <Field key={key} label={label} htmlFor={`g-${key}`}>
              <Select id={`g-${key}`} value={form[key]} onChange={(e) => set({ [key]: e.target.value })}>
                {options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </Select>
            </Field>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={readOnly}>
        <legend className="font-display text-lg">Modules</legend>
        <p className="mt-1 text-xs text-muted-foreground">
          Turning a module off hides it from the menu. Its data is kept and comes back if you turn it on again.
        </p>
        <div className="mt-3 flex flex-wrap gap-5 text-sm">
          {moduleNames.map(([key, label]) => (
            <label key={key} className="flex items-center gap-2">
              <Checkbox checked={form.modules[key]} onChange={(e) => set({ modules: { ...form.modules, [key]: e.target.checked } })} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={readOnly}>
        <legend className="font-display text-lg">Terminology</legend>
        <p className="mt-1 text-xs text-muted-foreground">What this organisation calls each concept. Every menu, title and form uses these words.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LABEL_FIELDS.map(([key, label]) => (
            <Field key={key} label={label} htmlFor={`label-${key}`}>
              <Input id={`label-${key}`} value={form.labels[key]} onChange={(e) => set({ labels: { ...form.labels, [key]: e.target.value } })} />
            </Field>
          ))}
        </div>
      </fieldset>

      {!readOnly && (
        <div className="flex justify-end">
          <Button type="submit">Save settings</Button>
        </div>
      )}
    </form>
  );
}

export function DangerZone() {
  const { s, toast } = useWs();
  const { resetWorkspace, deleteWorkspace } = useStore();
  const navigate = useNavigate();
  const [asking, setAsking] = useState<"reset" | "delete" | null>(null);
  const [typed, setTyped] = useState("");
  const close = () => {
    setAsking(null);
    setTyped("");
  };

  return (
    <Section title="Workspace data" sub="Saved in this browser only in the demo">
      <div className="divide-y divide-border">
        <div className="flex flex-wrap items-center justify-between gap-4 py-4">
          <p className="max-w-xl text-sm text-muted-foreground">
            Replace everything in this workspace with the template's sample data. Settings, staff and history are replaced too.
          </p>
          <Button variant="outline" onClick={() => setAsking("reset")}>
            <RotateCcw className="h-4 w-4" /> Load sample data
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 py-4">
          <p className="max-w-xl text-sm text-muted-foreground">Delete this workspace and all of its records permanently.</p>
          <Button variant="outline" className="text-danger" onClick={() => setAsking("delete")}>
            <Trash2 className="h-4 w-4" /> Delete workspace
          </Button>
        </div>
      </div>
      <Dialog
        open={asking !== null}
        onClose={close}
        title={asking === "delete" ? `Delete ${s.cfg.name}?` : `Reset ${s.cfg.name} to sample data?`}
        description={
          asking === "delete"
            ? "This removes the workspace, its stock ledger, checklists, equipment and audit trail. It can't be undone."
            : "Every record in this workspace is replaced with the sample data. It can't be undone."
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed !== s.cfg.name) return;
            if (asking === "delete") {
              deleteWorkspace();
              toast("Workspace deleted.");
              navigate("/");
            } else {
              resetWorkspace();
              toast("Sample data loaded.");
              close();
              navigate("/app/dashboard");
            }
          }}
        >
          <Field label={`Type “${s.cfg.name}” to confirm`} htmlFor="confirm-name">
            <Input id="confirm-name" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={typed !== s.cfg.name}>
              {asking === "delete" ? "Delete permanently" : "Reset data"}
            </Button>
          </div>
        </form>
      </Dialog>
    </Section>
  );
}
