"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCOP } from "@/lib/money";

export interface GastoPresupuestoItem {
  nombre: string;
  gastado: number;
  presupuesto: number;
  visual: number;
  color: string;
}

function abreviar(valor: number) {
  if (valor >= 1_000_000) return `$${(valor / 1_000_000).toFixed(1).replace(".0", "")}M`;
  if (valor >= 1_000) return `$${Math.round(valor / 1_000)}k`;
  return `$${valor}`;
}

export function GastoPresupuestoChart({ data }: { data: GastoPresupuestoItem[] }) {
  if (data.length === 0) {
    return <div className="flex h-64 items-center justify-center text-sm text-[var(--muted-foreground)]">Asigna un sobre para ver sus gastos aquí</div>;
  }

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 4 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="nombre" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis tickFormatter={abreviar} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const item = payload[0].payload as GastoPresupuestoItem;
              return <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-2 text-xs shadow"><p className="font-medium">{item.nombre}</p><p className="mt-1 text-[var(--muted-foreground)]">Gastado: {formatCOP(item.gastado)}</p><p className="text-[var(--muted-foreground)]">Presupuestado: {formatCOP(item.presupuesto)}</p></div>;
            }}
            contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--foreground)" }}
            itemStyle={{ color: "var(--foreground)" }}
            cursor={{ fill: "var(--muted)", opacity: 0.5 }}
          />
          <Bar dataKey="visual" shape={<BarraSobre />} maxBarSize={52} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function BarraSobre({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  payload,
}: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: GastoPresupuestoItem;
}) {
  if (!payload) return null;
  const alturaPresupuesto = payload.visual > 0 ? height * (payload.presupuesto / payload.visual) : 0;
  const alturaGastada = payload.visual > 0 ? height * (payload.gastado / payload.visual) : 0;

  return (
    <g>
      {alturaPresupuesto > 0 && <rect x={x} y={y + height - alturaPresupuesto} width={width} height={alturaPresupuesto} rx={5} ry={5} fill={payload.color} fillOpacity={0.2} />}
      {alturaGastada > 0 && (
        <rect x={x} y={y + height - alturaGastada} width={width} height={alturaGastada} rx={5} ry={5} fill={payload.color} />
      )}
    </g>
  );
}
