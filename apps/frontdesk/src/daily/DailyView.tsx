import { useState } from "react";
import { BedDouble, ChevronLeft, ChevronRight, LogIn, LogOut } from "lucide-react";
import type { Calendar, CalendarStay } from "../data/frontdesk";
import { isoDay } from "../dailyReport";

type Kind = "arrivals" | "departures" | "inhouse";
const STATUS = { reserved: "Awaiting confirmation", confirmed: "Confirmed", "checked-in": "Checked in", "checked-out": "Checked out" } as const;
const LOOK: Record<Kind, { label: string; icon: typeof LogIn; empty: string }> = {
  arrivals: { label: "Arrivals", icon: LogIn, empty: "Nobody arrives on this day." },
  departures: { label: "Departures", icon: LogOut, empty: "Nobody leaves on this day." },
  inhouse: { label: "In house", icon: BedDouble, empty: "Nobody is staying on this day." },
};

const addDays = (iso: string, n: number) => isoDay(new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)) + n));
const long = (iso: string) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const short = (iso: string) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** Who arrives, leaves and stays on one day: the rooms' stays, sorted into three lists, one of them shown at a time. */
export function dayLists(stays: CalendarStay[], day: string): Record<Kind, CalendarStay[]> {
  return {
    arrivals: stays.filter((s) => s.from === day),
    departures: stays.filter((s) => s.to === day),
    // A stay that is only awaiting confirmation is not yet a guest in the house.
    inhouse: stays.filter((s) => s.from <= day && day < s.to && s.status !== "reserved"),
  };
}

export default function DailyView({ calendar, stays, onOpen }: { calendar: Calendar; stays: CalendarStay[]; onOpen: (bookingId: string) => void }) {
  const [day, setDay] = useState(isoDay(new Date()));
  const [kind, setKind] = useState<Kind>("arrivals");
  const lists = dayLists(stays, day);
  const rooms = new Map(calendar.types.flatMap((t) => t.rooms.map((r) => [r.id, r.name] as const)));
  const list = lists[kind];

  return (
    <section aria-label="Daily view">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <button type="button" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-gray-300 bg-white"><ChevronLeft className="h-4 w-4" /></button>
        <input aria-label="Day" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* no picker */ } }} className="h-9 cursor-pointer rounded-md border border-gray-300 bg-white px-3 text-sm" />
        <button type="button" aria-label="Next day" onClick={() => setDay(addDays(day, 1))} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-gray-300 bg-white"><ChevronRight className="h-4 w-4" /></button>
        <button type="button" onClick={() => setDay(isoDay(new Date()))} className="h-9 cursor-pointer rounded-md border border-gray-300 bg-white px-3 text-sm">Today</button>
        <p className="text-gray-900">{long(day)}</p>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {(Object.keys(LOOK) as Kind[]).map((k) => {
          const { label, icon: Icon } = LOOK[k];
          const on = k === kind;
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => setKind(k)} className={"flex cursor-pointer items-center gap-4 rounded-lg border bg-white p-5 text-left " + (on ? "border-teal-700 ring-2 ring-teal-700/20" : "border-gray-200 hover:bg-gray-50")}>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-gray-200"><Icon className="h-5 w-5 text-brand" /></span>
              <span>
                <span className="block text-2xl text-gray-900">{lists[k].length}</span>
                <span className="block text-sm text-gray-600">{label}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h2 className="mb-4 text-gray-900">{LOOK[kind].label + ", " + short(day)}</h2>
        {list.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">{LOOK[kind].empty}</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b">
                {["Guest", "Room", "Stay", "Guests", "Status", ""].map((h) => <th key={h} className="py-2 pr-4 text-left text-xs font-medium text-gray-500">{h || <span className="sr-only">Open</span>}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} className="border-b last:border-0">
                  <td className="py-3 pr-4 text-sm text-gray-900">{s.guest}</td>
                  <td className="py-3 pr-4 text-sm text-gray-900">{rooms.get(s.roomId) ?? "-"}</td>
                  <td className="py-3 pr-4 text-sm text-gray-900">{short(s.from) + " to " + short(s.to)}</td>
                  <td className="py-3 pr-4 text-sm text-gray-900">{s.adults + s.children}</td>
                  <td className="py-3 pr-4 text-sm text-gray-900">{STATUS[s.status]}</td>
                  <td className="py-3 text-right"><button type="button" onClick={() => onOpen(s.bookingId)} className="cursor-pointer rounded-md border border-gray-300 bg-white px-3 py-1 text-sm">Open booking</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
