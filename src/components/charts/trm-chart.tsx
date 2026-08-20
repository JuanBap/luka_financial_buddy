"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCOP } from "@/lib/money";

export interface PuntoTrmChart {
  fecha: string;
  valor: number;
}

export interface CompraTrmChart {
  id: number;
  fecha: string;
  cantidadUsd: number;
  trmCompra: number;
  nota?: string | null;
}

interface PuntoGrafica extends PuntoTrmChart {
  label: string;
  valorCompra: number | null;
  compras: CompraTrmChart[];
  referenciaAproximada: boolean;
}

function fechaCorta(fechaISO: string) {
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short" })
    .format(new Date(`${fechaISO}T12:00:00`))
    .replace(".", "");
}

function fechaCompleta(fechaISO: string) {
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(`${fechaISO}T12:00:00`));
}

function fechaMarcador(fechaISO: string) {
  return fechaCorta(fechaISO).replace(" de ", " ");
}

function formatoTrm(valor: number) {
  return `$${valor.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function construirPuntos(data: PuntoTrmChart[], compras: CompraTrmChart[]): PuntoGrafica[] {
  const historico = [...data].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const fechasHistoricas = new Set(historico.map((punto) => punto.fecha));
  const base = historico.map((punto) => ({ ...punto, referenciaAproximada: false }));

  for (const compra of compras) {
    if (fechasHistoricas.has(compra.fecha)) continue;
    const anterior = [...historico].reverse().find((punto) => punto.fecha < compra.fecha);
    const siguiente = historico.find((punto) => punto.fecha > compra.fecha);
    base.push({
      fecha: compra.fecha,
      valor: anterior?.valor ?? siguiente?.valor ?? compra.trmCompra,
      referenciaAproximada: true,
    });
    fechasHistoricas.add(compra.fecha);
  }

  const comprasPorFecha = new Map<string, CompraTrmChart[]>();
  for (const compra of compras) {
    const grupo = comprasPorFecha.get(compra.fecha) ?? [];
    grupo.push(compra);
    comprasPorFecha.set(compra.fecha, grupo);
  }

  return base.sort((a, b) => a.fecha.localeCompare(b.fecha)).map((punto) => {
    const comprasDelDia = comprasPorFecha.get(punto.fecha) ?? [];
    const totalUsd = comprasDelDia.reduce((total, compra) => total + compra.cantidadUsd, 0);
    const valorCompra = totalUsd > 0
      ? comprasDelDia.reduce((total, compra) => total + compra.cantidadUsd * compra.trmCompra, 0) / totalUsd
      : null;
    return {
      ...punto,
      label: fechaCorta(punto.fecha),
      valorCompra,
      compras: comprasDelDia,
    };
  });
}

function TooltipTrm({ active, payload }: { active?: boolean; payload?: Array<{ payload?: PuntoGrafica }> }) {
  const punto = payload?.find((item) => item.payload)?.payload;
  if (!active || !punto) return null;

  return (
    <div className="min-w-56 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 text-xs text-[var(--foreground)] shadow-xl">
      <p className="font-semibold capitalize">{fechaCompleta(punto.fecha)}</p>
      <div className="mt-2 flex items-center justify-between gap-4 text-[var(--muted-foreground)]">
        <span>TRM oficial{punto.referenciaAproximada ? " de referencia" : ""}</span>
        <span className="font-medium tabular-nums text-[var(--foreground)]">{formatoTrm(punto.valor)}</span>
      </div>
      {punto.compras.map((compra, indice) => {
        const diferencia = compra.trmCompra - punto.valor;
        const costo = Math.round(compra.cantidadUsd * compra.trmCompra);
        return (
          <div key={compra.id} className="mt-3 border-t border-[var(--border)] pt-3">
            <p className="flex items-center gap-2 font-semibold text-amber-500"><span className="h-2 w-2 rounded-full bg-amber-500" />{punto.compras.length > 1 ? `Compra ${indice + 1}` : "Tu compra"}</p>
            <div className="mt-2 space-y-1.5 text-[var(--muted-foreground)]">
              <p className="flex justify-between gap-4"><span>Recibiste</span><span className="font-medium tabular-nums text-[var(--foreground)]">US$ {compra.cantidadUsd.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></p>
              <p className="flex justify-between gap-4"><span>Tasa efectiva</span><span className="font-medium tabular-nums text-[var(--foreground)]">{formatoTrm(compra.trmCompra)}</span></p>
              <p className="flex justify-between gap-4"><span>Pagaste</span><span className="font-medium tabular-nums text-[var(--foreground)]">{formatCOP(costo)}</span></p>
              <p className="flex justify-between gap-4"><span>Vs. TRM</span><span className={`font-medium tabular-nums ${diferencia <= 0 ? "text-emerald-500" : "text-amber-500"}`}>{diferencia > 0 ? "+" : ""}{formatoTrm(diferencia)}</span></p>
            </div>
            {compra.nota && <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">{compra.nota}</p>}
          </div>
        );
      })}
    </div>
  );
}

export function TrmChart({
  data,
  trmPromedioCompra,
  compras,
}: {
  data: PuntoTrmChart[];
  trmPromedioCompra: number | null;
  compras: CompraTrmChart[];
}) {
  const puntos = construirPuntos(data, compras);
  if (puntos.length === 0) {
    return <div className="flex h-64 items-center justify-center text-sm text-[var(--muted-foreground)]">No se pudo cargar el histórico de la TRM en este momento</div>;
  }

  const valores = [
    ...puntos.map((punto) => punto.valor),
    ...compras.map((compra) => compra.trmCompra),
    ...(trmPromedioCompra !== null ? [trmPromedioCompra] : []),
  ];
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const pad = (max - min) * 0.14 || 20;
  const comprasOrdenadas = [...compras].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const fechasCompra = [...new Set(compras.map((compra) => compra.fecha))];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4 text-xs text-[var(--muted-foreground)]">
        <span className="flex items-center gap-2"><span className="h-0.5 w-6 bg-sky-500" />TRM oficial</span>
        {compras.length > 0 && <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-amber-500/20" />Tus compras</span>}
        {trmPromedioCompra !== null && <span className="flex items-center gap-2"><span className="w-6 border-t-2 border-dashed border-violet-400" />Tu tasa promedio</span>}
      </div>

      <div className="h-72 sm:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={puntos} margin={{ top: 14, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={38} />
            <YAxis domain={[Math.floor(min - pad), Math.ceil(max + pad)]} tickFormatter={(valor) => `$${Math.round(valor).toLocaleString("es-CO")}`} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} width={72} />
            <Tooltip content={<TooltipTrm />} cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3", strokeOpacity: 0.45 }} />
            <Area type="monotone" dataKey="valor" stroke="#0ea5e9" strokeWidth={2.5} fill="#0ea5e9" fillOpacity={0.1} isAnimationActive={false} />
            {trmPromedioCompra !== null && <ReferenceLine y={trmPromedioCompra} stroke="#a78bfa" strokeDasharray="5 5" />}
            {fechasCompra.map((fecha) => (
              <ReferenceLine
                key={fecha}
                x={fechaCorta(fecha)}
                stroke="#f59e0b"
                strokeDasharray="3 4"
                strokeOpacity={0.35}
                label={{ value: fechaMarcador(fecha), position: "insideTop", fill: "#f59e0b", fontSize: 11 }}
              />
            ))}
            <Line type="linear" dataKey="valorCompra" stroke="transparent" strokeWidth={0} connectNulls={false} dot={{ r: 6, fill: "#f59e0b", stroke: "var(--card)", strokeWidth: 3 }} activeDot={{ r: 8, fill: "#f59e0b", stroke: "#f59e0b", strokeOpacity: 0.25, strokeWidth: 7 }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {comprasOrdenadas.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {comprasOrdenadas.map((compra) => (
            <div key={compra.id} className="min-w-max rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs">
              <p className="flex items-center gap-1.5 font-medium"><span className="h-2 w-2 rounded-full bg-amber-500" />{fechaCorta(compra.fecha)}</p>
              <p className="mt-1 text-[var(--muted-foreground)]">US$ {compra.cantidadUsd.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · {formatoTrm(compra.trmCompra)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
