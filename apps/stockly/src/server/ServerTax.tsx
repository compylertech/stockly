// Tax: the rates and groups the till takes out of its prices, the group a workspace uses by default, and one click to set up Ghana's taxes.
import { TaxRates } from "@stockly/ui";
import { useCallback, useEffect, useState } from "react";
import { Button, Field, FormError, Notice, Section } from "../components/ui";
import { useWs } from "../lib/store";
import { server, type ServerError, type TaxChoice } from "./api";

const GROUP_NAME = "Ghana VAT and levies";
const today = () => new Date().toISOString().slice(0, 10);
/** The taxes on a sale in Ghana: the two levies on the price, and VAT on top of the price and the levies. Worked out in this order. */
const GHANA = [
  { name: "NHIL", rate: 2.5, compound: false, priority: 1 },
  { name: "GETFund Levy", rate: 2.5, compound: false, priority: 2 },
  { name: "VAT", rate: 15, compound: true, priority: 3 },
];

export function ServerTax() {
  const { toast, can } = useWs();
  const [choice, setChoice] = useState<TaxChoice | null>(null);
  const [group, setGroup] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const manage = can("settings.manage");

  const load = useCallback(
    () =>
      server
        .taxChoice()
        .then((c) => (setChoice(c), setGroup(c.group ?? ""), setError("")))
        .catch((e: ServerError) => setError(e.message)),
    [],
  );
  useEffect(() => void load(), [load]);

  const hasGhana = !!choice?.groups.some((g) => g.name === GROUP_NAME);

  /** Adds what is missing and leaves what is there: rates by name, then the group, and it becomes the default only if there is none. */
  async function setUpGhana() {
    setBusy(true);
    setError("");
    try {
      const have = await server.taxRates();
      for (const t of GHANA) {
        if (!have.some((r) => r.name.trim().toLowerCase() === t.name.toLowerCase()))
          await server.saveTaxRate({ name: t.name, rate: t.rate, compound: t.compound, priority: t.priority, effectiveFrom: today(), effectiveTo: null, status: "ACTIVE" });
      }
      const rates = await server.taxRates();
      const ids = GHANA.map((t) => rates.find((r) => r.name.trim().toLowerCase() === t.name.toLowerCase())?.id).filter((id): id is string => !!id);
      const groups = await server.taxGroups();
      if (!groups.some((g) => g.name === GROUP_NAME)) await server.saveTaxGroup({ name: GROUP_NAME, rateIds: ids });
      const now = await server.taxChoice();
      const made = now.groups.find((g) => g.name === GROUP_NAME);
      if (made && !now.group) await server.setTax(made.code);
      toast("Ghana's taxes are set up.");
      await load();
      setReload((n) => n + 1);
    } catch (e) {
      setError((e as ServerError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <FormError>{error}</FormError>

      <Section title="Default tax group" sub="Prices at the till are what the customer pays, tax included. The group chosen here decides how much of each price is tax, for every till that doesn't have its own.">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Tax group" htmlFor="default-tax">
            <select
              id="default-tax"
              className="h-10 w-72 rounded-md border border-border bg-white px-3 text-sm"
              value={group}
              disabled={!manage || !choice}
              onChange={(e) => setGroup(e.target.value)}
            >
              <option value="">No tax</option>
              {(choice?.groups ?? []).map((g) => (
                <option key={g.code} value={g.code}>
                  {g.name}
                </option>
              ))}
            </select>
          </Field>
          <Button
            disabled={!manage || !choice || group === (choice.group ?? "") || busy}
            onClick={() =>
              server
                .setTax(group || null)
                .then(() => (toast(group ? "Saved. New sales use it from now on." : "Saved. New sales carry no tax."), load()))
                .catch((e: ServerError) => setError(e.message))
            }
          >
            Save
          </Button>
        </div>
        {!manage && <p className="mt-2 text-sm text-muted-foreground">Only someone who manages the workspace can change this.</p>}
        {choice && !choice.groups.length && <p className="mt-3 text-sm text-muted-foreground">There are no tax groups yet. Set up Ghana's taxes below, or build your own from rates.</p>}
      </Section>

      <Section title="Ghana's taxes" sub="NHIL 2.5% and GETFund Levy 2.5% on the price, and VAT 15% on top of the price and the levies. Check the current rates with your accountant, and edit them below if they change.">
        {hasGhana ? (
          <Notice>“{GROUP_NAME}” is set up. Edit its rates or build other groups below.</Notice>
        ) : (
          <Button disabled={!manage || busy} onClick={() => void setUpGhana()}>
            {busy ? "Setting up…" : "Set up Ghana's taxes"}
          </Button>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Adds the three rates and the group, and makes it the default if no group is chosen yet. Nothing already there is changed.</p>
      </Section>

      <TaxRates key={reload} api={server} onChanged={() => void load()} />
    </div>
  );
}
