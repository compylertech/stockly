import { useEffect, useState } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { Pending, saveHotel, useAccount, useHotel, type Hotel } from "../data/frontdesk";
import RolesTab from "./RolesTab";
import RoomsAndRatesTab from "./RoomsAndRatesTab";
import UsersTab from "./UsersTab";
import { Button } from "../proto/components/ui/button";

const field = "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand";
const TABS = ["Hotel Information", "Room type & Rate", "Users", "Roles and Permissions"] as const;
/** Who sees the Users and Roles tabs: administrators, because they decide who gets in. */
const ADMIN_ONLY: readonly string[] = ["Users", "Roles and Permissions"];

/** The hotel's own settings. Tabs come back here as each is connected (docs/frontdesk/AUDIT.md, step 8). */
export default function OrganisationSettings() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Hotel Information");
  const live = useHotel();
  const account = useAccount();
  const tabs = TABS.filter((t) => !ADMIN_ONLY.includes(t) || account.data[0]?.admin);
  return (
    <div className="min-h-full bg-white p-6">
      <div className="mb-8">
        <h1 className="mb-2 text-gray-900">Organisation Settings</h1>
        <p className="text-sm text-gray-500">Manage your hotel's details.</p>
      </div>
      <div className="mb-8 flex gap-8 border-b border-gray-200">
        {tabs.map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`relative cursor-pointer pb-3 text-sm ${tab === t ? "text-brand" : "text-gray-500 hover:text-gray-700"}`}>
            {t}
            {tab === t && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />}
          </button>
        ))}
      </div>
      <Pending live={live} what="the hotel's details">
        {live.data[0] && tab === "Hotel Information" && <HotelInformation hotel={live.data[0]} saved={live.reload} />}
        {live.data[0] && tab === "Room type & Rate" && <RoomsAndRatesTab admin={Boolean(account.data[0]?.admin)} />}
        {live.data[0] && tab === "Users" && tabs.includes("Users") && <UsersTab property={live.data[0].id} />}
        {tab === "Roles and Permissions" && tabs.includes("Roles and Permissions") && <RolesTab />}
      </Pending>
    </div>
  );
}

type Form = Omit<Hotel, "id" | "hasAddress">;
const formOf = (h: Hotel): Form => ({ name: h.name, description: h.description, address1: h.address1, address2: h.address2, city: h.city, state: h.state, country: h.country, postalCode: h.postalCode, phone: h.phone, email: h.email });

function HotelInformation({ hotel, saved }: { hotel: Hotel; saved: () => void }) {
  const [form, setForm] = useState<Form>(formOf(hotel));
  const [state, setState] = useState<{ busy: boolean; message?: string; failed?: boolean }>({ busy: false });
  // A fresh read (after saving, or after switching property) is what the form starts from again.
  useEffect(() => setForm(formOf(hotel)), [hotel]);
  const original = formOf(hotel);
  const changed = (Object.keys(form) as (keyof Form)[]).some((k) => form[k] !== original[k]);
  const set = (key: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value });
  const apply = async () => {
    setState({ busy: true });
    try {
      await saveHotel({ ...form, id: hotel.id, property: hotel.id });
      setState({ busy: false, message: "The hotel's details are saved." });
      saved();
    } catch (e) {
      setState({ busy: false, failed: true, message: (e as Error).message });
    }
  };
  const input = (key: keyof Form, label: string, props: { required?: boolean; max: number; type?: string } = { max: 100 }) => (
    <label className="block text-sm text-gray-700">
      <span className="mb-2 block">{label}{props.required && <span className="text-red-500"> *</span>}</span>
      <input className={field} type={props.type ?? "text"} value={form[key]} onChange={set(key)} maxLength={props.max} />
    </label>
  );
  const place = [form.address1, form.address2, [form.city, form.state].filter(Boolean).join(", "), [form.postalCode, form.country].filter(Boolean).join(" ")].filter(Boolean);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h3 className="mb-4 text-gray-900">Basic Information</h3>
          <div className="space-y-4">
            {input("name", "Hotel Name", { required: true, max: 200 })}
            <label className="block text-sm text-gray-700">
              <span className="mb-2 block">Description</span>
              <textarea className={field} rows={4} value={form.description} onChange={set("description")} maxLength={2000} />
            </label>
          </div>
        </section>
        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h3 className="mb-4 text-gray-900">Location</h3>
          <div className="space-y-4">
            {input("address1", "Street Address", { max: 255 })}
            {input("address2", "Address Line 2", { max: 255 })}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {input("city", "City")}
              {input("state", "State / Region")}
              {input("country", "Country")}
              {input("postalCode", "Postal Code", { max: 20 })}
            </div>
          </div>
        </section>
        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h3 className="mb-4 text-gray-900">Contact Information</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {input("phone", "Phone Number", { max: 30, type: "tel" })}
            {input("email", "Email", { max: 255, type: "email" })}
          </div>
        </section>
        {state.message && (
          <p role={state.failed ? "alert" : "status"} className={`text-sm ${state.failed ? "text-red-600" : "text-green-700"}`}>
            {state.message}
          </p>
        )}
        <div className="flex items-center gap-3">
          <Button variant="outline" className="h-9 cursor-pointer" disabled={!changed || state.busy} onClick={() => { setForm(original); setState({ busy: false }); }}>
            Discard
          </Button>
          <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={!changed || state.busy || !form.name.trim()} onClick={apply}>
            {state.busy ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </div>
      <aside className="h-fit rounded-lg border border-gray-200 bg-white p-6" aria-label="Hotel Preview">
        <h3 className="mb-6 text-gray-900">Hotel Preview</h3>
        <h4 className="mb-4 text-gray-900">{form.name || "Hotel name"}</h4>
        {form.description && <p className="mb-4 text-sm text-gray-500">{form.description}</p>}
        <ul className="space-y-3 text-sm text-gray-700">
          <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />{place.length ? <span>{place.map((line, i) => <span key={i} className="block">{line}</span>)}</span> : <span className="text-gray-400">No address yet</span>}</li>
          <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />{form.phone || <span className="text-gray-400">No phone yet</span>}</li>
          <li className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />{form.email || <span className="text-gray-400">No email yet</span>}</li>
        </ul>
      </aside>
    </div>
  );
}
