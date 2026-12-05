// The first administrator to sign in to a new organisation chooses how Stockly is set up for it.
import { useState } from "react";
import { Button, ChoiceCard, Field, FormError, Input, Select } from "../components/ui";
import { CURRENCIES, TIME_ZONES } from "../pages/options";
import { TEMPLATES } from "../templates";
import { server, type ServerError } from "./api";
import { setupFrom, type SetupForm } from "./setup";

const BLANK: SetupForm = { name: "", short: "", template: "hospitality", currency: "GHS", timezone: "Africa/Accra" };

export function SetupWorkspace({ onDone, onCancel }: { onDone: () => Promise<unknown>; onCancel: () => void }) {
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<SetupForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };
  const preview = setupFrom(form);

  const create = () => {
    if (!form.name.trim()) return setError("Enter the organisation's name.");
    setBusy(true);
    server
      .setUp(preview)
      // Someone else got there first: open what they made.
      .catch((e: ServerError) => (e.code === "ALREADY_SET_UP" ? undefined : Promise.reject(e)))
      .then(onDone)
      .catch((e: ServerError) => {
        setError(e.message);
        setBusy(false);
      });
  };

  return (
    <>
      <h1 className="font-display text-3xl">Set up your workspace.</h1>
      <p className="mt-2 text-sm text-muted-foreground">This is done once, for everyone in your organisation.</p>
      <form
        className="mt-6 space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          create();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
          <Field label="Organisation name" htmlFor="setup-name">
            <Input id="setup-name" value={form.name} maxLength={100} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Short code" htmlFor="setup-short" hint="Shown on the badge">
            <Input id="setup-short" maxLength={3} value={form.short} onChange={(e) => set({ short: e.target.value.toUpperCase() })} />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-xs font-medium text-secondary-foreground">Industry template</legend>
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Currency" htmlFor="setup-currency">
            <Select id="setup-currency" value={form.currency} onChange={(e) => set({ currency: e.target.value })}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Time zone" htmlFor="setup-timezone">
            <Select id="setup-timezone" value={form.timezone} onChange={(e) => set({ timezone: e.target.value })}>
              {TIME_ZONES.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </Select>
          </Field>
        </div>
        <section aria-label="What will be created" className="rounded-lg border border-border bg-card p-4 text-sm">
          <div className="eyebrow mb-2">What will be created</div>
          <dl className="space-y-2">
            {(
              [
                ["Departments", preview.departments],
                ["Stores", preview.stores],
                ["Staff roles", preview.roles.map((r) => r.label)],
              ] as const
            ).map(([title, list]) => (
              <div key={title}>
                <dt className="text-muted-foreground">
                  {title} · {list.length}
                </dt>
                <dd>{list.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </section>
        <p className="text-xs text-muted-foreground">Staff accounts and stock items aren't created here.</p>
        <FormError>{error}</FormError>
        <div className="flex justify-between gap-2">
          <Button variant="outline" onClick={onCancel}>
            Sign out
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Setting up…" : "Create workspace"}
          </Button>
        </div>
      </form>
    </>
  );
}
