import { useEffect, useState } from "react";
import { ChevronLeft, Plus, Trash2 } from "lucide-react";
import { Pending, saveLoyalty, useAccount, useLoyalty, type LoyaltyInput } from "../data/frontdesk";
import { useNavigate } from "../compat/router";
import { Button } from "../proto/components/ui/button";

const field = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand";
const card = "mb-6 rounded-lg border border-gray-200 bg-white p-6";
const label = "mb-2 block text-sm text-gray-700";

const EMPTY: LoyaltyInput = {
  name: "",
  active: true,
  perCurrency: "",
  minSpend: "",
  cap: "",
  earningText: "",
  terms: "",
  tiers: [{ name: "", threshold: "", multiplier: 1, perks: "" }],
  rewards: [{ name: "", cost: "", worth: "", freeNight: false, expiresOn: "" }],
};

/** Sets up, or changes, the hotel's loyalty programme. Administrators only: the core API refuses anyone else. */
export default function ProgramForm() {
  const live = useLoyalty();
  const account = useAccount();
  const navigate = useNavigate();
  const [form, setForm] = useState<LoyaltyInput | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const program = live.data[0];

  useEffect(() => {
    if (!program || form) return;
    setForm(
      program.set
        ? {
            name: program.name,
            active: program.active,
            perCurrency: program.perCurrency ?? "",
            minSpend: program.minSpend ?? "",
            cap: program.cap ?? "",
            earningText: program.earningText,
            terms: program.terms,
            tiers: program.tiers.length ? program.tiers.map((t) => ({ id: t.id, name: t.name, threshold: t.threshold, multiplier: t.multiplier, perks: t.perks })) : EMPTY.tiers,
            rewards: program.rewards.length ? program.rewards.map((r) => ({ id: r.id, name: r.name, cost: r.cost, worth: r.worth ?? "", freeNight: r.freeNight, expiresOn: r.expiresOn })) : EMPTY.rewards,
          }
        : EMPTY,
    );
  }, [program, form]);

  const set = (change: Partial<LoyaltyInput>) => setForm((f) => (f ? { ...f, ...change } : f));
  const num = (v: string): number | "" => (v === "" ? "" : Number(v));

  const save = async () => {
    if (!form) return;
    setBusy(true);
    setProblem("");
    try {
      // A blank row is a row nobody filled in.
      await saveLoyalty({ ...form, tiers: form.tiers.filter((t) => t.name.trim() || t.threshold !== ""), rewards: form.rewards.filter((r) => r.name.trim() || r.cost !== "") });
      navigate("/loyalty-programs");
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (account.data[0] && !account.data[0].admin)
    return (
      <div className="p-6">
        <p role="alert" className="rounded-lg border border-line bg-white p-6 text-sm text-gray-700">Only an administrator can change the loyalty programme.</p>
      </div>
    );

  return (
    <Pending live={live} what="the loyalty programme">
      {form && (
        <div className="min-h-full bg-gray-50">
          <div className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
            <div className="flex items-center gap-3">
              <button type="button" aria-label="Back" onClick={() => navigate("/loyalty-programs")} className="cursor-pointer text-gray-600 hover:text-gray-900"><ChevronLeft className="h-5 w-5" /></button>
              <h1 className="text-gray-900">{program?.set ? "Edit Programme" : "Set up the Programme"}</h1>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" className="cursor-pointer" onClick={() => navigate("/loyalty-programs")}>Cancel</Button>
              <Button className="cursor-pointer bg-teal-700 text-white hover:bg-teal-800" disabled={busy || !form.name.trim()} onClick={save}>Save</Button>
            </div>
          </div>
          <div className="max-w-5xl p-6">
            {problem && <p role="alert" className="mb-4 text-sm text-red-600">{problem}</p>}

            <section className={card} aria-label="Programme details">
              <h2 className="mb-6 text-gray-900">Programme Details</h2>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <label className="block text-sm text-gray-700"><span className={label}>Programme Name</span><input className={field} value={form.name} maxLength={200} onChange={(e) => set({ name: e.target.value })} placeholder="For example, Elysium Rewards" /></label>
                <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-700"><input type="checkbox" checked={form.active} onChange={(e) => set({ active: e.target.checked })} />Give points for stays (switch off to pause the programme)</label>
              </div>
            </section>

            <section className={card} aria-label="Earning points">
              <h2 className="mb-6 text-gray-900">Earning Points</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <label className="block text-sm text-gray-700"><span className={label}>Points for each GH₵1 paid for a stay</span><input className={field} type="number" min="0" step="0.01" value={form.perCurrency} onChange={(e) => set({ perCurrency: num(e.target.value) })} /></label>
                <label className="block text-sm text-gray-700"><span className={label}>Smallest stay that earns points (GH₵, optional)</span><input className={field} type="number" min="0" step="0.01" value={form.minSpend} onChange={(e) => set({ minSpend: num(e.target.value) })} /></label>
                <label className="block text-sm text-gray-700"><span className={label}>Most points one stay can earn (optional)</span><input className={field} type="number" min="0" step="1" value={form.cap} onChange={(e) => set({ cap: num(e.target.value) })} /></label>
              </div>
              <label className="mt-4 block text-sm text-gray-700">
                <span className={label}>Description shown to staff</span>
                <textarea className={`${field} min-h-[100px] resize-none`} value={form.earningText} maxLength={1000} onChange={(e) => set({ earningText: e.target.value })} />
                <span className="mt-1 block text-right text-xs text-gray-400">{form.earningText.length}/1000</span>
              </label>
              <p className="mt-2 text-xs text-gray-500">Points are given when a guest checks out, on what the stay cost after any discount. A guest joins at their first check-out.</p>
            </section>

            <section className={card} aria-label="Tier levels">
              <h2 className="mb-6 text-gray-900">Tier Level</h2>
              <div className="space-y-4">
                {form.tiers.map((t, i) => (
                  <div key={t.id ?? `new-${i}`} className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_1fr_1fr_2fr_auto]">
                    <label className="block text-sm text-gray-700"><span className={label}>Tier Name</span><input className={field} value={t.name} maxLength={200} onChange={(e) => set({ tiers: form.tiers.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /></label>
                    <label className="block text-sm text-gray-700"><span className={label}>Points Required</span><input className={field} type="number" min="0" step="1" value={t.threshold} onChange={(e) => set({ tiers: form.tiers.map((x, j) => (j === i ? { ...x, threshold: num(e.target.value) } : x)) })} /></label>
                    <label className="block text-sm text-gray-700"><span className={label}>Points Multiplier</span><input className={field} type="number" min="1" step="0.1" value={t.multiplier} onChange={(e) => set({ tiers: form.tiers.map((x, j) => (j === i ? { ...x, multiplier: num(e.target.value) } : x)) })} /></label>
                    <label className="block text-sm text-gray-700"><span className={label}>Perks/Benefits</span><input className={field} value={t.perks} maxLength={500} onChange={(e) => set({ tiers: form.tiers.map((x, j) => (j === i ? { ...x, perks: e.target.value } : x)) })} /></label>
                    <div className="flex items-end">
                      <button type="button" aria-label={`Remove tier ${i + 1}`} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50" onClick={() => set({ tiers: form.tiers.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
              <button type="button" className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm text-brand" onClick={() => set({ tiers: [...form.tiers, { name: "", threshold: "", multiplier: 1, perks: "" }] })}><Plus className="h-4 w-4" />Add a tier</button>
            </section>

            <section className={card} aria-label="Rewards offered">
              <h2 className="mb-6 text-gray-900">Rewards Offered</h2>
              <div className="space-y-4">
                {form.rewards.map((r, i) => (
                  <div key={r.id ?? `new-${i}`} className="grid grid-cols-1 gap-4 md:grid-cols-[2fr_1fr_1fr_auto]">
                    <label className="block text-sm text-gray-700"><span className={label}>Reward</span><input className={field} value={r.name} maxLength={200} onChange={(e) => set({ rewards: form.rewards.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /></label>
                    <label className="block text-sm text-gray-700"><span className={label}>Points Required</span><input className={field} type="number" min="1" step="1" value={r.cost} onChange={(e) => set({ rewards: form.rewards.map((x, j) => (j === i ? { ...x, cost: num(e.target.value) } : x)) })} /></label>
                    <label className="block text-sm text-gray-700"><span className={label}>Takes off the bill (GH₵)</span><input className={field} type="number" min="0" step="0.01" value={r.freeNight ? "" : r.worth} disabled={r.freeNight} placeholder={r.freeNight ? "One night" : "None"} onChange={(e) => set({ rewards: form.rewards.map((x, j) => (j === i ? { ...x, worth: num(e.target.value) } : x)) })} /></label>
                    <div className="flex items-end gap-3">
                      <label className="flex h-10 items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={r.freeNight} onChange={(e) => set({ rewards: form.rewards.map((x, j) => (j === i ? { ...x, freeNight: e.target.checked, worth: e.target.checked ? "" : x.worth } : x)) })} aria-label={`Reward ${i + 1} is a free night`} />Free night</label>
                      <label className="block text-sm text-gray-700"><span className="sr-only">{`Reward ${i + 1} offered until`}</span><input className={field} type="date" value={r.expiresOn} title="Last day it is offered" aria-label={`Reward ${i + 1} offered until`} onChange={(e) => set({ rewards: form.rewards.map((x, j) => (j === i ? { ...x, expiresOn: e.target.value } : x)) })} /></label>
                      <button type="button" aria-label={`Remove reward ${i + 1}`} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50" onClick={() => set({ rewards: form.rewards.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
              <button type="button" className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm text-brand" onClick={() => set({ rewards: [...form.rewards, { name: "", cost: "", worth: "", freeNight: false, expiresOn: "" }] })}><Plus className="h-4 w-4" />Add a reward</button>
              <p className="mt-2 text-xs text-gray-500">A reward with an amount takes that much off a guest's bill when it is spent at the desk. Tick Free night to take one night of the stay off instead. Leave the amount empty for a perk the staff give by hand, such as late check-out. A reward with a date stops being offered after that day.</p>
            </section>

            <section className={card} aria-label="Terms and conditions">
              <h2 className="mb-6 text-gray-900">Terms & Conditions</h2>
              <textarea aria-label="Terms and conditions" className={`${field} min-h-[100px] resize-none`} value={form.terms} maxLength={5000} onChange={(e) => set({ terms: e.target.value })} />
              <span className="mt-1 block text-right text-xs text-gray-400">{form.terms.length}/5000</span>
            </section>
          </div>
        </div>
      )}
    </Pending>
  );
}
