// @ts-nocheck
import { MonthPicker, RoomTimeline } from "@stockly/ui";
import { useState } from "react";
import { useNavigate } from "../../compat/router";
import { Baby, Search, Users } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { toneSurface } from "../lib/status-tone";
import DailyView from "../../daily/DailyView";
import { Pending, useCalendar } from "../../data/frontdesk";

const TONES = { confirmed: "success", "checked-in": "info", "checked-out": "neutral", reserved: "warning" };
const dateOf = (iso) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const isoOf = (date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const shown = (iso) => dateOf(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default function FrontDesk() {
  const live = useCalendar();
  return (
    <Pending live={live} what="the calendar">
      <FrontDeskView calendar={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

function FrontDeskView({ calendar, reload }) {
  const navigate = useNavigate();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [channel, setChannel] = useState("all");
  const [collapsed, setCollapsed] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [view, setView] = useState("month");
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

  return (
    <div className="bg-surface-subtle min-h-full p-8">
      <div role="tablist" aria-label="Calendar view" className="mb-6 flex gap-2 border-b border-gray-200">
        {[["month", "General view"], ["day", "Daily view"]].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)} className={"-mb-px cursor-pointer border-b-2 px-4 py-2 text-sm " + (view === key ? "border-teal-700 text-teal-800" : "border-transparent text-gray-500 hover:text-gray-700")}>{label}</button>
        ))}
      </div>
      {view === "day" ? <DailyView calendar={calendar} stays={stays} onOpen={(id) => navigate("/booking/" + id)} onNew={() => navigate("/add-new-booking")} /> : (
      <>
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
          canAdd={(date) => isoOf(date) >= isoOf(new Date())}
          onAdd={channel === "all" ? (roomId, date) => navigate("/add-new-booking?room=" + roomId + "&checkIn=" + isoOf(date)) : undefined}
          stays={stays.map((stay) => ({
            id: stay.id,
            roomId: stay.roomId,
            start: dateOf(stay.from),
            end: dateOf(stay.to),
            className: toneSurface(TONES[stay.status]),
            onClick: () => navigate("/booking/" + stay.bookingId),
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
      </>
      )}
    </div>
  );
}
