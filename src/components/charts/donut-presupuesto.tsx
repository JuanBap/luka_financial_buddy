"use client";

import { useState } from "react";
import { formatCOP } from "@/lib/money";

export interface MacroPresupuestoSlice {
  nombre: string;
  presupuestado: number;
  gastado: number;
  color: string;
}

function punto(cx: number, cy: number, radio: number, angulo: number) {
  const radianes = (angulo * Math.PI) / 180;
  return { x: cx + radio * Math.cos(radianes), y: cy + radio * Math.sin(radianes) };
}

function sectorAnular(cx: number, cy: number, radioInterior: number, radioExterior: number, inicio: number, fin: number) {
  const amplitud = Math.max(0.01, fin - inicio);
  const exteriorInicio = punto(cx, cy, radioExterior, inicio);
  const exteriorFin = punto(cx, cy, radioExterior, fin);
  const interiorFin = punto(cx, cy, radioInterior, fin);
  const interiorInicio = punto(cx, cy, radioInterior, inicio);
  const arcoLargo = amplitud > 180 ? 1 : 0;
  return [
    `M ${exteriorInicio.x} ${exteriorInicio.y}`,
    `A ${radioExterior} ${radioExterior} 0 ${arcoLargo} 1 ${exteriorFin.x} ${exteriorFin.y}`,
    `L ${interiorFin.x} ${interiorFin.y}`,
    `A ${radioInterior} ${radioInterior} 0 ${arcoLargo} 0 ${interiorInicio.x} ${interiorInicio.y}`,
    "Z",
  ].join(" ");
}

export function DonutPresupuesto({ data, total, posible, size = 528, ocultarValores = false }: { data: MacroPresupuestoSlice[]; total: number; posible: number; size?: number; ocultarValores?: boolean }) {
  const [hovered, setHovered] = useState<MacroPresupuestoSlice | null>(null);
  const valorVisible = (valor: number) => ocultarValores ? "••••••" : formatCOP(valor);
  const slices = data.filter((item) => Math.max(item.presupuestado, item.gastado) > 0);
  if (slices.length === 0) return <div className="flex items-center justify-center text-sm text-[var(--muted-foreground)]" style={{ width: size, height: size }}>Asigna un monto para ver tu distribución</div>;

  const centro = size / 2;
  const radioInterior = size * 0.32;
  const radioExterior = size * 0.47;
  const separacion = 3;
  const totalVisual = slices.reduce((suma, item) => suma + Math.max(item.presupuestado, item.gastado), 0);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label="Presupuesto por grupo macro" shapeRendering="geometricPrecision">
        {slices.map((item, indice) => {
          const capacidadVisual = Math.max(item.presupuestado, item.gastado);
          const amplitud = (capacidadVisual / totalVisual) * 360;
          const anguloInicial = -90 + slices
            .slice(0, indice)
            .reduce((totalAngulo, anterior) => totalAngulo + (Math.max(anterior.presupuestado, anterior.gastado) / totalVisual) * 360, 0);
          const inicio = anguloInicial + separacion / 2;
          const fin = anguloInicial + amplitud - separacion / 2;
          const proporcionPresupuestada = item.presupuestado / capacidadVisual;
          const proporcionGastada = item.gastado / capacidadVisual;
          const finPresupuestado = inicio + (fin - inicio) * proporcionPresupuestada;
          const finGastado = inicio + (fin - inicio) * proporcionGastada;
          return (
            <g key={item.nombre} onMouseEnter={() => setHovered(item)} onMouseLeave={() => setHovered(null)} style={{ cursor: "pointer" }}>
              <title>{ocultarValores ? `${item.nombre}: valores ocultos` : `${item.nombre}: ${formatCOP(item.gastado)} gastado de ${formatCOP(item.presupuestado)}`}</title>
              {proporcionPresupuestada > 0 && <path d={sectorAnular(centro, centro, radioInterior, radioExterior, inicio, finPresupuestado)} fill={item.color} fillOpacity="0.2" />}
              {proporcionGastada > 0 && <path d={sectorAnular(centro, centro, radioInterior, radioExterior, inicio, finGastado)} fill={item.color} />}
            </g>
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        {hovered ? (
          <>
            <span className="max-w-[150px] truncate text-center text-sm font-medium" style={{ color: hovered.color }}>{hovered.nombre}</span>
            <span className="mt-1 text-[11px] text-[var(--muted-foreground)]">Gastado</span>
            <span className="text-lg font-bold tabular-nums">{valorVisible(hovered.gastado)}</span>
            <span className={`mt-1 text-xs font-semibold tabular-nums ${hovered.presupuestado - hovered.gastado < 0 ? "text-red-500" : "text-emerald-600"}`}>
              {ocultarValores ? "••••••" : hovered.presupuestado - hovered.gastado < 0 ? `Desfase ${formatCOP(Math.abs(hovered.presupuestado - hovered.gastado))}` : `Disponible ${formatCOP(hovered.presupuestado - hovered.gastado)}`}
            </span>
          </>
        ) : (
          <>
            <span className="text-sm text-[var(--muted-foreground)]">Presupuestado</span>
            <span className="text-2xl font-bold tabular-nums">{valorVisible(total)}</span>
            <span className="mt-1 text-xs text-[var(--muted-foreground)]">de {valorVisible(posible)} posible</span>
          </>
        )}
      </div>
    </div>
  );
}
