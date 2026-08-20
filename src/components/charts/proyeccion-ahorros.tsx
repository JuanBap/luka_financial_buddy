"use client";
import { useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { formatCOP } from "@/lib/money";
import { DashboardValor, useDashboardPrivacidad } from "@/app/dashboard-privacidad";

export interface CuentaProyeccion {
  nombre: string;
  color: string;
  saldo: number;
  tasaEa: number;
}

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

function abreviar(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1).replace(".0", "")}M`;
  if (v >= 1_000) return `$${Math.round(v / 1_000)}k`;
  return `$${v}`;
}

function tasaMensual(ea: number): number {
  return Math.pow(1 + ea / 100, 1 / 12) - 1;
}

export function ProyeccionAhorros({ cuentas }: { cuentas: CuentaProyeccion[] }) {
  const [aporteMensual, setAporteMensual] = useState(0);
  const { ocultarValores } = useDashboardPrivacidad();

  // El aporte mensual va a la cuenta con mejor tasa
  const mejorIdx = useMemo(() => {
    let idx = 0;
    cuentas.forEach((c, i) => {
      if (c.tasaEa > cuentas[idx].tasaEa) idx = i;
    });
    return idx;
  }, [cuentas]);

  const { data, totalFinal, rendimientos } = useMemo(() => {
    const hoy = new Date();
    const puntos = [];
    for (let k = 0; k <= 12; k++) {
      const d = new Date(hoy.getFullYear(), hoy.getMonth() + k, 1);
      const punto: Record<string, number | string> = {
        mes: k === 0 ? "Hoy" : `${MESES[d.getMonth()]}${d.getMonth() === 0 ? ` ${String(d.getFullYear()).slice(2)}` : ""}`,
      };
      cuentas.forEach((c, i) => {
        const im = tasaMensual(c.tasaEa);
        let valor = c.saldo * Math.pow(1 + im, k);
        if (i === mejorIdx && aporteMensual > 0 && k > 0) {
          valor += im > 0 ? aporteMensual * ((Math.pow(1 + im, k) - 1) / im) : aporteMensual * k;
        }
        punto[c.nombre] = Math.round(valor);
      });
      puntos.push(punto);
    }
    const ultimo = puntos[12];
    const total = cuentas.reduce((s, c) => s + Number(ultimo[c.nombre] ?? 0), 0);
    const invertido = cuentas.reduce((s, c) => s + c.saldo, 0) + aporteMensual * 12;
    return { data: puntos, totalFinal: total, rendimientos: total - invertido };
  }, [cuentas, aporteMensual, mejorIdx]);

  if (cuentas.length === 0) return null;

  return (
    <div className="space-y-4">
      {/* Control de aporte */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="aporte" className="text-xs font-medium text-[var(--muted-foreground)]">
              ¿Y si ahorras cada mes?
            </label>
            <DashboardValor className="text-sm font-bold tabular-nums">{formatCOP(aporteMensual)}/mes</DashboardValor>
          </div>
          <input
            id="aporte"
            type="range"
            min={0}
            max={2000000}
            step={50000}
            value={aporteMensual}
            onChange={(e) => setAporteMensual(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </div>
        <div className="flex gap-6">
          <div>
            <p className="text-xs text-[var(--muted-foreground)]">En 12 meses tendrías</p>
            <p className="text-lg font-bold tabular-nums text-emerald-500"><DashboardValor>{formatCOP(totalFinal)}</DashboardValor></p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted-foreground)]">Rendimientos ganados</p>
            <p className="text-lg font-bold tabular-nums text-violet-400"><DashboardValor>+{formatCOP(Math.max(0, rendimientos))}</DashboardValor></p>
          </div>
        </div>
      </div>
      {aporteMensual > 0 && (
        <p className="text-[11px] text-[var(--muted-foreground)]">
          El aporte mensual se simula en <strong>{cuentas[mejorIdx].nombre}</strong> (tu mejor tasa: {cuentas[mejorIdx].tasaEa}% E.A.)
        </p>
      )}

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="mes"
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(valor) => ocultarValores ? "•••" : abreviar(valor)}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={52}
            />
            <Tooltip
              formatter={(v, name) => [ocultarValores ? "••••••" : formatCOP(Number(v)), name as string]}
              contentStyle={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                fontSize: 12,
                color: "var(--foreground)",
              }}
              itemStyle={{ color: "var(--foreground)" }}
            />
            <Legend
              formatter={(value) => (
                <span style={{ color: "var(--muted-foreground)", fontSize: 12 }}>{value}</span>
              )}
              iconType="circle"
              iconSize={8}
            />
            {cuentas.map((c) => (
              <Area
                key={c.nombre}
                type="monotone"
                dataKey={c.nombre}
                stackId="1"
                stroke={c.color}
                strokeWidth={2}
                fill={c.color}
                fillOpacity={0.25}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
