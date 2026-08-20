"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCOP } from "@/lib/money";
import { useDashboardPrivacidad } from "@/app/dashboard-privacidad";

export interface PuntoDisponible {
  dia: number;
  disponible: number;
}

function abreviar(valor: number) {
  const absoluto = Math.abs(valor);
  const signo = valor < 0 ? "−" : "";
  if (absoluto >= 1_000_000) return `${signo}$${(absoluto / 1_000_000).toFixed(1).replace(".0", "")}M`;
  if (absoluto >= 1_000) return `${signo}$${Math.round(absoluto / 1_000)}k`;
  return `${signo}$${absoluto}`;
}

export function SaldoDisponibleChart({ data }: { data: PuntoDisponible[] }) {
  const { ocultarValores } = useDashboardPrivacidad();
  const ultimo = data.at(-1)?.disponible ?? 0;
  const color = ultimo >= 0 ? "#8b5cf6" : "#ef4444";

  if (data.length === 0) {
    return <div className="flex h-64 items-center justify-center text-sm text-[var(--muted-foreground)]">Sin datos para este periodo</div>;
  }

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="saldoDisponible" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="dia"
            tickFormatter={(dia) => Number(dia) === 0 ? "Inicio" : `${dia}`}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tickFormatter={(valor) => ocultarValores ? "•••" : abreviar(Number(valor))}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={54}
          />
          <Tooltip
            formatter={(valor) => [ocultarValores ? "••••••" : formatCOP(Number(valor)), "Disponible"]}
            labelFormatter={(dia) => Number(dia) === 0 ? "Inicio del mes" : `Día ${dia}`}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
              color: "var(--foreground)",
            }}
            itemStyle={{ color: "var(--foreground)" }}
          />
          <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
          <Area
            type="monotone"
            dataKey="disponible"
            stroke={color}
            strokeWidth={2.5}
            fill="url(#saldoDisponible)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
