import { useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Calendar, CalendarStay } from "../data/frontdesk";
import { isoDay } from "../dailyReport";

type Kind = "arrivals" | "departures" | "inhouse";
const STATUS = { reserved: "Awaiting confirmation", confirmed: "Confirmed", "checked-in": "Checked in", "checked-out": "Checked out" } as const;
const LOOK: Record<Kind, { label: string; all: string; empty: string }> = {
  arrivals: { label: "Arrivals", all: "All arrivals", empty: "Nobody arrives on this day." },
  departures: { label: "Departures", all: "All departures", empty: "Nobody leaves on this day." },
  inhouse: { label: "In-house", all: "All in-house", empty: "Nobody is staying on this day." },
};
const PILL = { reserved: "border-amber-500 text-amber-700", confirmed: "border-sky-600 text-sky-700", "checked-in": "border-teal-700 text-teal-800", "checked-out": "border-gray-400 text-gray-600" } as const;

const addDays = (iso: string, n: number) => isoDay(new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)) + n));
const month = (iso: string) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, 1).toLocaleDateString("en-GB", { month: "short" });
/** A stay as "24–26 Dec", or "28 Dec–2 Jan" when it crosses a month. */
const stayText = (from: string, to: string) => (from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) + "–" + Number(to.slice(8)) + " " + month(to) : Number(from.slice(8)) + " " + month(from) + "–" + Number(to.slice(8)) + " " + month(to));
const dateText = (iso: string) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).replace(/^(\w+),? /, "$1, ");

/** Who arrives, leaves and stays on one day: the rooms' stays, sorted into three lists, one of them shown at a time. */
export function dayLists(stays: CalendarStay[], day: string): Record<Kind, CalendarStay[]> {
  return {
    arrivals: stays.filter((s) => s.from === day),
    departures: stays.filter((s) => s.to === day),
    // A stay that is only awaiting confirmation is not yet a guest in the house.
    inhouse: stays.filter((s) => s.from <= day && day < s.to && s.status !== "reserved"),
  };
}

export default function DailyView({ calendar, stays, onOpen, onNew }: { calendar: Calendar; stays: CalendarStay[]; onOpen: (bookingId: string) => void; onNew: () => void }) {
  const [day, setDay] = useState(isoDay(new Date()));
  const [kind, setKind] = useState<Kind>("arrivals");
  const [status, setStatus] = useState<"" | CalendarStay["status"]>("");
  const lists = dayLists(stays, day);
  const rooms = new Map(calendar.types.flatMap((t) => t.rooms.map((r) => [r.id, r.name] as const)));
  const list = lists[kind].filter((s) => !status || s.status === status);
  const arrow = "flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-gray-300 bg-white";

  return (
    <section aria-label="Daily view">
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-3">
        <button type="button" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))} className={arrow}><ChevronLeft className="h-4 w-4" /></button>
        <label style={{ position: "relative" }} className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-gray-300 bg-white pl-3 pr-3 text-sm text-gray-900">
          <CalendarDays className="h-4 w-4 text-gray-700" />
          <span>{dateText(day)}</span>
          <ChevronDown className="h-4 w-4 text-gray-700" />
          <input aria-label="Day" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* no picker */ } }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" }} />
        </label>
        <button type="button" aria-label="Next day" onClick={() => setDay(addDays(day, 1))} className={arrow}><ChevronRight className="h-4 w-4" /></button>
        <button type="button" onClick={() => setDay(isoDay(new Date()))} className="h-10 cursor-pointer rounded-md border border-gray-300 bg-white px-4 text-sm">Today</button>
        <button type="button" onClick={onNew} className="ml-auto flex h-10 cursor-pointer items-center gap-2 rounded-md bg-teal-800 px-5 text-sm font-medium text-white hover:bg-teal-900"><Plus className="h-4 w-4" />New booking</button>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-gray-200">
        <div role="tablist" aria-label="Daily lists" className="flex">
          {(Object.keys(LOOK) as Kind[]).map((k) => {
            const on = k === kind;
            return (
              <button key={k} type="button" role="tab" aria-selected={on} onClick={() => { setKind(k); setStatus(""); }} className={"-mb-px cursor-pointer border-b-[3px] px-6 py-3 text-sm " + (on ? "border-teal-700 bg-teal-50 font-medium text-teal-900" : "border-transparent text-gray-600 hover:bg-gray-50")}>
                {LOOK[k].label} <span className="ml-1">{lists[k].length}</span>
              </button>
            );
          })}
        </div>
        <select aria-label="Show" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="mb-2 h-10 cursor-pointer rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900">
          <option value="">{LOOK[kind].all}</option>
          {(Object.keys(STATUS) as (keyof typeof STATUS)[]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50">
              {["Guest", "Room", "Stay", "Guests", "Booking status", "Action"].map((h) => <th key={h} className="px-6 py-4 text-left text-sm font-semibold text-gray-900">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id} className="border-t border-gray-200">
                <td className="px-6 py-4 text-sm text-gray-900">{s.guest}</td>
                <td className="px-6 py-4 text-sm text-gray-900">{rooms.get(s.roomId) ?? "-"}</td>
                <td className="px-6 py-4 text-sm text-gray-900">{stayText(s.from, s.to)}</td>
                <td className="px-6 py-4 text-sm text-gray-900">{s.adults + s.children}</td>
                <td className="px-6 py-4"><span className={"inline-block rounded-md border px-3 py-1 text-sm " + PILL[s.status]}>{STATUS[s.status]}</span></td>
                <td className="px-6 py-4"><button type="button" onClick={() => onOpen(s.bookingId)} className="cursor-pointer rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm">Open booking</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="px-6 py-10 text-center text-sm text-gray-500">{status ? "None of these are " + STATUS[status].toLowerCase() + "." : LOOK[kind].empty}</p>}
      </div>
    </section>
  );
}
