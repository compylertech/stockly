import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Checkbox, Dialog, Field, FormError, Input, Select, cx } from "../components/ui";
import { type Modules } from "../lib/domain";
import { useStore } from "../lib/store";
import { type NewWorkspace } from "../lib/workspace";
import { TEMPLATES } from "../templates";
import { CURRENCIES, TIME_ZONES } from "./options";

const STEPS = ["Organisation", "Template", "Administrator"];

const BLANK: NewWorkspace = {
  name: "",
  short: "",
  template: "hospitality",
  currency: "GHS",
  timezone: "Africa/Accra",
  modules: { reusables: true, checklists: true, assets: true, recipes: true },
  start: "empty",
  adminName: "",
  adminEmail: "",
};

export function CreateWorkspaceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title="New workspace"
      description="Set up an organisation in three steps. Everything here can be changed later in Workspace settings."
    >
      <Wizard onClose={onClose} />
    </Dialog>
  );
}

function ChoiceCard({ name, checked, onSelect, title, body }: { name: string; checked: boolean; onSelect: () => void; title: string; body: string }) {
  return (
    <label
      className={cx(
        "cursor-pointer rounded-lg border p-3 has-focus-visible:outline-2 has-focus-visible:outline-primary",
        checked ? "border-primary bg-primary-soft" : "border-border hover:border-[#CBD5E1]",
      )}
    >
      <input type="radio" className="sr-only" name={name} checked={checked} onChange={onSelect} />
      <span className="block text-sm font-medium">{title}</span>
      <span className="mt-1 block text-xs text-muted-foreground">{body}</span>
    </label>
  );
}

const Legend = ({ children }: { children: string }) => <legend className="mb-2 text-xs font-medium text-secondary-foreground">{children}</legend>;

function Wizard({ onClose }: { onClose: () => void }) {
  const { createWorkspace, toast } = useStore();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState("");
  const set = (patch: Partial<NewWorkspace>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };
  const template = TEMPLATES.find((t) => t.key === form.template)!;
  const preview = useMemo(() => template.build("preview", "Preview", "PV").cfg, [template]);
  const labels = preview.labels;

  const next = () => {
    if (step === 0 && !form.name.trim()) return setError("Enter the organisation's name.");
    if (step < 2) {
      setError("");
      return setStep(step + 1);
    }
    if (!form.adminName.trim()) return setError("Enter your name. You'll be the workspace administrator.");
    if (form.adminEmail && !/^\S+@\S+\.\S+$/.test(form.adminEmail)) return setError("That email address doesn't look right.");
    createWorkspace(form);
    toast(`${form.name.trim()} is ready. You're signed in as its administrator.`);
    onClose();
    navigate("/app/dashboard");
  };

  const modules: [keyof Modules, string][] = [
    ["reusables", labels.reusableNav],
    ["checklists", labels.checklistsNav],
    ["assets", labels.assetsNav],
    ["recipes", labels.recipesNav],
  ];

  return (
    <>
      <ol className="mb-6 grid grid-cols-3 gap-2">
        {STEPS.map((name, i) => (
          <li
            key={name}
            aria-current={i === step ? "step" : undefined}
            className={cx("border-t-2 pt-2 text-xs", i <= step ? "border-primary font-medium text-foreground" : "border-border text-muted-foreground")}
          >
            {i + 1}. {name}
          </li>
        ))}
      </ol>
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        {step === 0 && (
          <>
            <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
              <Field label="Organisation name" htmlFor="ws-name">
                <Input id="ws-name" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Coastal Lodge Takoradi" />
              </Field>
              <Field label="Short code" htmlFor="ws-short" hint="Shown on the badge">
                <Input id="ws-short" maxLength={3} value={form.short} onChange={(e) => set({ short: e.target.value.toUpperCase() })} placeholder="CL" />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Currency" htmlFor="ws-currency" hint="Used for unit costs and stock value">
                <Select id="ws-currency" value={form.currency} onChange={(e) => set({ currency: e.target.value })}>
                  {CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Time zone" htmlFor="ws-timezone" hint="Business dates and times follow this">
                <Select id="ws-timezone" value={form.timezone} onChange={(e) => set({ timezone: e.target.value })}>
                  {TIME_ZONES.map((z) => (
                    <option key={z}>{z}</option>
                  ))}
                </Select>
              </Field>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <fieldset>
              <Legend>Industry template</Legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {TEMPLATES.map((t) => (
                  <ChoiceCard
                    key={t.key}
                    name="template"
                    checked={form.template === t.key}
                    onSelect={() => set({ template: t.key })}
                    title={t.label}
                    body={t.description}
                  />
                ))}
              </div>
            </fieldset>
            <fieldset>
              <Legend>Modules</Legend>
              <div className="flex flex-wrap gap-4 text-sm">
                {modules.map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2">
                    <Checkbox checked={form.modules[key]} onChange={(e) => set({ modules: { ...form.modules, [key]: e.target.checked } })} />
                    {label}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">The stock ledger, counts, approvals and reports are always on.</p>
            </fieldset>
            <fieldset>
              <Legend>Start with</Legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <ChoiceCard
                  name="start"
                  checked={form.start === "empty"}
                  onSelect={() => set({ start: "empty" })}
                  title="An empty workspace"
                  body={`The template's wording, ${labels.locations.toLowerCase()}, roles and rules, with no items, ${labels.spaces.toLowerCase()} or staff yet. Use this for a real organisation.`}
                />
                <ChoiceCard
                  name="start"
                  checked={form.start === "sample"}
                  onSelect={() => set({ start: "sample" })}
                  title="Sample data"
                  body="Pre-filled stock, staff, checklists and equipment so you can explore. Good for demos and training."
                />
              </div>
            </fieldset>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Your name" htmlFor="ws-admin">
                <Input id="ws-admin" value={form.adminName} onChange={(e) => set({ adminName: e.target.value })} placeholder="Ama Owusu" />
              </Field>
              <Field label="Email (optional)" htmlFor="ws-email">
                <Input
                  id="ws-email"
                  type="email"
                  value={form.adminEmail}
                  onChange={(e) => set({ adminEmail: e.target.value })}
                  placeholder="ama@coastallodge.com"
                />
              </Field>
            </div>
            <div className="rounded-lg border border-border bg-[#FCFCFD] p-4 text-sm">
              <div className="eyebrow mb-2">Summary</div>
              <dl className="grid grid-cols-[110px_1fr] gap-y-1.5">
                <dt className="text-muted-foreground">Organisation</dt>
                <dd>
                  {form.name} · {form.currency} · {form.timezone}
                </dd>
                <dt className="text-muted-foreground">Template</dt>
                <dd>
                  {template.label}, {form.start === "empty" ? "empty start" : "with sample data"}
                </dd>
                <dt className="text-muted-foreground">Wording</dt>
                <dd>
                  {labels.spaces}, {labels.checklists.toLowerCase()}, {labels.locations.toLowerCase()}, {labels.departments.toLowerCase()}
                </dd>
                <dt className="text-muted-foreground">Your role</dt>
                <dd>
                  {preview.roles.find((r) => r.perms.includes("settings.manage"))?.label}: you can add staff, {labels.spaces.toLowerCase()}, equipment and
                  change every setting
                </dd>
              </dl>
            </div>
          </>
        )}

        <FormError>{error}</FormError>
        <div className="flex justify-between gap-2 pt-2">
          {/* Distinct keys stop a click on "Continue" from submitting the final step. */}
          <Button key={step ? "back" : "cancel"} variant="outline" onClick={() => (step ? setStep(step - 1) : onClose())}>
            {step ? "Back" : "Cancel"}
          </Button>
          <Button type="submit">{step === 2 ? "Create workspace" : "Continue"}</Button>
        </div>
      </form>
    </>
  );
}
