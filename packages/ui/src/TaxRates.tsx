import { useCallback, useEffect, useState } from "react";
export interface TaxRate {
  id: string;
  code: string;
  name: string;
  taxType: string;
  country: string;
  rate: number;
  compound: boolean;
  priority: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  status: "ACTIVE" | "INACTIVE" | "PENDING" | "EXPIRED";
}
export interface TaxRateInput {
  id?: string;
  name: string;
  rate: number;
  compound: boolean;
  priority: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  status: "ACTIVE" | "INACTIVE";
}
export interface TaxGroupFull {
  id: string;
  code: string;
  name: string;
  active: boolean;
  rates: { id: string; name: string }[];
}
/** What the tax screen needs from whichever app shows it. */
export interface TaxApi {
  taxRates: () => Promise<TaxRate[]>;
  saveTaxRate: (rate: TaxRateInput) => Promise<unknown>;
  taxGroups: () => Promise<TaxGroupFull[]>;
  saveTaxGroup: (group: { id?: string; name?: string; rateIds: string[] }) => Promise<unknown>;
}


const today = () => new Date().toISOString().slice(0, 10);
const field = "mt-1 h-10 rounded-md border border-border bg-white px-3 text-sm";

/** The rates the till can take out of its prices, and the groups they are put in. Changes apply to new sales; old sales keep the tax they were made with. */
/** Whether another rate already has this name: two with one name could not be told apart in a group. */
const nameTaken = (rates: TaxRate[], name: string, except?: string) =>
  rates.some((r) => r.id !== except && r.name.trim().toLowerCase() === name.trim().toLowerCase());

export function TaxRates({ api, onChanged }: { api: TaxApi; onChanged: () => void }) {
  const [rates, setRates] = useState<TaxRate[] | null>(null);
  const [groups, setGroups] = useState<TaxGroupFull[] | null>(null);
  const [editing, setEditing] = useState<TaxRate | "new" | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const load = useCallback(async () => {
    try {
      const [r, g] = await Promise.all([api.taxRates(), api.taxGroups()]);
      setRates(r);
      setGroups(g);
    } catch (e) {
      setError((e as { message: string }).message);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const done = async (message: string) => {
    setSaved(message);
    setError("");
    await load();
    onChanged();
  };
  const fail = (e: unknown) => (setSaved(""), setError((e as { message: string }).message));

  return (
    <section aria-label="Tax rates and groups" className="card-elevated space-y-5 p-4">
      <div>
        <h2 className="font-display text-xl">Tax rates and groups</h2>
        <p className="text-sm text-muted-foreground">
          A rate is one tax, such as VAT or a levy. A group is the set of rates a till takes out of its prices. A rate marked “on top” is worked out on the
          price before tax plus the rates before it, in the order shown. Changes apply to new sales; sales already made keep the tax they were made with.
        </p>
      </div>
      {saved && (
        <p role="status" className="text-sm">
          {saved}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Rates</h3>
          <button type="button" onClick={() => setEditing("new")} className="h-9 rounded-md border border-border px-3 text-sm">
            Add a rate
          </button>
        </div>
        {rates && !rates.length && <p className="text-sm text-muted-foreground">No rates yet.</p>}
        <ul className="divide-y divide-border text-sm">
          {(rates ?? []).map((r) => (
            <li key={r.id} aria-label={r.name} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span>
                <span className="font-medium">{r.name}</span> {r.rate}%
                <span className="block text-xs text-muted-foreground">
                  Order {r.priority}
                  {r.compound ? " · on top of the rates before it" : ""} · from {r.effectiveFrom}
                  {r.effectiveTo ? ` to ${r.effectiveTo}` : ""} · {r.status === "ACTIVE" ? "in use" : r.status.toLowerCase()}
                </span>
              </span>
              <button type="button" aria-label={`Edit ${r.name}`} onClick={() => setEditing(r)} className="h-8 rounded-md border border-border px-3">
                Edit
              </button>
            </li>
          ))}
        </ul>
        {editing && (
          <RateForm
            api={api}
            rates={rates ?? []}
            rate={editing === "new" ? null : editing}
            onCancel={() => setEditing(null)}
            onSaved={(m) => (setEditing(null), void done(m))}
            onFail={fail}
          />
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-medium">Groups</h3>
        {groups && !groups.length && <p className="text-sm text-muted-foreground">No groups yet. Make one from the rates above.</p>}
        {(groups ?? []).map((g) => (
          <GroupRow key={g.id} api={api} group={g} rates={rates ?? []} onSaved={(m) => void done(m)} onFail={fail} />
        ))}
        <NewGroup api={api} rates={rates ?? []} onSaved={(m) => void done(m)} onFail={fail} />
      </div>
    </section>
  );
}

function RateForm({
  api,
  rates,
  rate,
  onCancel,
  onSaved,
  onFail,
}: {
  api: TaxApi;
  rates: TaxRate[];
  rate: TaxRate | null;
  onCancel: () => void;
  onSaved: (message: string) => void;
  onFail: (e: unknown) => void;
}) {
  const [name, setName] = useState(rate?.name ?? "");
  const [percent, setPercent] = useState(rate ? String(rate.rate) : "");
  const [compound, setCompound] = useState(rate?.compound ?? false);
  const [priority, setPriority] = useState(String(rate?.priority ?? 1));
  const [from, setFrom] = useState(rate?.effectiveFrom ?? today());
  const [to, setTo] = useState(rate?.effectiveTo ?? "");
  const [inUse, setInUse] = useState(rate ? rate.status === "ACTIVE" : true);
  const duplicate = !!name.trim() && nameTaken(rates, name, rate?.id);
  const valid =
    !duplicate &&
    name.trim() &&
    percent !== "" &&
    Number(percent) >= 0 &&
    Number(percent) <= 100 &&
    Number.isInteger(Number(priority)) &&
    from &&
    (!to || to >= from);
  return (
    <form
      aria-label={rate ? `Edit ${rate.name}` : "New rate"}
      className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api.saveTaxRate({
            ...(rate && { id: rate.id }),
            name: name.trim(),
            rate: Number(percent),
            compound,
            priority: Number(priority),
            effectiveFrom: from,
            effectiveTo: to || null,
            status: inUse ? "ACTIVE" : "INACTIVE",
          });
          onSaved(rate ? `${name.trim()} saved.` : `${name.trim()} added.`);
        } catch (err) {
          onFail(err);
        }
      }}
    >
      <label className="text-sm font-medium">
        Name
        <input className={`${field} block w-full`} value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
        {duplicate && (
          <span role="alert" className="mt-1 block text-xs font-normal text-danger">
            There is already a rate with that name.
          </span>
        )}
      </label>
      <label className="text-sm font-medium">
        Rate (%)
        <input
          className={`${field} block w-full text-right`}
          inputMode="decimal"
          value={percent}
          onChange={(e) => setPercent(e.target.value.replace(/[^0-9.]/g, ""))}
        />
      </label>
      <label className="text-sm font-medium">
        Order it is worked out in
        <input
          className={`${field} block w-full text-right`}
          inputMode="numeric"
          value={priority}
          onChange={(e) => setPriority(e.target.value.replace(/[^0-9]/g, ""))}
        />
      </label>
      <label className="flex items-center gap-2 pt-6 text-sm">
        <input type="checkbox" checked={compound} onChange={(e) => setCompound(e.target.checked)} />
        Worked out on top of the rates before it
      </label>
      <label className="text-sm font-medium">
        In force from
        <input type="date" className={`${field} block w-full`} value={from} onChange={(e) => setFrom(e.target.value)} />
      </label>
      <label className="text-sm font-medium">
        Until (optional)
        <input type="date" className={`${field} block w-full`} value={to} min={from} onChange={(e) => setTo(e.target.value)} />
      </label>
      {rate && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={inUse} onChange={(e) => setInUse(e.target.checked)} />
          In use (untick to retire it without losing it)
        </label>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button type="button" onClick={onCancel} className="h-10 rounded-md border border-border px-4 text-sm">
          Cancel
        </button>
        <button type="submit" disabled={!valid} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
          {rate ? "Save rate" : "Add rate"}
        </button>
      </div>
    </form>
  );
}

function RatePicker({ rates, chosen, onChange }: { rates: TaxRate[]; chosen: Set<string>; onChange: (next: Set<string>) => void }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {rates.map((r) => (
        <label key={r.id} className="flex items-center gap-1.5">
          <input
            type="checkbox"
            aria-label={r.name}
            checked={chosen.has(r.id)}
            onChange={() => {
              const next = new Set(chosen);
              if (!next.delete(r.id)) next.add(r.id);
              onChange(next);
            }}
          />
          {r.name} {r.rate}%
        </label>
      ))}
    </div>
  );
}

function GroupRow({
  api,
  group,
  rates,
  onSaved,
  onFail,
}: {
  api: TaxApi;
  group: TaxGroupFull;
  rates: TaxRate[];
  onSaved: (message: string) => void;
  onFail: (e: unknown) => void;
}) {
  const [chosen, setChosen] = useState(() => new Set(group.rates.map((r) => r.id)));
  const was = group.rates
    .map((r) => r.id)
    .sort()
    .join();
  const changed = [...chosen].sort().join() !== was;
  return (
    <div aria-label={`Group ${group.name}`} role="group" className="space-y-2 rounded-lg border border-border p-3">
      <div className="font-medium">{group.name}</div>
      <RatePicker rates={rates} chosen={chosen} onChange={setChosen} />
      {changed && (
        <button
          type="button"
          disabled={!chosen.size}
          onClick={() =>
            api
              .saveTaxGroup({ id: group.id, rateIds: [...chosen] })
              .then(() => onSaved(`${group.name} saved.`))
              .catch(onFail)
          }
          className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
        >
          Save {group.name}
        </button>
      )}
    </div>
  );
}

function NewGroup({ api, rates, onSaved, onFail }: { api: TaxApi; rates: TaxRate[]; onSaved: (message: string) => void; onFail: (e: unknown) => void }) {
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  return (
    <form
      aria-label="New group"
      className="space-y-2 rounded-lg border border-dashed border-border p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api.saveTaxGroup({ name: name.trim(), rateIds: [...chosen] });
          onSaved(`${name.trim()} added.`);
          setName("");
          setChosen(new Set());
        } catch (err) {
          onFail(err);
        }
      }}
    >
      <label className="block text-sm font-medium">
        New group
        <input
          className={`${field} block w-full sm:w-72`}
          placeholder="Hotel and restaurant"
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <RatePicker rates={rates} chosen={chosen} onChange={setChosen} />
      <button type="submit" disabled={!name.trim() || !chosen.size} className="h-9 rounded-md border border-border px-3 text-sm disabled:opacity-50">
        Add group
      </button>
    </form>
  );
}
