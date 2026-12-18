import { useEffect, useState } from "react";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import { Pending, changePassword, saveAccount, useAccount, type Account } from "../data/frontdesk";
import { Button } from "../proto/components/ui/button";

const field = "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand";
const TABS = ["Profile", "Privacy and Security"] as const;

/** The signed-in person's own details and password. The email is how they sign in and the role is given by an administrator, so both are read-only. */
export default function AccountSettings() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Profile");
  const live = useAccount();
  return (
    <div className="min-h-full bg-white p-6">
      <div className="mb-8">
        <h1 className="mb-2 text-gray-900">Account Settings</h1>
        <p className="text-sm text-gray-500">Manage your details and password.</p>
      </div>
      <div className="mb-8 flex gap-8 border-b border-gray-200">
        {TABS.map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`relative cursor-pointer pb-3 text-sm ${tab === t ? "text-brand" : "text-gray-500 hover:text-gray-700"}`}>
            {t}
            {tab === t && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand" />}
          </button>
        ))}
      </div>
      <Pending live={live} what="your account">
        {live.data[0] && (tab === "Profile" ? <Profile account={live.data[0]} saved={live.reload} /> : <Password />)}
      </Pending>
    </div>
  );
}

function Profile({ account, saved }: { account: Account; saved: () => void }) {
  const [form, setForm] = useState({ firstName: account.firstName, lastName: account.lastName, phone: account.phone });
  const [state, setState] = useState<{ busy: boolean; message?: string; failed?: boolean }>({ busy: false });
  // A fresh read (after saving) is what the form starts from again.
  useEffect(() => setForm({ firstName: account.firstName, lastName: account.lastName, phone: account.phone }), [account]);
  const changed = form.firstName !== account.firstName || form.lastName !== account.lastName || form.phone !== account.phone;
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });
  const apply = async () => {
    setState({ busy: true });
    try {
      await saveAccount(form);
      setState({ busy: false, message: "Your details are saved." });
      saved();
    } catch (e) {
      setState({ busy: false, failed: true, message: (e as Error).message });
    }
  };
  return (
    <div className="max-w-2xl rounded-lg border border-gray-200 bg-white p-6">
      <div className="mb-6 flex items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
          <User className="h-8 w-8 text-gray-400" />
        </div>
        <div>
          <p className="text-gray-900">{`${account.firstName} ${account.lastName}`.trim() || account.email}</p>
          <p className="text-sm text-gray-500">{account.role || "No role yet"}</p>
        </div>
      </div>
      <div className="space-y-4">
        <label className="block text-sm text-gray-700">
          <span className="mb-2 block">First Name <span className="text-red-500">*</span></span>
          <input className={field} value={form.firstName} onChange={set("firstName")} maxLength={100} />
        </label>
        <label className="block text-sm text-gray-700">
          <span className="mb-2 block">Last Name <span className="text-red-500">*</span></span>
          <input className={field} value={form.lastName} onChange={set("lastName")} maxLength={100} />
        </label>
        <label className="block text-sm text-gray-700">
          <span className="mb-2 block">Email</span>
          <input className={`${field} bg-gray-50 text-gray-500`} value={account.email} readOnly aria-readonly="true" />
          <span className="mt-1 block text-xs text-gray-500">This is how you sign in. Ask an administrator to change it.</span>
        </label>
        <label className="block text-sm text-gray-700">
          <span className="mb-2 block">Phone Number</span>
          <input className={field} value={form.phone} onChange={set("phone")} maxLength={20} />
        </label>
        <label className="block text-sm text-gray-700">
          <span className="mb-2 block">Role</span>
          <input className={`${field} bg-gray-50 text-gray-500`} value={account.role} readOnly aria-readonly="true" />
        </label>
      </div>
      {state.message && (
        <p role={state.failed ? "alert" : "status"} className={`mt-4 text-sm ${state.failed ? "text-red-600" : "text-green-700"}`}>
          {state.message}
        </p>
      )}
      <div className="mt-6 flex items-center gap-3">
        <Button variant="outline" className="h-9 cursor-pointer" disabled={!changed || state.busy} onClick={() => { setForm({ firstName: account.firstName, lastName: account.lastName, phone: account.phone }); setState({ busy: false }); }}>
          Discard
        </Button>
        <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={!changed || state.busy || !form.firstName.trim() || !form.lastName.trim()} onClick={apply}>
          {state.busy ? "Saving…" : "Apply Changes"}
        </Button>
      </div>
    </div>
  );
}

function Password() {
  const blank = { currentPassword: "", newPassword: "", confirmPassword: "" };
  const [form, setForm] = useState(blank);
  const [shown, setShown] = useState({ currentPassword: false, newPassword: false, confirmPassword: false });
  const [state, setState] = useState<{ busy: boolean; message?: string; failed?: boolean }>({ busy: false });
  const rows: { key: keyof typeof blank; label: string }[] = [
    { key: "currentPassword", label: "Current Password" },
    { key: "newPassword", label: "New Password" },
    { key: "confirmPassword", label: "Confirm New Password" },
  ];
  const mismatch = form.confirmPassword !== "" && form.newPassword !== form.confirmPassword;
  const ready = form.currentPassword !== "" && form.newPassword.length >= 8 && !mismatch && form.confirmPassword !== "";
  const apply = async () => {
    setState({ busy: true });
    try {
      await changePassword(form);
      setForm(blank);
      setState({ busy: false, message: "Your password is changed." });
    } catch (e) {
      setState({ busy: false, failed: true, message: (e as Error).message });
    }
  };
  return (
    <div className="max-w-2xl rounded-lg border border-gray-200 bg-white p-6">
      <h3 className="mb-1 text-gray-900">Change Password</h3>
      <p className="mb-6 text-sm text-gray-500">Use at least 8 characters.</p>
      <div className="space-y-4">
        {rows.map(({ key, label }) => (
          <label key={key} className="block text-sm text-gray-700">
            <span className="mb-2 block">{label}<span className="text-red-500">*</span></span>
            <span className="relative block">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input type={shown[key] ? "text" : "password"} autoComplete={key === "currentPassword" ? "current-password" : "new-password"} className={`${field} pl-10 pr-10`} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
              <button type="button" aria-label={`${shown[key] ? "Hide" : "Show"} ${label.toLowerCase()}`} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-gray-400" onClick={() => setShown({ ...shown, [key]: !shown[key] })}>
                {shown[key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
          </label>
        ))}
      </div>
      {mismatch && <p className="mt-3 text-sm text-red-600">The new password and its confirmation are not the same.</p>}
      {state.message && (
        <p role={state.failed ? "alert" : "status"} className={`mt-4 text-sm ${state.failed ? "text-red-600" : "text-green-700"}`}>
          {state.message}
        </p>
      )}
      <div className="mt-6">
        <Button className="h-9 cursor-pointer bg-brand text-white hover:bg-brand/90" disabled={!ready || state.busy} onClick={apply}>
          {state.busy ? "Changing…" : "Change Password"}
        </Button>
      </div>
    </div>
  );
}
