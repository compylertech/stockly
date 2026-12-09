import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "./ChartTooltip";
import type { TrendPoint } from "../hooks/useReportingTickets";

// Blue = dataviz categorical slot 1 (fresh series, no prior identity).
// Green = the same "Resolved" green used on status pills/chips elsewhere.
const CREATED_COLOR = "#2a78d6";
const RESOLVED_COLOR = "#12B76A";

export function TrendLineChart({ data }: { data: TrendPoint[] }) {
  // Thin out x-axis ticks so labels don't collide on longer ranges.
  const tickInterval = data.length > 45 ? 6 : data.length > 20 ? 2 : 0;

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
        <CartesianGrid vertical={false} stroke="#e1e0d9" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={{ stroke: "#c3c2b7" }}
          tick={{ fill: "#898781", fontSize: 11 }}
          interval={tickInterval}
        />
        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          tick={{ fill: "#898781", fontSize: 11 }}
          width={28}
        />
        <Tooltip cursor={{ stroke: "#c3c2b7" }} content={<ChartTooltip />} />
        <Legend
          verticalAlign="top"
          height={32}
          iconType="plainline"
          formatter={(value) => <span className="text-xs text-muted-foreground">{value}</span>}
        />
        <Line
          type="monotone"
          dataKey="created"
          name="Created"
          stroke={CREATED_COLOR}
          strokeWidth={2}
          dot={false}
        />
        <Line
          type="monotone"
          dataKey="resolved"
          name="Resolved"
          stroke={RESOLVED_COLOR}
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
