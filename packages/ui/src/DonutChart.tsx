// A ring (or, with a half sweep, a gauge) of coloured parts, drawn the way Frontdesk's design draws them. The parts' colours are their own.
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

export interface DonutPart {
  id?: string | number;
  name?: string;
  value: number;
  color: string;
}

/** `cx`, `cy`, `startAngle`, `endAngle`, `innerRadius`, `outerRadius` and `paddingAngle` are Recharts' own. */
export function DonutChart({
  data,
  cx = "50%",
  cy = "50%",
  startAngle,
  endAngle,
  innerRadius = 50,
  outerRadius = 80,
  paddingAngle = 0,
}: {
  data: DonutPart[];
  cx?: string | number;
  cy?: string | number;
  startAngle?: number;
  endAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  paddingAngle?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} cx={cx} cy={cy} startAngle={startAngle} endAngle={endAngle} innerRadius={innerRadius} outerRadius={outerRadius} paddingAngle={paddingAngle} dataKey="value">
          {data.map((part, i) => (
            <Cell key={part.id ?? part.name ?? i} fill={part.color} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
