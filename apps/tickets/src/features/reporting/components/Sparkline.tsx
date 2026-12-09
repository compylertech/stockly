import { Line, LineChart, ResponsiveContainer } from "recharts";

// A trend indicator, not a readable chart — no axes, grid, or tooltip. Color
// still needs to mean something without them, so it encodes direction (second
// half vs first half of the series) using the same status greens/reds as the
// rest of the app, not a fixed decorative color.
const UP_COLOR = "#12B76A";
const DOWN_COLOR = "#D92D20";
const FLAT_COLOR = "#98A2B3";

export function Sparkline({
  data,
  width = 96,
  height = 28,
}: {
  data: number[];
  width?: number;
  height?: number;
}) {
  if (data.length < 2 || data.every((v) => v === 0)) {
    return (
      <div style={{ width, height }} className="flex items-center text-xs text-muted-foreground">
        —
      </div>
    );
  }

  const mid = Math.floor(data.length / 2);
  const firstHalfAvg = data.slice(0, mid).reduce((a, b) => a + b, 0) / Math.max(1, mid);
  const secondHalfAvg = data.slice(mid).reduce((a, b) => a + b, 0) / Math.max(1, data.length - mid);
  const color =
    secondHalfAvg > firstHalfAvg
      ? UP_COLOR
      : secondHalfAvg < firstHalfAvg
        ? DOWN_COLOR
        : FLAT_COLOR;

  const points = data.map((v, i) => ({ i, v }));

  return (
    <div style={{ width, height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <Line
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
