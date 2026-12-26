import React from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface SeriesConfig {
  key: string;
  name: string;
  color: string;
  yAxisId: "left" | "right";
}

interface ThresholdConfig {
  yAxisId: "left" | "right";
  value: number;
  label: string;
  color: string;
}

interface TrendChartProps {
  data: object[];
  xKey: string;
  xLabel: string;
  leftLabel: string;
  rightLabel?: string;
  leftDomain?: [number, number];
  rightDomain?: [number, number];
  series: SeriesConfig[];
  thresholds?: ThresholdConfig[];
  height?: string;
}

export const TrendChart: React.FC<TrendChartProps> = ({
  data,
  xKey,
  xLabel,
  leftLabel,
  rightLabel,
  leftDomain,
  rightDomain,
  series,
  thresholds = [],
  height = "h-72",
}) => {
  const hasRightAxis = series.some((item) => item.yAxisId === "right");

  return (
    <div className={height}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 36, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#475569" }}
            label={{ value: xLabel, position: "insideBottom", offset: -24, fill: "#94a3b8" }}
          />
          <YAxis
            yAxisId="left"
            domain={leftDomain}
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#475569" }}
            label={{
              value: leftLabel,
              angle: -90,
              position: "insideLeft",
              fill: "#94a3b8",
              fontSize: 11,
            }}
          />
          {hasRightAxis && (
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={rightDomain}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "#475569" }}
              label={{
                value: rightLabel ?? "",
                angle: 90,
                position: "insideRight",
                fill: "#94a3b8",
                fontSize: 11,
              }}
            />
          )}
          <Tooltip
            cursor={{ stroke: "#475569", strokeDasharray: "3 3" }}
            contentStyle={{
              backgroundColor: "#020617",
              border: "1px solid #334155",
              borderRadius: "8px",
              color: "#e2e8f0",
            }}
            labelStyle={{ color: "#94a3b8" }}
            labelFormatter={(label) => `${xLabel}: ${label}`}
          />
          <Legend
            wrapperStyle={{ color: "#94a3b8", fontSize: "11px", paddingTop: "10px" }}
          />
          {thresholds.map((threshold) => (
            <ReferenceLine
              key={`${threshold.yAxisId}-${threshold.value}-${threshold.label}`}
              yAxisId={threshold.yAxisId}
              y={threshold.value}
              stroke={threshold.color}
              strokeDasharray="5 5"
              label={{
                value: threshold.label,
                position: "insideTopRight",
                fill: threshold.color,
                fontSize: 10,
              }}
            />
          ))}
          {series.map((item) => (
            <Line
              key={item.key}
              yAxisId={item.yAxisId}
              type="monotone"
              dataKey={item.key}
              name={item.name}
              stroke={item.color}
              dot={false}
              strokeWidth={2}
              activeDot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
