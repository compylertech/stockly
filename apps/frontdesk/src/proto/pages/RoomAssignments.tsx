// @ts-nocheck
import { MonthPicker, RoomTimeline } from "@stockly/ui";
import { useState } from "react";
import { useNavigate } from "../../compat/router";
import { Baby, Search, Users } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { toneSurface } from "../lib/status-tone";
import { moveStay, useAccess, Pending, useCalendar } from "../../data/frontdesk";

const TONES = { confirmed: "success", "checked-in": "info", "checked-out": "neutral", reserved: "warning" };
const dateOf = (iso) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const isoOf = (date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const shown = (iso) => dateOf(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default function RoomAssignments() {
  const live = useCalendar();
  return (
    <Pending live={live} what="the calendar">
      <RoomAssignmentsView calendar={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

function RoomAssignmentsView({ calendar, reload }) {
  const navigate = useNavigate();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [channel, setChannel] = useState("all");
  const [collapsed, setCollapsed] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [picked, setPicked] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [sure, setSure] = useState(false);
  const access = useAccess();
  const [notice, setNotice] = useState("");
  if (!calendar) return null;

  const channels = [...new Set(calendar.stays.map((s) => s.channel))].sort();
  const stays = calendar.stays.filter((s) => channel === "all" || s.channel === channel);
  const wanted = search.trim().toLowerCase();
  // A search keeps a room by its own name, or by the name of a guest staying in it.
  const found = (room) => !wanted || room.name.toLowerCase().includes(wanted) || stays.some((s) => s.roomId === room.id && s.guest.toLowerCase().includes(wanted));
  const categories = calendar.types
    .filter((t) => type === "all" || t.name === type)
    .map((t) => ({ name: t.name, rooms: t.rooms.filter(found) }))
    .filter((t) => t.rooms.length > 0);
  const rooms = calendar.types.flatMap((t) => t.rooms);
  const stay = calendar.stays.find((s) => s.id === picked);
  const roomName = (id) => rooms.find((r) => r.id === id)?.name ?? "";
  const pick = (id) => {
    setPicked(id);
    setTarget("");
    setSure(false);
    setProblem("");
    setNotice("");
  };
  const move = async () => {
    setBusy(true);
    setProblem("");
    try {
      await moveStay(stay.id, target);
      setNotice(stay.guest + " moved to " + roomName(target) + ".");
      setPicked("");
      reload();
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
      setSure(false);
    }
  };

  return (
    <div className="bg-surface-subtle min-h-full p-8">
      <div className="mb-6">
        <MonthPicker
          year={year}
          month={month}
          onYear={(step) => setYear(year + step)}
          onMonth={(m, y) => (setMonth(m), setYear(y))}
          yearClassName="border-brand bg-teal-700 text-white hover:bg-teal-800"
          monthClassName="border-green-200 bg-green-50 text-brand"
          arrowClassName="text-brand"
        />
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-4">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input aria-label="Search guests and rooms" placeholder="Search guests or rooms..." value={search} onChange={(e) => setSearch(e.target.value)} className="bg-white pl-9" />
        </div>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger aria-label="Room type" className="w-48 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Room Types</SelectItem>
            {calendar.types.map((t) => <SelectItem key={t.name} value={t.name}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={channel} onValueChange={setChannel}>
          <SelectTrigger aria-label="Booking channel" className="w-48 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Channels</SelectItem>
            {channels.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {notice && <div role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-brand">{notice}</div>}
      {!stay && <p className="mb-4 text-sm text-gray-600">Choose a stay to move it to another room.</p>}
      {stay && (
        <div className="mb-4 rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-900">{stay.guest + ", " + roomName(stay.roomId) + ", " + shown(stay.from) + " to " + shown(stay.to)}</p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            {stay.moveTo.length > 0 && access.moveRooms ? (
              <>
                <div>
                  <label className="mb-1 block text-sm text-gray-900" htmlFor="assign-room">Move to</label>
                  <select id="assign-room" value={target} onChange={(e) => (setTarget(e.target.value), setSure(false))} className="h-9 w-64 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900">
                    <option value="">Choose a room</option>
                    {stay.moveTo.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <Button disabled={busy || !target || sure} onClick={() => setSure(true)} className="cursor-pointer bg-teal-700 text-white hover:bg-teal-800">Move</Button>
              </>
            ) : (
              <p className="text-sm text-gray-600">{!access.moveRooms ? "You do not have permission to move guests to another room." : stay.status === "checked-in" || stay.status === "checked-out" ? "This stay has already started, so it keeps its room." : "No other room is free in these dates."}</p>
            )}
            <Button variant="outline" onClick={() => navigate("/booking/" + stay.bookingId)} className="cursor-pointer">Open booking</Button>
            <Button variant="ghost" onClick={() => pick("")} className="cursor-pointer">Close</Button>
          </div>
          {sure && target && (
            <div role="alertdialog" aria-label="Confirm the room change" className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3">
              <p className="text-sm text-gray-900">{"Move " + stay.guest + " from " + roomName(stay.roomId) + " to " + roomName(target) + " for " + shown(stay.from) + " to " + shown(stay.to) + "?"}</p>
              <div className="mt-2 flex gap-2">
                <Button disabled={busy} onClick={move} className="cursor-pointer bg-teal-700 text-white hover:bg-teal-800">Yes, move</Button>
                <Button variant="outline" disabled={busy} onClick={() => setSure(false)} className="cursor-pointer">No, keep the room</Button>
              </div>
            </div>
          )}
          {problem && <p role="alert" className="mt-3 text-sm text-pill-danger-fg">{problem}</p>}
        </div>
      )}

      {categories.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-white p-8 text-center text-sm text-gray-600">{calendar.types.length ? "No rooms match." : "This property has no rooms yet."}</p>
      ) : (
        <RoomTimeline
          year={year}
          month={month}
          categories={categories}
          expanded={categories.map((c) => c.name).filter((n) => !collapsed.includes(n))}
          onToggle={(n) => setCollapsed(collapsed.includes(n) ? collapsed.filter((c) => c !== n) : [...collapsed, n])}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          selectedDayClassName="bg-teal-800 text-white"
          hoverDayClassName="hover:bg-teal-700 hover:text-white"
          stays={stays.map((stay) => ({
            id: stay.id,
            roomId: stay.roomId,
            start: dateOf(stay.from),
            end: dateOf(stay.to),
            className: toneSurface(TONES[stay.status]),
            onClick: () => pick(stay.id),
            children: (
              <>
                <div className="mb-1 truncate text-gray-900">{stay.guest}</div>
                <div className="flex items-center gap-3 text-gray-600">
                  <div className="flex items-center gap-1"><Users className="h-3 w-3" /><span>{stay.adults}</span></div>
                  <div className="flex items-center gap-1"><Baby className="h-3 w-3" /><span>{stay.children}</span></div>
                </div>
              </>
            ),
          }))}
        />
      )}
    </div>
  );
}
