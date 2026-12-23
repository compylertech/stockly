import { useMemo, useState } from "react";
import { Calendar } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend as ChartLegend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarsChart } from "@stockly/ui/BarsChart";
import { DonutChart } from "@stockly/ui/DonutChart";
import { Pending, useReport, type Report } from "../data/frontdesk";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../proto/components/ui/select";
import { AMBER, ExportButton, INDIGO, Legend, Metric, PALETTE, Panel, plain, ticksFor } from "./parts";
import { MONTHS, PRESETS, WEEKDAYS, describe, download, rangeOf, type Preset } from "./range";

type Focus = "revenue" | "occupancy" | "performance";
const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

export default function RevenueOverview() {
  const [preset, setPreset] = useState<Preset>("this-month");
  const [focus, setFocus] = useState<Focus>("revenue");
  const range = useMemo(() => rangeOf(preset), [preset]);
  const live = useReport(range.from, range.to);
  return (
    <div className="flex h-full flex-col overflow-auto bg-surface-subtle">
      <div className="flex-1 px-8 py-6">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <Select value={focus} onValueChange={(v) => setFocus(v as Focus)}>
              <SelectTrigger aria-label="Metrics" className="w-full border-line bg-white sm:w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="revenue">Revenue Metrics</SelectItem>
                <SelectItem value="occupancy">Occupancy Metrics</SelectItem>
                <SelectItem value="performance">Performance Metrics</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <Select value={preset} onValueChange={(v) => setPreset(v as Preset)}>
                <SelectTrigger aria-label="Period" className="w-full border-line bg-white sm:w-[200px]">
                  <Calendar className="mr-2 h-4 w-4 text-ink-muted" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRESETS.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <ExportButton disabled={!live.data[0]} onClick={() => live.data[0] && download(`overview-${focus}-${range.from}-${range.to}.csv`, rowsOf(live.data[0], focus))} />
            </div>
          </div>
          <p className="-mt-3 text-sm text-ink-muted">{describe(range.from, range.to)}</p>
          <Pending live={live} what="the overview">
            {live.data[0] && <View r={live.data[0]} focus={focus} />}
          </Pending>
        </div>
      </div>
    </div>
  );
}

function View({ r, focus }: { r: Report; focus: Focus }) {
  const days = Math.round((Date.parse(r.to) - Date.parse(r.from)) / 86_400_000) + 1;
  const profit = r.profit;
  const revpar = (value: number, available: number) => (available > 0 ? Math.round((value / available) * 100) / 100 : 0);
  const byMonth = (list: number[]) => list.map((value, i) => ({ month: MONTHS[i], value }));
  const revparMonths = r.revenue.months.map((v, i) => revpar(v, r.rooms * daysIn(r.year, i)));
  const revparLast = r.revenue.monthsLastYear.map((v, i) => revpar(v, r.rooms * daysIn(r.year - 1, i)));
  const pair = (now: number[], before: number[]) => MONTHS.map((month, i) => ({ month, [r.year]: now[i], [r.year - 1]: before[i] }));

  const cards =
    focus === "revenue"
      ? [
          <Metric key="a" title="Total Revenue" value={r.revenue.total} change={r.revenue.change} note="Payments received" />,
          <Metric key="b" title="Average Daily Rate" value={r.revenue.adr} note="Received per room sold" />,
          <Metric key="c" title="Revenue Per Available Room" value={r.revenue.revpar} note="Received per room available" />,
          <Metric key="d" title="Expenses" value={r.expenses.total} change={r.expenses.change} note="Entered for the property" />,
        ]
      : focus === "occupancy"
        ? [
            <Metric key="a" title="Occupancy Rate" value={`${r.occupancy.rate}%`} change={r.occupancy.change} />,
            <Metric key="b" title="Rooms Available" value={plain(r.occupancy.available)} note="Room-nights in the period" />,
            <Metric key="c" title="Rooms Sold" value={plain(r.occupancy.sold)} note="Room-nights on confirmed stays" />,
            <Metric key="d" title="Average Length of Stay" value={`${r.occupancy.averageStay} nights`} />,
          ]
        : [
            <Metric key="a" title="RevPAR" value={r.revenue.revpar} change={r.revenue.change} />,
            <Metric key="b" title="Average Daily Rate" value={r.revenue.adr} />,
            <Metric key="c" title="Gross Operating Profit" value={profit.total} note={profit.margin == null ? "No revenue yet" : `${profit.margin}% of revenue, after recorded expenses`} />,
            <Metric key="d" title="GOPPAR" value={profit.perAvailableRoom} note="Profit per room available" />,
          ];

  const main = focus === "revenue" ? r.revenue.months : focus === "occupancy" ? r.occupancy.months : revparMonths;
  const mainTitle = focus === "revenue" ? "Revenue & Financial Summary" : focus === "occupancy" ? "Occupancy Trend" : "RevPAR Performance";
  const pie =
    focus === "revenue"
      ? { title: "Revenue by Channel", parts: r.revenue.channels }
      : focus === "occupancy"
        ? { title: "Nights by Room Type", parts: r.occupancy.roomTypes.map((t) => ({ name: t.name, value: t.sold })) }
        : { title: "Expenses by Category", parts: r.expenses.categories };
  const third =
    focus === "revenue"
      ? { title: "Revenue by Room Type", rows: r.revenue.roomTypes.map((t) => ({ label: t.name, value: t.value })) }
      : focus === "occupancy"
        ? { title: "Occupancy by Room Type", rows: r.occupancy.roomTypes.map((t) => ({ label: t.name, value: t.rate })) }
        : { title: "Occupancy by Day of Week", rows: WEEKDAYS.map((label, i) => ({ label, value: r.occupancy.weekdays[i] })) };
  const yoy = focus === "revenue" ? pair(r.revenue.months, r.revenue.monthsLastYear) : focus === "occupancy" ? pair(r.occupancy.months, r.occupancy.monthsLastYear) : pair(revparMonths, revparLast);
  const total = pie.parts.reduce((n, p) => n + p.value, 0);

  return (
    <>
      <div className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${cards.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>{cards}</div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title={`${mainTitle} ${r.year}`}>
          <BarsChart data={byMonth(main)} color={INDIGO} ticks={ticksFor(main)} barSize={20} />
        </Panel>
        <div className="rounded-lg border border-line bg-white p-5">
          <h3 className="mb-6 text-ink">{pie.title}</h3>
          {pie.parts.length === 0 ? (
            <div className="flex h-[300px] items-center justify-center text-sm text-ink-muted">Nothing in this period yet.</div>
          ) : (
            <>
              <div className="relative mx-auto h-[240px] w-[240px]">
                <DonutChart data={pie.parts.map((p, i) => ({ id: p.name, name: p.name, value: p.value, color: PALETTE[i % PALETTE.length] }))} innerRadius={80} outerRadius={120} />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center text-2xl text-ink">{plain(total)}</div>
              </div>
              <Legend parts={pie.parts.map((p, i) => ({ name: p.name, value: plain(p.value), color: PALETTE[i % PALETTE.length] }))} />
            </>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title={third.title} empty={third.rows.length === 0 ? "Nothing in this period yet." : undefined}>
          <BarsChart data={third.rows} labelKey="label" color={INDIGO} ticks={ticksFor(third.rows.map((x) => x.value))} barSize={32} />
        </Panel>
        <Panel title="Year-over-Year Comparison">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={yoy} barGap={4} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e1e4ea" />
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#99a0ae", fontSize: 12 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: "#99a0ae", fontSize: 12 }} />
              <Tooltip />
              <ChartLegend verticalAlign="bottom" iconType="circle" iconSize={8} />
              <Bar dataKey={String(r.year)} fill={INDIGO} radius={[4, 4, 0, 0]} />
              <Bar dataKey={String(r.year - 1)} fill={AMBER} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>
      <p className="text-xs text-ink-subtle">
        {days} day{days === 1 ? "" : "s"} · {r.rooms} rooms · revenue is payments received; occupancy counts confirmed, in-house and finished stays.
      </p>
    </>
  );
}

/** What Export saves for the view on screen. */
export function rowsOf(r: Report, focus: Focus): (string | number)[][] {
  const head: (string | number)[][] = [["Period", `${r.from} to ${r.to}`], []];
  if (focus === "occupancy")
    return [...head, ["Month", `Occupancy % ${r.year}`, `Occupancy % ${r.year - 1}`], ...MONTHS.map((m, i) => [m, r.occupancy.months[i], r.occupancy.monthsLastYear[i]]), [], ["Room type", "Rooms", "Nights sold", "Occupancy %"], ...r.occupancy.roomTypes.map((t) => [t.name, t.rooms, t.sold, t.rate])];
  if (focus === "performance")
    return [...head, ["RevPAR", r.revenue.revpar], ["ADR", r.revenue.adr], ["Gross operating profit", r.profit.total], ["GOPPAR", r.profit.perAvailableRoom], [], ["Weekday", "Occupancy %"], ...WEEKDAYS.map((d, i) => [d, r.occupancy.weekdays[i]])];
  return [...head, ["Month", `Revenue ${r.year}`, `Revenue ${r.year - 1}`], ...MONTHS.map((m, i) => [m, r.revenue.months[i], r.revenue.monthsLastYear[i]]), [], ["Channel", "Received"], ...r.revenue.channels.map((c) => [c.name, c.value]), [], ["Room type", "Booked"], ...r.revenue.roomTypes.map((t) => [t.name, t.value])];
}
