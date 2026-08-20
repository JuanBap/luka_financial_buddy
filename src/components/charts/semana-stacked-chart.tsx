"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { formatCOP } from "@/lib/money";

export interface SemanaCategoriaSerie {
  nombre: string;
  color: string;
}

function abreviar(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1).replace(".0", "")}M`;
  if (v >= 1_000) return `$${Math.round(v / 1_000)}k`;
  return `$${v}`;
}

export function SemanaStackedChart({
  data,
  series,
}: {
  data: Record<string, string | number>[];
  series: SemanaCategoriaSerie[];
}) {
  const vacio = data.every((d) =>
    series.every((s) => !d[s.nombre] || Number(d[s.nombre]) === 0)
  );

  if (vacio) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-[var(--muted-foreground)]">
        Registra gastos para ver tu tendencia semanal por categoría
      </div>
    );
  }

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="semana"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={abreviar}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <Tooltip
            formatter={(v, name) => [formatCOP(Number(v)), name as string]}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
              color: "var(--foreground)",
            }}
            itemStyle={{ color: "var(--foreground)" }}
            cursor={{ fill: "var(--muted)", opacity: 0.5 }}
          />
          <Legend
            formatter={(value) => (
              <span style={{ color: "var(--muted-foreground)", fontSize: 12 }}>{value}</span>
            )}
            iconType="circle"
            iconSize={8}
          />
          {series.map((s) => (
            <Bar
              key={s.nombre}
              dataKey={s.nombre}
              stackId="semana"
              fill={s.color}
              radius={[0, 0, 0, 0]}
              maxBarSize={40}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
