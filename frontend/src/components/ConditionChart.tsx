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

interface ConditionChartProps {
  data: Array<{ name: string; value: number }>;
  title: string;
  description: string;
  unit: string;
  domain?: [number, number];
}

export const ConditionChart: React.FC<ConditionChartProps> = ({
  data,
  title,
  description,
  unit,
  domain,
}) => (
  <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
    <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
    <p className="mt-1 text-xs text-slate-400">{description}</p>
    <div className="mt-5 h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 28, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#475569" }}
            interval={0}
            angle={-18}
            textAnchor="end"
            height={70}
            label={{ value: "Asset", position: "insideBottom", offset: -18, fill: "#94a3b8" }}
          />
          <YAxis
            domain={domain}
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#475569" }}
            label={{
              value: unit,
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
            itemStyle={{ color: "#67e8f9" }}
            labelFormatter={(label) => `Asset: ${label}`}
          />
          <Bar dataKey="value" name={unit} fill="#22d3ee" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </article>
);
