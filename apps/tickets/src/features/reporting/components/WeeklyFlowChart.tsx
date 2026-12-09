import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "./ChartTooltip";
import type { WeekBucket } from "../lib/weekly";

const ASSIGNED_COLOR = "#2a78d6";
const RESOLVED_COLOR = "#12B76A";

export function WeeklyFlowChart({ data }: { data: WeekBucket[] }) {
  const points = data.map((b) => ({ label: b.label, assigned: b.assigned, resolved: b.resolved }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid vertical={false} stroke="#e1e0d9" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={{ stroke: "#c3c2b7" }}
          tick={{ fill: "#898781", fontSize: 11 }}
        />
        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          tick={{ fill: "#898781", fontSize: 11 }}
          width={28}
        />
        <Tooltip cursor={{ fill: "rgba(11,11,11,0.03)" }} content={<ChartTooltip />} />
        <Legend
          verticalAlign="top"
          height={32}
          iconType="square"
          formatter={(value) => <span className="text-xs text-muted-foreground">{value}</span>}
        />
        <Bar
          dataKey="assigned"
          name="Assigned"
          fill={ASSIGNED_COLOR}
          radius={[3, 3, 0, 0]}
          maxBarSize={28}
        />
        <Bar
          dataKey="resolved"
          name="Resolved"
          fill={RESOLVED_COLOR}
          radius={[3, 3, 0, 0]}
          maxBarSize={28}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
