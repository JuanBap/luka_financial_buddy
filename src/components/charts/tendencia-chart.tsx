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

export interface TendenciaPunto {
  mes: string;
  ingresos: number;
  gastos: number;
}

function abreviar(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1).replace(".0", "")}M`;
  if (v >= 1_000) return `$${Math.round(v / 1_000)}k`;
  return `$${v}`;
}

export function TendenciaChart({ data }: { data: TendenciaPunto[] }) {
  const vacio = data.every((d) => d.ingresos === 0 && d.gastos === 0);
  if (vacio) {
    return (
      <div className="flex items-center justify-center h-56 text-sm text-[var(--muted-foreground)]">
        Registra movimientos para ver tu tendencia mensual
      </div>
    );
  }

  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="mes"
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
            formatter={(v, name) => [formatCOP(Number(v)), name === "ingresos" ? "Ingresos" : "Gastos"]}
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
              <span style={{ color: "var(--muted-foreground)", fontSize: 12 }}>
                {value === "ingresos" ? "Ingresos" : "Gastos"}
              </span>
            )}
            iconType="circle"
            iconSize={8}
          />
          <Bar dataKey="ingresos" fill="#22c55e" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          <Bar dataKey="gastos" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
