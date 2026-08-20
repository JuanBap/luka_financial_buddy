"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatCOP } from "@/lib/money";

export interface DonutIngresoSlice {
  name: string;
  value: number;
  color: string;
  opacity?: number;
}

export function DonutIngresos({
  data,
  total,
  label = "Esperado",
  size = 176,
  showLegend = true,
}: {
  data: DonutIngresoSlice[];
  total: number;
  label?: string;
  size?: number;
  showLegend?: boolean;
}) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-[var(--muted-foreground)]" style={{ height: size }}>
        No hay ingresos esperados en este periodo
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={size * 0.32} outerRadius={size * 0.47} paddingAngle={2} strokeWidth={0} isAnimationActive={false}>
              {data.map((item) => <Cell key={item.name} fill={item.color} fillOpacity={item.opacity} />)}
            </Pie>
            <Tooltip
              formatter={(value) => formatCOP(Number(value))}
              contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--foreground)" }}
              itemStyle={{ color: "var(--foreground)" }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[11px] text-[var(--muted-foreground)]">{label}</span>
          <span className="font-bold text-sm tabular-nums">{formatCOP(total)}</span>
        </div>
      </div>
      {showLegend && <div className="w-full space-y-2">
        {data.map((item) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.name} className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
              <span className="text-sm truncate flex-1">{item.name}</span>
              <span className="text-xs text-[var(--muted-foreground)] tabular-nums">{pct}%</span>
              <span className="text-sm font-medium tabular-nums w-28 text-right">{formatCOP(item.value)}</span>
            </div>
          );
        })}
      </div>}
    </div>
  );
}
