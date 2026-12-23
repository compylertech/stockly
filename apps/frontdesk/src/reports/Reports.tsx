import { useMemo, useState } from "react";
import { BarsChart } from "@stockly/ui/BarsChart";
import { Pending, useReport, type Report } from "../data/frontdesk";
import { Pagination } from "../proto/components/Pagination";
import { ExportButton, INDIGO, Metric, Panel, plain, ticksFor } from "./parts";
import { HousekeepingReport, InventoryReport } from "./OperationsReports";
import { MONTHS, WEEKDAYS, describe, download, rangeOf } from "./range";

export const REPORTS = ["Financial Report", "Occupancy Report", "Housekeeping Reports", "Inventory Report", "Daily Report"] as const;
const MAX_DAYS = 366;
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

/** The report picked in the header: Financial, Occupancy, Housekeeping, Inventory or Daily. */
export default function Reports({ report }: { report: string }) {
  if (!(REPORTS as readonly string[]).includes(report)) {
    return (
      <div className="flex min-h-full items-center justify-center bg-white p-6">
        <div className="text-center">
          <h3 className="mb-2 text-gray-900">No Report Selected</h3>
          <p className="text-sm text-gray-500">Please select a report from the dropdown above</p>
        </div>
      </div>
    );
  }
  if (report === "Housekeeping Reports") return <HousekeepingReport />;
  if (report === "Inventory Report") return <InventoryReport />;
  return report === "Daily Report" ? <Daily /> : <Ranged kind={report === "Occupancy Report" ? "occupancy" : "financial"} />;
}

function Heading({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-gray-900">{title}</h2>
        <p className="text-sm text-gray-500">{note}</p>
      </div>
      <div className="flex items-center gap-3">{children}</div>
    </div>
  );
}

const dateInput = "h-9 cursor-pointer rounded-lg border border-gray-300 px-3 text-sm";

function Ranged({ kind }: { kind: "financial" | "occupancy" }) {
  const first = useMemo(() => rangeOf("this-month"), []);
  const [from, setFrom] = useState(first.from);
  const [to, setTo] = useState(first.to);
  const valid = Boolean(from && to && to >= from && days(from, to) <= MAX_DAYS);
  // An unusable range keeps showing the last good one rather than asking for nothing.
  const [asked, setAsked] = useState(first);
  if (valid && (asked.from !== from || asked.to !== to)) setAsked({ from, to });
  const live = useReport(asked.from, asked.to);
  const r = live.data[0];
  const title = kind === "financial" ? "Financial Report" : "Occupancy Report";
  return (
    <div className="min-h-full bg-white p-6">
      <Heading title={title} note={`${describe(asked.from, asked.to)}`}>
        <label className="flex items-center gap-2 text-sm text-gray-500">
          From
          <input type="date" aria-label="From" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={dateInput} />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-500">
          To
          <input type="date" aria-label="To" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={dateInput} />
        </label>
        <ExportButton disabled={!r} onClick={() => r && download(`${kind}-${r.from}-${r.to}.csv`, kind === "financial" ? financialRows(r) : occupancyRows(r))} />
      </Heading>
      {!valid && (
        <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-2 text-sm text-pill-danger-fg">
          Choose a start day and an end day that is not before it, within a year.
        </p>
      )}
      <Pending live={live} what="the report">
        {r && (kind === "financial" ? <Financial r={r} /> : <Occupancy r={r} />)}
      </Pending>
    </div>
  );
}

function Tabs({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (tab: string) => void }) {
  return (
    <div className="mb-6 flex gap-2 border-b border-gray-200">
      {tabs.map((t) => (
        <button key={t} type="button" onClick={() => onChange(t)} className={`-mb-px cursor-pointer border-b-2 px-4 py-2 text-sm ${value === t ? "border-brand text-brand" : "border-transparent text-gray-500 hover:text-gray-900"}`}>
          {t}
        </button>
      ))}
    </div>
  );
}

const byMonth = (list: number[]) => list.map((value, i) => ({ month: MONTHS[i], value }));
const none = "Nothing in this period yet.";

function Financial({ r }: { r: Report }) {
  const [tab, setTab] = useState("Revenue");
  const cost = r.revenue.value > 0 ? Math.round((r.expenses.value / r.revenue.value) * 1000) / 10 : null;
  const net = r.revenue.months.map((v, i) => Math.round((v - r.expenses.months[i]) * 100) / 100);
  return (
    <>
      <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Metric title="RevPAR" value={r.revenue.revpar} change={r.revenue.change} note="Received per room available" />
        <Metric title="ADR" value={r.revenue.adr} note="Received per room sold" />
        <Metric title="Occupancy" value={`${r.occupancy.rate}%`} change={r.occupancy.change} />
        <Metric title="Cost Ratio" value={cost == null ? "–" : `${cost}%`} note="Expenses as a share of revenue" />
      </div>
      <Tabs tabs={["Revenue", "Expense", "Profitability"]} value={tab} onChange={setTab} />
      {tab === "Revenue" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel title="Revenue by Room Type (booked)" empty={r.revenue.roomTypes.length ? undefined : none}>
            <BarsChart data={r.revenue.roomTypes.map((t) => ({ label: t.name, value: t.value }))} labelKey="label" color={INDIGO} ticks={ticksFor(r.revenue.roomTypes.map((t) => t.value))} barSize={32} />
          </Panel>
          <Panel title={`Revenue Trends ${r.year} (received)`}>
            <BarsChart data={byMonth(r.revenue.months)} color={INDIGO} ticks={ticksFor(r.revenue.months)} barSize={20} />
          </Panel>
        </div>
      )}
      {tab === "Expense" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel title="Expenses by Category" empty={r.expenses.categories.length ? undefined : "No expenses entered for this period."}>
            <BarsChart data={r.expenses.categories.map((c) => ({ label: c.name, value: c.value }))} labelKey="label" color={INDIGO} ticks={ticksFor(r.expenses.categories.map((c) => c.value))} barSize={32} />
          </Panel>
          <Panel title={`Expense Trends ${r.year}`} empty={r.expenses.months.some((n) => n > 0) ? undefined : "No expenses entered this year."}>
            <BarsChart data={byMonth(r.expenses.months)} color={INDIGO} ticks={ticksFor(r.expenses.months)} barSize={20} />
          </Panel>
        </div>
      )}
      {tab === "Profitability" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <h3 className="mb-4 text-gray-900">Profit & Loss Summary</h3>
            <dl className="divide-y divide-gray-100 text-sm">
              {[
                ["Revenue received", r.revenue.total],
                ["Expenses", r.expenses.total],
                ["Gross operating profit", r.profit.total],
                ["GOP margin", r.profit.margin == null ? "–" : `${r.profit.margin}%`],
                ["GOP per available room-night (GOPPAR)", r.profit.perAvailableRoom],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-3">
                  <dt className="text-gray-500">{k}</dt>
                  <dd className="text-gray-900">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <Panel title={`Profit by Month ${r.year}`}>
            <BarsChart data={byMonth(net)} color={INDIGO} ticks={ticksFor(net.map(Math.abs))} barSize={20} />
          </Panel>
        </div>
      )}
    </>
  );
}

function Occupancy({ r }: { r: Report }) {
  const [tab, setTab] = useState("Trends");
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(10);
  const o = r.occupancy;
  const pages = Math.max(1, Math.ceil(o.days.length / per));
  const shown = o.days.slice((Math.min(page, pages) - 1) * per, Math.min(page, pages) * per);
  return (
    <>
      <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Metric title="Occupancy" value={`${o.rate}%`} change={o.change} />
        <Metric title="Average Length of Stay" value={`${o.averageStay} nights`} />
        <Metric title="RevPAR" value={r.revenue.revpar} note="Received per room available" />
        <Metric title="Stays" value={plain(o.stays)} note="Stays with a night in the period" />
      </div>
      <Tabs tabs={["Trends", "Room Analysis"]} value={tab} onChange={setTab} />
      {tab === "Trends" ? (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Panel title={`Monthly Occupancy Trend ${r.year} (%)`}>
              <BarsChart data={byMonth(o.months)} color={INDIGO} ticks={[0, 20, 40, 60, 80, 100]} barSize={20} />
            </Panel>
            <Panel title="Occupancy by Day of Week (%)">
              <BarsChart data={WEEKDAYS.map((label, i) => ({ label, value: o.weekdays[i] }))} labelKey="label" color={INDIGO} ticks={[0, 20, 40, 60, 80, 100]} barSize={28} />
            </Panel>
          </div>
          <div className="mt-6 rounded-lg border border-gray-200 bg-white p-6">
            <h3 className="mb-4 text-gray-900">Daily Occupancy Details</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-500">
                  <th className="py-2 font-normal">Date</th>
                  <th className="py-2 font-normal">Rooms occupied</th>
                  <th className="py-2 font-normal">Occupancy</th>
                  <th className="py-2 font-normal">Arrivals</th>
                  <th className="py-2 font-normal">Departures</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((d) => (
                  <tr key={d.date} className="border-b border-gray-100">
                    <td className="py-3">{d.date}</td>
                    <td className="py-3">{d.sold}</td>
                    <td className="py-3">{d.rate}%</td>
                    <td className="py-3">{d.arrivals}</td>
                    <td className="py-3">{d.departures}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4">
              <Pagination currentPage={Math.min(page, pages)} totalPages={pages} onPageChange={setPage} itemsPerPage={per} onItemsPerPageChange={(n: number) => { setPer(n); setPage(1); }} />
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-lg border border-gray-200 bg-white p-6">
          <h3 className="mb-4 text-gray-900">Room Type Inventory</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="py-2 font-normal">Room type</th>
                <th className="py-2 font-normal">Rooms</th>
                <th className="py-2 font-normal">Nights sold</th>
                <th className="py-2 font-normal">Occupancy</th>
              </tr>
            </thead>
            <tbody>
              {o.roomTypes.map((t) => (
                <tr key={t.name} className="border-b border-gray-100">
                  <td className="py-3">{t.name}</td>
                  <td className="py-3">{t.rooms}</td>
                  <td className="py-3">{t.sold}</td>
                  <td className="py-3">{t.rate}%</td>
                </tr>
              ))}
              {o.roomTypes.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-gray-500">
                    This property has no rooms yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

/** One day of the front desk: who arrives and leaves, how full the house is, what was taken. */
function Daily() {
  const [date, setDate] = useState(today());
  const live = useReport(date || today(), date || today());
  const r = live.data[0];
  const d = r?.occupancy.days[0];
  return (
    <div className="min-h-full bg-white p-6">
      <Heading title="Daily Report" note="Front desk: one day at a glance">
        <label className="flex items-center gap-2 text-sm text-gray-500">
          Date
          <input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} className={dateInput} />
        </label>
        <ExportButton disabled={!r || !d} onClick={() => r && d && download(`daily-${r.from}.csv`, [["Date", r.from], ["Arrivals", d.arrivals], ["Departures", d.departures], ["Rooms occupied", d.sold], ["Occupancy %", d.rate], ["Payments received", r.revenue.total]])} />
      </Heading>
      <Pending live={live} what="the day">
        {r && d && (
          <>
            <div className="mb-6 rounded-lg border border-brand/20 bg-brand/5 p-4">
              <h3 className="text-brand">Front Desk — Daily Report</h3>
              <p className="mt-1 text-sm text-gray-500">{new Date(r.from + "T00:00:00Z").toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}</p>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              <Metric title="Arrivals" value={String(d.arrivals)} />
              <Metric title="Departures" value={String(d.departures)} />
              <Metric title="Rooms Occupied" value={`${d.sold} of ${r.rooms}`} note={`${d.rate}% of the house`} />
              <Metric title="Payments Received" value={r.revenue.total} />
            </div>
          </>
        )}
      </Pending>
    </div>
  );
}

function financialRows(r: Report): (string | number)[][] {
  return [
    ["Period", `${r.from} to ${r.to}`], [],
    ["Revenue received", r.revenue.value], ["Expenses", r.expenses.value], ["Profit", r.profit.value], ["RevPAR", r.revenue.revpar], ["ADR", r.revenue.adr], ["Occupancy %", r.occupancy.rate], [],
    ["Month", `Revenue ${r.year}`, `Expenses ${r.year}`], ...MONTHS.map((m, i) => [m, r.revenue.months[i], r.expenses.months[i]]), [],
    ["Expense category", "Amount"], ...r.expenses.categories.map((c) => [c.name, c.value]), [],
    ["Room type", "Revenue booked"], ...r.revenue.roomTypes.map((t) => [t.name, t.value]),
  ];
}

function occupancyRows(r: Report): (string | number)[][] {
  return [
    ["Period", `${r.from} to ${r.to}`], ["Occupancy %", r.occupancy.rate], ["Average stay (nights)", r.occupancy.averageStay], [],
    ["Date", "Rooms occupied", "Occupancy %", "Arrivals", "Departures"], ...r.occupancy.days.map((d) => [d.date, d.sold, d.rate, d.arrivals, d.departures]), [],
    ["Room type", "Rooms", "Nights sold", "Occupancy %"], ...r.occupancy.roomTypes.map((t) => [t.name, t.rooms, t.sold, t.rate]),
  ];
}
