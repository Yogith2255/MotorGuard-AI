import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface FeatureBarChartProps {
  data: Array<Record<string, string | number>>;
  dataKey: string;
  name: string;
  xLabel: string;
  yLabel: string;
  color?: string;
  height?: string;
}

export const FeatureBarChart: React.FC<FeatureBarChartProps> = ({
  data,
  dataKey,
  name,
  xLabel,
  yLabel,
  color = "#22d3ee",
  height = "h-72",
}) => (
  <div className={height}>
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, bottom: 32, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
        <XAxis
          type="number"
          tick={{ fill: "#94a3b8", fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: "#475569" }}
          label={{ value: xLabel, position: "insideBottom", offset: -22, fill: "#94a3b8" }}
        />
        <YAxis
          dataKey="feature"
          type="category"
          width={135}
          tick={{ fill: "#94a3b8", fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: "#475569" }}
          label={{
            value: yLabel,
            angle: -90,
            position: "insideLeft",
            fill: "#94a3b8",
            fontSize: 11,
          }}
        />
        <Tooltip
          cursor={{ fill: "rgba(34, 211, 238, 0.08)" }}
          contentStyle={{
            backgroundColor: "#020617",
            border: "1px solid #334155",
            borderRadius: "8px",
            color: "#e2e8f0",
          }}
          labelStyle={{ color: "#94a3b8" }}
          itemStyle={{ color }}
        />
        <Bar dataKey={dataKey} name={name} fill={color} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  </div>
);
