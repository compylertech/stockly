// @ts-nocheck
import { Pending, createRoom, useProperty, useRoomTypes } from "../../data/frontdesk";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useNavigate } from "../../compat/router";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";

const SELECT = "h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900";

export default function AddNewRoom() {
  const live = useRoomTypes();
  return (
    <Pending live={live} what="room types">
      <AddRoomView types={live.data} />
    </Pending>
  );
}

function AddRoomView({ types }) {
  const navigate = useNavigate();
  const { current } = useProperty();
  const [form, setForm] = useState({ name: "", kind: "", floor: "", status: "AVAILABLE", housekeeping: "CLEAN" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const change = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const chosen = types.find((t) => t.id === form.kind);

  const save = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.kind) return setProblem("Enter the room's name and choose its type.");
    setBusy(true);
    setProblem("");
    try {
      const made = await createRoom({ property: current.id, kind: form.kind, name: form.name, ...(form.floor.trim() !== "" && { floor: Number(form.floor) }), status: form.status, housekeeping: form.housekeeping });
      if (made.warning) window.alert(made.warning);
      navigate("/room/" + made.id);
    } catch (e) {
      setProblem(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-6 h-[72px] flex items-center gap-3">
        <button onClick={() => navigate("/room-status")} aria-label="Back to rooms" className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
          <ChevronLeft className="w-5 h-5 text-gray-700" />
        </button>
        <h1 className="text-gray-900">Add New Room</h1>
      </div>
      <form onSubmit={save} noValidate className="p-6 max-w-3xl">
        {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}
        {types.length === 0 && <p className="mb-4 text-sm text-gray-600">This property has no room types yet, so a room can't be added here.</p>}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-gray-900 mb-6">Room Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm text-gray-900 mb-1" htmlFor="new-name">Room name or number</label>
              <Input id="new-name" value={form.name} onChange={change("name")} maxLength={150} className="bg-white border-gray-200" />
            </div>
            <div>
              <label className="block text-sm text-gray-900 mb-1" htmlFor="new-kind">Room type</label>
              <select id="new-kind" value={form.kind} onChange={change("kind")} className={SELECT}>
                <option value="">Choose a room type</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {chosen && <p className="mt-1 text-xs text-gray-500">{[chosen.rate, "sleeps " + chosen.maxGuests, chosen.bed && chosen.bed + " bed"].filter(Boolean).join(" · ") + ". The room takes these from its type."}</p>}
            </div>
            <div>
              <label className="block text-sm text-gray-900 mb-1" htmlFor="new-floor">Floor</label>
              <Input id="new-floor" type="number" min="-5" max="200" step="1" value={form.floor} onChange={change("floor")} className="bg-white border-gray-200" />
            </div>
            <div>
              <label className="block text-sm text-gray-900 mb-1" htmlFor="new-status">Availability status</label>
              <select id="new-status" value={form.status} onChange={change("status")} className={SELECT}>
                <option value="AVAILABLE">Available</option>
                <option value="MAINTENANCE">Out of service</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-900 mb-1" htmlFor="new-housekeeping">Housekeeping</label>
              <select id="new-housekeeping" value={form.housekeeping} onChange={change("housekeeping")} className={SELECT}>
                <option value="CLEAN">Clean</option>
                <option value="CLEANING">Being cleaned</option>
                <option value="INSPECTED">Inspected</option>
              </select>
            </div>
          </div>
        </div>
        <div className="mt-6 flex gap-3">
          <Button type="submit" disabled={busy || types.length === 0} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">Add room</Button>
          <Button type="button" variant="outline" onClick={() => navigate("/room-status")} className="cursor-pointer">Cancel</Button>
        </div>
      </form>
    </div>
  );
}
