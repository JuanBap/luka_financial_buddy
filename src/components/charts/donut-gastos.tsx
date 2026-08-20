"use client";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { formatCOP } from "@/lib/money";

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
  textured?: boolean;
}

export function DonutGastos({ data, total, disponible, ocultarValores = false }: { data: DonutSlice[]; total: number; disponible?: number; ocultarValores?: boolean }) {
  const valorVisible = (valor: number) => ocultarValores ? "••••••" : formatCOP(valor);
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-44 text-sm text-[var(--muted-foreground)]">
        Sin gastos registrados este mes
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex items-center justify-center gap-4 sm:gap-6">
      <div className="relative w-44 h-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <defs>
              <pattern id="savings-stripes" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="7" height="7" fill="#0ea5e9" />
                <rect width="3" height="7" fill="#e0f2fe" fillOpacity="0.65" />
              </pattern>
            </defs>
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
                <Cell key={i} fill={d.textured ? "url(#savings-stripes)" : d.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(v) => valorVisible(Number(v))}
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
          <span className="font-bold text-sm">{valorVisible(total)}</span>
        </div>
      </div>
      {disponible !== undefined && (
        <div className="min-w-28 rounded-lg border border-[var(--border)] bg-[var(--muted)]/40 p-3">
          <p className="text-xs text-[var(--muted-foreground)]">Te queda disponible</p>
          <p className={`mt-1 text-lg font-bold tabular-nums ${disponible >= 0 ? "text-emerald-600" : "text-amber-600"}`}>{valorVisible(disponible)}</p>
          <div className="mt-2 space-y-1 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--muted-foreground)]"><p>Ingresos: {valorVisible(disponible + total)}</p><p>Salidas: {valorVisible(total)}</p></div>
        </div>
      )}
      </div>

      <div className="w-full space-y-2">
        {data.map((d) => {
          const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
          return (
            <div key={d.name} className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={d.textured ? { backgroundColor: d.color, backgroundImage: "repeating-linear-gradient(45deg, transparent 0 2px, rgba(255,255,255,.75) 2px 4px)" } : { backgroundColor: d.color }} />
              <span className="text-sm truncate flex-1">{d.name}</span>
              <span className="text-xs text-[var(--muted-foreground)] tabular-nums w-9 text-right">{ocultarValores ? "••" : `${pct}%`}</span>
              <span className="text-sm font-medium tabular-nums w-28 text-right">{valorVisible(d.value)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
