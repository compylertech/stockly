import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Pending, addKind, savePolicy, saveGuestEmails, useGuestEmails, saveGuestTexts, useGuestTexts, type GuestTexts, type GuestEmails, saveCancellationRule, useCancellationRule, removeKind, removeRate, renameKind, saveRate, useKinds, usePolicy, useRates, useProperty, type KindRow, type RateRow } from "../data/frontdesk";
import { Button } from "../proto/components/ui/button";

const field = "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand";
const DAYS = [["MONDAY", "Mon"], ["TUESDAY", "Tue"], ["WEDNESDAY", "Wed"], ["THURSDAY", "Thu"], ["FRIDAY", "Fri"], ["SATURDAY", "Sat"], ["SUNDAY", "Sun"]] as const;
const money = (currency: string, n: number) => `${currency === "GHS" ? "GH₵" : currency + " "}${n.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type Say = (text: string, failed?: boolean) => void;

/** Room types, the rates that change what a night costs, and the words of the cancellation policy. */
export default function RoomsAndRatesTab({ admin }: { admin: boolean }) {
  const subs = admin ? ["Room type", "Rate", "Cancellation policy", "Guest emails", "Guest texts"] : ["Room type", "Rate"];
  const [sub, setSub] = useState("Room type");
  const [note, setNote] = useState<{ text: string; failed?: boolean } | null>(null);
  const say: Say = (text, failed) => setNote({ text, failed });
  return (
    <div>
      <div className="mb-6 flex gap-8 border-b border-gray-200">
        {subs.map((t) => (
          <button key={t} type="button" onClick={() => { setSub(t); setNote(null); }} className={`relative cursor-pointer pb-3 text-sm ${sub === t ? "text-brand" : "text-gray-500 hover:text-gray-700"}`}>
            {t}
            {sub === t && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />}
          </button>
        ))}
      </div>
      {note && <p role={note.failed ? "alert" : "status"} className={`mb-4 text-sm ${note.failed ? "text-red-600" : "text-green-700"}`}>{note.text}</p>}
      {sub === "Room type" && <Kinds say={say} />}
      {sub === "Rate" && <Rates say={say} />}
      {sub === "Cancellation policy" && admin && <Policy say={say} />}
      {sub === "Guest emails" && admin && <GuestEmailSwitches say={say} />}
      {sub === "Guest texts" && admin && <GuestTextSwitches say={say} />}
    </div>
  );
}

function Kinds({ say }: { say: Say }) {
  const live = useKinds();
  const { current } = useProperty();
  const property = current?.id ?? "";
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState("");
  const [removing, setRemoving] = useState("");
  const [name, setName] = useState("");
  const [rate, setRate] = useState("");
  const [guests, setGuests] = useState("2");
  const run = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      say(done);
      live.reload();
    } catch (e) {
      say((e as Error).message, true);
    }
  };
  return (
    <Pending live={live} what="the room types">
      <div className="mb-6 flex items-center justify-between">
        <p className="text-sm text-gray-500">{live.data.length} room types.</p>
        <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" onClick={() => { setAdding(!adding); setName(""); setRate(""); setGuests("2"); }}>
          <Plus className="mr-2 h-4 w-4" />Add Room type
        </Button>
      </div>
      {adding && (
        <section className="mb-6 rounded-lg border border-gray-200 bg-white p-6" aria-label="Add a room type">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <label className="block text-sm text-gray-700"><span className="mb-2 block">Room type name <span className="text-red-500">*</span></span><input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={150} /></label>
            <label className="block text-sm text-gray-700"><span className="mb-2 block">Rate a night <span className="text-red-500">*</span></span><input className={field} type="number" min="0" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
            <label className="block text-sm text-gray-700"><span className="mb-2 block">Sleeps <span className="text-red-500">*</span></span><input className={field} type="number" min="1" max="50" value={guests} onChange={(e) => setGuests(e.target.value)} /></label>
          </div>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" className="h-9 cursor-pointer" onClick={() => setAdding(false)}>Cancel</Button>
            <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={!name.trim() || !(Number(rate) > 0) || !(Number(guests) >= 1)} onClick={() => run(() => addKind({ property, name, rate: Number(rate), maxGuests: Number(guests) }).then(() => setAdding(false)), `${name.trim()} is added.`)}>Add</Button>
          </div>
        </section>
      )}
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-500">
            <tr>
              <th className="px-6 py-3 font-normal">Room Type</th>
              <th className="px-6 py-3 font-normal">Number of rooms added</th>
              <th className="px-6 py-3 font-normal">Rate a night</th>
              <th className="px-6 py-3 text-right font-normal">Actions</th>
            </tr>
          </thead>
          <tbody>
            {live.data.map((k: KindRow) => (
              <tr key={k.id} className="border-t border-gray-200">
                <td className="px-6 py-3 text-gray-900">
                  {editing === k.id ? (
                    <span className="flex gap-2">
                      <input className={field} aria-label={`New name for ${k.name}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={150} />
                      <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={!name.trim()} onClick={() => run(() => renameKind({ property, id: k.id, name }).then(() => setEditing("")), `${name.trim()} is saved.`)}>Save</Button>
                      <Button variant="outline" className="h-9 cursor-pointer" onClick={() => setEditing("")}>Cancel</Button>
                    </span>
                  ) : k.name}
                </td>
                <td className="px-6 py-3 text-gray-900">{k.rooms}</td>
                <td className="px-6 py-3 text-gray-900">{money(k.currency, k.rate)}</td>
                <td className="px-6 py-3 text-right">
                  {removing === k.id ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="text-gray-600">Remove {k.name}?</span>
                      <Button className="h-8 cursor-pointer bg-red-600 text-white hover:bg-red-700" onClick={() => run(() => removeKind({ property, id: k.id }).then(() => setRemoving("")), `${k.name} is removed.`).then(() => setRemoving(""))}>Remove</Button>
                      <Button variant="outline" className="h-8 cursor-pointer" onClick={() => setRemoving("")}>Keep</Button>
                    </span>
                  ) : (
                    <span className="inline-flex gap-1">
                      <button type="button" aria-label={`Rename ${k.name}`} className="cursor-pointer rounded-lg p-2 hover:bg-gray-100" onClick={() => { setEditing(k.id); setName(k.name); }}><Pencil className="h-4 w-4 text-gray-500" /></button>
                      <button type="button" aria-label={`Remove ${k.name}`} className="cursor-pointer rounded-lg p-2 hover:bg-gray-100" onClick={() => setRemoving(k.id)}><Trash2 className="h-4 w-4 text-gray-500" /></button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Pending>
  );
}

const blank = { id: "", name: "", kind: "", from: "", to: "", days: [] as string[], price: "", minStay: "", priority: "0", active: true };

function Rates({ say }: { say: Say }) {
  const live = useRates();
  const kinds = useKinds();
  const { current } = useProperty();
  const property = current?.id ?? "";
  const [form, setForm] = useState<typeof blank | null>(null);
  const [removing, setRemoving] = useState("");
  const run = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      say(done);
      live.reload();
    } catch (e) {
      say((e as Error).message, true);
    }
  };
  const open = (r?: RateRow) => setForm(r ? { id: r.id, name: r.name, kind: r.kind, from: r.from, to: r.to, days: r.days, price: String(r.price), minStay: r.minStay ? String(r.minStay) : "", priority: String(r.priority), active: r.active } : blank);
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form!, [k]: e.target.value });
  const ready = form && form.name.trim() && form.from && form.to && Number(form.price) > 0;
  return (
    <Pending live={live} what="the rates">
      <div className="mb-6 flex items-center justify-between">
        <p className="max-w-2xl text-sm text-gray-500">A rate changes what a night costs while it applies. When several apply, the highest priority wins, then the one that starts last; a room type's own rate comes before one for every room, and the room type's rate is the price when none applies.</p>
        <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" onClick={() => open()}><Plus className="mr-2 h-4 w-4" />Add Room Rate</Button>
      </div>
      {form && (
        <section className="mb-6 rounded-lg border border-gray-200 bg-white p-6" aria-label="Rate">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <label className="block text-sm text-gray-700"><span className="mb-2 block">Rate name <span className="text-red-500">*</span></span><input className={field} value={form.name} onChange={set("name")} maxLength={100} /></label>
            <label className="block text-sm text-gray-700">
              <span className="mb-2 block">Applies to</span>
              <select className={field} value={form.kind} onChange={set("kind")} disabled={Boolean(form.id)}>
                <option value="">All rooms</option>
                {kinds.data.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
              </select>
            </label>
            <label className="block text-sm text-gray-700"><span className="mb-2 block">Price a night <span className="text-red-500">*</span></span><input className={field} type="number" min="0" step="0.01" value={form.price} onChange={set("price")} /></label>
            <label className="block text-sm text-gray-700"><span className="mb-2 block">First day <span className="text-red-500">*</span></span><input className={field} type="date" value={form.from} onChange={set("from")} /></label>
            <label className="block text-sm text-gray-700"><span className="mb-2 block">Last day <span className="text-red-500">*</span></span><input className={field} type="date" value={form.to} onChange={set("to")} /></label>
            <label className="block text-sm text-gray-700"><span className="mb-2 block">Minimum stay (nights)</span><input className={field} type="number" min="1" max="60" value={form.minStay} onChange={set("minStay")} /></label>
            <label className="block text-sm text-gray-700"><span className="mb-2 block">Priority</span><input className={field} type="number" min="0" max="100" value={form.priority} onChange={set("priority")} /></label>
            <fieldset className="md:col-span-2">
              <legend className="mb-2 text-sm text-gray-700">Only on these days (none chosen means every day)</legend>
              <div className="flex flex-wrap gap-3">
                {DAYS.map(([d, label]) => (
                  <label key={d} className="flex cursor-pointer items-center gap-1 text-sm text-gray-700">
                    <input type="checkbox" checked={form.days.includes(d)} onChange={() => setForm({ ...form, days: form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d] })} />{label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={form.active} onChange={() => setForm({ ...form, active: !form.active })} />Active</label>
          </div>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" className="h-9 cursor-pointer" onClick={() => setForm(null)}>Cancel</Button>
            <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={!ready} onClick={() => run(() => saveRate({ property, ...(form.id && { id: form.id }), name: form.name, kind: form.kind, from: form.from, to: form.to, days: form.days, price: Number(form.price), minStay: Number(form.minStay) || 1, priority: Number(form.priority) || 0, active: form.active }).then(() => setForm(null)), `${form.name.trim()} is saved.`)}>Save Rate</Button>
          </div>
        </section>
      )}
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-500">
            <tr>
              <th className="px-4 py-3 font-normal">Rate</th>
              <th className="px-4 py-3 font-normal">Room type</th>
              <th className="px-4 py-3 font-normal">Dates</th>
              <th className="px-4 py-3 font-normal">Price a night</th>
              <th className="px-4 py-3 font-normal">Status</th>
              <th className="px-4 py-3 text-right font-normal">Actions</th>
            </tr>
          </thead>
          <tbody>
            {live.data.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">No rates yet. Every night is priced at its room type's rate.</td></tr>}
            {live.data.map((r) => (
              <tr key={r.id} className="border-t border-gray-200">
                <td className="px-4 py-3 text-gray-900">{r.name}{r.days.length > 0 && <span className="block text-xs text-gray-500">{r.days.map((d) => d.slice(0, 3).toLowerCase()).join(", ")}</span>}{r.minStay > 0 && <span className="block text-xs text-gray-500">{r.minStay}+ nights</span>}</td>
                <td className="px-4 py-3 text-gray-900">{r.kindName}</td>
                <td className="px-4 py-3 text-gray-900">{r.from} to {r.to}</td>
                <td className="px-4 py-3 text-gray-900">{money(r.currency, r.price)}{!r.nightly && <span className="block text-xs text-gray-500">Not a nightly rate; not used for prices</span>}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${r.active ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}>{r.active ? "Active" : "Off"}</span></td>
                <td className="px-4 py-3 text-right">
                  {removing === r.id ? (
                    <span className="inline-flex items-center gap-2">
                      <Button className="h-8 cursor-pointer bg-red-600 text-white hover:bg-red-700" onClick={() => run(() => removeRate(r.id), `${r.name} is removed.`).then(() => setRemoving(""))}>Remove</Button>
                      <Button variant="outline" className="h-8 cursor-pointer" onClick={() => setRemoving("")}>Keep</Button>
                    </span>
                  ) : (
                    <span className="inline-flex gap-1">
                      <button type="button" aria-label={`Edit ${r.name}`} className="cursor-pointer rounded-lg p-2 hover:bg-gray-100" onClick={() => open(r)}><Pencil className="h-4 w-4 text-gray-500" /></button>
                      <button type="button" aria-label={`Remove ${r.name}`} className="cursor-pointer rounded-lg p-2 hover:bg-gray-100" onClick={() => setRemoving(r.id)}><Trash2 className="h-4 w-4 text-gray-500" /></button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Pending>
  );
}

const GUEST_EMAILS: [keyof GuestEmails, string, string][] = [
  ["BOOKED", "Booking received", "When a booking is made and still waits to be confirmed."],
  ["CONFIRMED", "Booking confirmed", "When a booking is confirmed (a booking taken at the desk is confirmed straight away)."],
  ["CHECKED_IN", "Check-in", "A welcome when the guest is checked in."],
  ["CHECKED_OUT", "Check-out", "A thank-you with the bill when the guest is checked out."],
  ["CANCELLATION", "Cancellation", "When a booking is cancelled. At the desk, the box on the cancel pop-up still decides for that booking."],
];

function GuestEmailSwitches({ say }: { say: Say }) {
  const live = useGuestEmails();
  const saved = live.data[0];
  return <Pending live={live} what="the guest emails">{saved && <GuestEmailForm key={JSON.stringify(saved)} saved={saved} say={say} reload={live.reload} />}</Pending>;
}

function GuestEmailForm({ saved, say, reload }: { saved: GuestEmails; say: Say; reload: () => void }) {
  const [on, setOn] = useState<GuestEmails>(saved);
  const [busy, setBusy] = useState(false);
  const changed = GUEST_EMAILS.some(([k]) => on[k] !== saved[k]);
  const apply = async () => {
    setBusy(true);
    try {
      await saveGuestEmails(on);
      say("The guest emails are saved.");
      reload();
    } catch (e) {
      say((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="max-w-2xl rounded-lg border border-gray-200 bg-white p-6">
      <h3 className="mb-1 text-sm text-gray-900">Emails to the guest</h3>
      <p className="mb-4 text-sm text-gray-500">Sent by themselves, to the email on the booking, as the booking moves along. A booking with no email is skipped. Each one sent is noted in the booking's history.</p>
      <div className="space-y-3">
        {GUEST_EMAILS.map(([k, name, note]) => (
          <label key={k} className="flex items-start gap-3 text-sm text-gray-700">
            <input type="checkbox" className="mt-1" checked={on[k]} onChange={(e) => setOn({ ...on, [k]: e.target.checked })} aria-label={name} />
            <span><span className="block text-gray-900">{name}</span><span className="text-gray-500">{note}</span></span>
          </label>
        ))}
      </div>
      <Button className="mt-4 h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy || !changed} onClick={apply}>{busy ? "Saving…" : "Save Emails"}</Button>
    </section>
  );
}

const GUEST_TEXTS: ["ASSIGNED" | "MOVED", string, string][] = [
  ["ASSIGNED", "Room given", "When a guest is given a room with their booking, such as a walk-in at the desk."],
  ["MOVED", "Room changed", "When a guest's stay is moved to another room, naming the old and the new room."],
];

function GuestTextSwitches({ say }: { say: Say }) {
  const live = useGuestTexts();
  const saved = live.data[0];
  return <Pending live={live} what="the guest texts">{saved && <GuestTextForm key={JSON.stringify(saved)} saved={saved} say={say} reload={live.reload} />}</Pending>;
}

function GuestTextForm({ saved, say, reload }: { saved: GuestTexts; say: Say; reload: () => void }) {
  const [on, setOn] = useState({ ASSIGNED: saved.ASSIGNED, MOVED: saved.MOVED });
  const [busy, setBusy] = useState(false);
  const changed = GUEST_TEXTS.some(([k]) => on[k] !== saved[k]);
  const apply = async () => {
    setBusy(true);
    try {
      await saveGuestTexts(on);
      say("The guest texts are saved.");
      reload();
    } catch (e) {
      say((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="max-w-2xl rounded-lg border border-gray-200 bg-white p-6">
      <h3 className="mb-1 text-sm text-gray-900">Texts to the guest</h3>
      <p className="mb-4 text-sm text-gray-500">Sent by themselves, to the phone number on the booking. A guest with no usable number is skipped. Each one sent is noted in the booking's history.</p>
      <p role="status" className={`mb-4 rounded-md px-3 py-2 text-sm ${saved.connected ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"}`}>
        {saved.connected ? "A text provider is connected: texts that are switched on are sent." : "No text provider is connected yet, so nothing is sent, whatever is switched on here. Once one is connected, these switches take effect."}
      </p>
      <div className="space-y-3">
        {GUEST_TEXTS.map(([k, name, note]) => (
          <label key={k} className="flex items-start gap-3 text-sm text-gray-700">
            <input type="checkbox" className="mt-1" checked={on[k]} onChange={(e) => setOn({ ...on, [k]: e.target.checked })} aria-label={name} />
            <span><span className="block text-gray-900">{name}</span><span className="text-gray-500">{note}</span></span>
          </label>
        ))}
      </div>
      <Button className="mt-4 h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy || !changed} onClick={apply}>{busy ? "Saving…" : "Save Texts"}</Button>
    </section>
  );
}

function Policy({ say }: { say: Say }) {
  const live = usePolicy();
  const page = live.data[0];
  return (
    <div className="space-y-6">
      <RuleForm say={say} />
      <Pending live={live} what="the cancellation policy">{page && <PolicyForm key={JSON.stringify(page)} page={page} say={say} saved={live.reload} />}</Pending>
    </div>
  );
}

/** What is refunded: how long before check-in a stay can be cancelled free, and the share of the payment that goes back after that. */
function RuleForm({ say }: { say: Say }) {
  const live = useCancellationRule();
  const rule = live.data[0];
  return <Pending live={live} what="the cancellation rule">{rule && <RuleFields key={`${rule.freeHours}/${rule.lateRefundPercent}/${rule.checkInHour}`} rule={rule} say={say} saved={live.reload} />}</Pending>;
}

function RuleFields({ rule, say, saved }: { rule: { freeHours: number; lateRefundPercent: number; checkInHour: number }; say: Say; saved: () => void }) {
  const [hours, setHours] = useState(String(rule.freeHours));
  const [percent, setPercent] = useState(String(rule.lateRefundPercent));
  const [opens, setOpens] = useState(String(rule.checkInHour));
  const [busy, setBusy] = useState(false);
  const o = Number(opens);
  const h = Number(hours);
  const p = Number(percent);
  const valid = opens.trim() !== "" && Number.isInteger(o) && o >= 0 && o <= 23 && hours.trim() !== "" && percent.trim() !== "" && Number.isInteger(h) && h >= 0 && h <= 720 && Number.isInteger(p) && p >= 0 && p <= 100;
  const apply = async () => {
    setBusy(true);
    try {
      await saveCancellationRule({ freeHours: h, lateRefundPercent: p, checkInHour: o });
      say("The cancellation rule is saved. Bookings already made keep the deadline they were given.");
      saved();
    } catch (e) {
      say((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="max-w-2xl rounded-lg border border-gray-200 bg-white p-6">
      <h3 className="mb-1 text-sm text-gray-900">What is refunded</h3>
      <p className="mb-4 text-sm text-gray-500">A guest can cancel free until this many hours before check-in. After that, only the share below of what they paid goes back.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Check-in opens (hour, 0 to 23)</span><input className={field} inputMode="numeric" value={opens} onChange={(e) => setOpens(e.target.value)} /></label>
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Free cancellation until (hours before check-in)</span><input className={field} inputMode="numeric" value={hours} onChange={(e) => setHours(e.target.value)} /></label>
        <label className="block text-sm text-gray-700"><span className="mb-2 block">Refunded after that (% of what was paid)</span><input className={field} inputMode="numeric" value={percent} onChange={(e) => setPercent(e.target.value)} /></label>
      </div>
      <Button className="mt-4 h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy || !valid} onClick={apply}>{busy ? "Saving…" : "Save Rule"}</Button>
    </section>
  );
}

function PolicyForm({ page, say, saved }: { page: { saved: boolean; sections: { title: string; body: string }[] }; say: Say; saved: () => void }) {
  const [sections, setSections] = useState(page.sections);
  const [busy, setBusy] = useState(false);
  const set = (i: number, k: "title" | "body", v: string) => setSections(sections.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  const apply = async () => {
    setBusy(true);
    try {
      await savePolicy(sections);
      say("The cancellation policy is saved.");
      saved();
    } catch (e) {
      say((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm text-gray-500">These are the words guests read on the website. What is refunded follows the rule above. Editing the words does not change it, so keep them in step.</p>
      {sections.map((s, i) => (
        <section key={i} className="rounded-lg border border-gray-200 bg-white p-6">
          <label className="mb-4 block text-sm text-gray-700"><span className="mb-2 block">Section {i + 1} title</span><input className={field} value={s.title} onChange={(e) => set(i, "title", e.target.value)} maxLength={150} /></label>
          <label className="block text-sm text-gray-700"><span className="mb-2 block">Section {i + 1} text</span><textarea className={field} rows={4} value={s.body} onChange={(e) => set(i, "body", e.target.value)} maxLength={20000} /></label>
          {sections.length > 1 && <Button variant="outline" className="mt-3 h-8 cursor-pointer" onClick={() => setSections(sections.filter((_, j) => j !== i))}>Remove section {i + 1}</Button>}
        </section>
      ))}
      <div className="flex gap-2">
        <Button variant="outline" className="h-9 cursor-pointer" onClick={() => setSections([...sections, { title: "", body: "" }])}>Add section</Button>
        <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={busy || sections.some((s) => !s.title.trim() || !s.body.trim())} onClick={apply}>{busy ? "Saving…" : "Save Policy"}</Button>
      </div>
    </div>
  );
}
