import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "./ChartTooltip";

export interface BarDatum {
  label: string;
  count: number;
  color: string;
}

/**
 * A single categorical/ordinal dimension compared by magnitude — each bar carries
 * its own established color and is direct-labeled on the axis, so no legend box
 * is needed (identity comes from the axis label, not from inferring hue).
 */
export function HorizontalBarChart({ data, height }: { data: BarDatum[]; height?: number }) {
  const rowHeight = 40;
  return (
    <ResponsiveContainer width="100%" height={height ?? Math.max(120, data.length * rowHeight)}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 28, bottom: 4, left: 0 }}
        barCategoryGap={10}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="label"
          width={110}
          tickLine={false}
          axisLine={false}
          tick={{ fill: "#52514e", fontSize: 12 }}
        />
        <Tooltip cursor={{ fill: "rgba(11,11,11,0.03)" }} content={<ChartTooltip />} />
        <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={22} name="Tickets">
          {data.map((d) => (
            <Cell key={d.label} fill={d.color} />
          ))}
          <LabelList
            dataKey="count"
            position="right"
            className="fill-foreground"
            style={{ fontSize: 12, fontWeight: 600 }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
