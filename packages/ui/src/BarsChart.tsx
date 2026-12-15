// Vertical bars with a quiet grid and rounded tops, drawn the way Frontdesk's design draws its revenue chart.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from "recharts";

export function BarsChart({
  data,
  labelKey = "month",
  valueKey = "value",
  color = "#5B7FFF",
  ticks,
  barSize = 24,
}: {
  data: Record<string, string | number>[];
  labelKey?: string;
  valueKey?: string;
  color?: string;
  /** The values the left axis marks. */
  ticks?: number[];
  barSize?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
        <XAxis dataKey={labelKey} axisLine={false} tickLine={false} tick={{ fill: "#9CA3AF", fontSize: 11 }} />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9CA3AF", fontSize: 11 }} ticks={ticks} />
        <Bar dataKey={valueKey} fill={color} radius={[4, 4, 0, 0]} barSize={barSize} />
      </BarChart>
    </ResponsiveContainer>
  );
}
