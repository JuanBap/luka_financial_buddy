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

function rectRedondeadoAbajo(x: number, y: number, width: number, height: number, radio: number) {
  const r = Math.min(radio, width / 2, height / 2);
  return `M ${x} ${y} H ${x + width} V ${y + height - r} Q ${x + width} ${y + height} ${x + width - r} ${y + height} H ${x + r} Q ${x} ${y + height} ${x} ${y + height - r} Z`;
}

function rectRedondeadoArriba(x: number, y: number, width: number, height: number, radio: number) {
  const r = Math.min(radio, width / 2, height / 2);
  return `M ${x + r} ${y} H ${x + width - r} Q ${x + width} ${y} ${x + width} ${y + r} V ${y + height} H ${x} V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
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
              const balance = item.presupuesto - item.gastado;
              return <div className={`rounded-lg border bg-[var(--card)] p-3 text-xs shadow ${balance < 0 ? "border-red-500/60" : "border-[var(--border)]"}`}><p className="font-medium">{item.nombre}</p><div className="mt-2 space-y-1"><p className="text-[var(--muted-foreground)]">Gastado: {formatCOP(item.gastado)}</p><p className="text-[var(--muted-foreground)]">Presupuestado: {formatCOP(item.presupuesto)}</p><div className="mt-2 border-t border-[var(--border)] pt-2"><p className={balance < 0 ? "font-semibold text-red-500" : "font-semibold text-emerald-600"}>{balance < 0 ? `Desfase: ${formatCOP(Math.abs(balance))}` : `Saldo disponible: ${formatCOP(balance)}`}</p></div></div></div>;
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
  const alturaCubierta = Math.min(alturaGastada, alturaPresupuesto);
  const alturaExcedida = Math.max(0, alturaGastada - alturaPresupuesto);
  const tieneDesfase = payload.gastado > payload.presupuesto;

  return (
    <g>
      {alturaPresupuesto > 0 && <rect x={x} y={y + height - alturaPresupuesto} width={width} height={alturaPresupuesto} rx={5} ry={5} fill={payload.color} fillOpacity={0.2} />}
      {alturaCubierta > 0 && (tieneDesfase
        ? <path d={rectRedondeadoAbajo(x, y + height - alturaCubierta, width, alturaCubierta, 5)} fill={payload.color} />
        : <rect x={x} y={y + height - alturaCubierta} width={width} height={alturaCubierta} rx={5} ry={5} fill={payload.color} />)}
      {alturaExcedida > 0 && (tieneDesfase && alturaCubierta > 0
        ? <path d={rectRedondeadoArriba(x, y + height - alturaGastada, width, alturaExcedida, 5)} fill="#ef4444" />
        : <rect x={x} y={y + height - alturaGastada} width={width} height={alturaExcedida} rx={5} ry={5} fill="#ef4444" />)}
    </g>
  );
}
