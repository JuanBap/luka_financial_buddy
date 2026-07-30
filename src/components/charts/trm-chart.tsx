"use client";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";

export interface PuntoTrmChart {
  fecha: string;
  valor: number;
}

function labelFecha(fechaISO: string): string {
  const d = new Date(fechaISO + "T00:00:00");
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d.getDate()} ${meses[d.getMonth()]}`;
}

export function TrmChart({
  data,
  trmPromedioCompra,
}: {
  data: PuntoTrmChart[];
  trmPromedioCompra: number | null;
}) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-56 text-sm text-[var(--muted-foreground)]">
        No se pudo cargar el histórico de la TRM en este momento
      </div>
    );
  }

  const puntos = data.map((p) => ({ ...p, label: labelFecha(p.fecha) }));
  const valores = data.map((d) => d.valor);
  const min = Math.min(...valores, trmPromedioCompra ?? Infinity);
  const max = Math.max(...valores, trmPromedioCompra ?? -Infinity);
  const pad = (max - min) * 0.1 || 20;

  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={puntos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={30}
          />
          <YAxis
            domain={[Math.floor(min - pad), Math.ceil(max + pad)]}
            tickFormatter={(v) => `$${Math.round(v)}`}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={60}
          />
          <Tooltip
            formatter={(v) => [`$${Number(v).toFixed(2)}`, "TRM"]}
            labelFormatter={(label) => label}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
              color: "var(--foreground)",
            }}
            itemStyle={{ color: "var(--foreground)" }}
          />
          {trmPromedioCompra !== null && (
            <ReferenceLine
              y={trmPromedioCompra}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              label={{
                value: `tu promedio: $${Math.round(trmPromedioCompra)}`,
                position: "insideTopLeft",
                fill: "#f59e0b",
                fontSize: 11,
              }}
            />
          )}
          <Area
            type="monotone"
            dataKey="valor"
            stroke="#3b82f6"
            strokeWidth={2}
            fill="#3b82f6"
            fillOpacity={0.12}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
