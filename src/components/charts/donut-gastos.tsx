"use client";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { formatCOP } from "@/lib/money";

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
}

export function DonutGastos({ data, total }: { data: DonutSlice[]; total: number }) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-44 text-sm text-[var(--muted-foreground)]">
        Sin gastos registrados este mes
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative w-44 h-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={56}
              outerRadius={82}
              paddingAngle={2}
              strokeWidth={0}
              isAnimationActive={false}
            >
              {data.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(v) => formatCOP(Number(v))}
              contentStyle={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                fontSize: 12,
                color: "var(--foreground)",
              }}
              itemStyle={{ color: "var(--foreground)" }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[11px] text-[var(--muted-foreground)]">Total</span>
          <span className="font-bold text-sm">{formatCOP(total)}</span>
        </div>
      </div>

      <div className="w-full space-y-2">
        {data.map((d) => {
          const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
          return (
            <div key={d.name} className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
              <span className="text-sm truncate flex-1">{d.name}</span>
              <span className="text-xs text-[var(--muted-foreground)] tabular-nums w-9 text-right">{pct}%</span>
              <span className="text-sm font-medium tabular-nums w-28 text-right">{formatCOP(d.value)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
