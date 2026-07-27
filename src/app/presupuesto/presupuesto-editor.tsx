"use client";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { guardarPresupuestos } from "@/server/presupuesto";
import { parseCOP, formatCOP } from "@/lib/money";
import { Sparkles, LayoutTemplate, Eraser, Check } from "lucide-react";
import { useRouter } from "next/navigation";

export interface CategoriaPlan {
  id: number;
  nombre: string;
  color: string;
  grupo: "necesidad" | "gusto";
  gastado: number;
  promedio3m: number;
  presupuesto: number;
}

interface Props {
  items: CategoriaPlan[];
  disponible: number;
  periodo: string;
  esMesActual: boolean;
  diasTranscurridos: number;
  diasMes: number;
}

function redondear(v: number): number {
  return Math.round(v / 10000) * 10000;
}

export function PresupuestoEditor({
  items,
  disponible,
  periodo,
  esMesActual,
  diasTranscurridos,
  diasMes,
}: Props) {
  const router = useRouter();
  const [valores, setValores] = useState<Record<number, number>>(
    Object.fromEntries(items.map((c) => [c.id, c.presupuesto]))
  );
  const [loading, setLoading] = useState(false);
  const [guardado, setGuardado] = useState(false);

  const asignado = useMemo(
    () => Object.values(valores).reduce((s, v) => s + v, 0),
    [valores]
  );
  const sinAsignar = disponible - asignado;

  const sumaNec = items
    .filter((c) => c.grupo === "necesidad")
    .reduce((s, c) => s + (valores[c.id] ?? 0), 0);
  const sumaGusto = items
    .filter((c) => c.grupo === "gusto")
    .reduce((s, c) => s + (valores[c.id] ?? 0), 0);

  const pctNec = disponible > 0 ? (sumaNec / disponible) * 100 : 0;
  const pctGusto = disponible > 0 ? (sumaGusto / disponible) * 100 : 0;
  const pctLibre = Math.max(0, 100 - pctNec - pctGusto);

  const hayHistorial = items.some((c) => c.promedio3m > 0);

  function setValor(id: number, monto: number) {
    setGuardado(false);
    setValores((prev) => ({ ...prev, [id]: monto }));
  }

  function sugerirHistorial() {
    setGuardado(false);
    setValores(Object.fromEntries(items.map((c) => [c.id, redondear(c.promedio3m)])));
  }

  function plantilla503020() {
    setGuardado(false);
    const nec = items.filter((c) => c.grupo === "necesidad");
    const gustos = items.filter((c) => c.grupo === "gusto");
    const bolsaNec = disponible * 0.5;
    const bolsaGusto = disponible * 0.3;

    const repartir = (grupo: CategoriaPlan[], bolsa: number): Record<number, number> => {
      const totalProm = grupo.reduce((s, c) => s + c.promedio3m, 0);
      const out: Record<number, number> = {};
      for (const c of grupo) {
        const peso = totalProm > 0 ? c.promedio3m / totalProm : 1 / grupo.length;
        out[c.id] = redondear(bolsa * peso);
      }
      return out;
    };

    setValores({ ...repartir(nec, bolsaNec), ...repartir(gustos, bolsaGusto) });
  }

  function limpiar() {
    setGuardado(false);
    setValores(Object.fromEntries(items.map((c) => [c.id, 0])));
  }

  async function guardar() {
    setLoading(true);
    await guardarPresupuestos(
      periodo,
      items.map((c) => ({ categoriaId: c.id, monto: valores[c.id] ?? 0 }))
    );
    router.refresh();
    setLoading(false);
    setGuardado(true);
  }

  return (
    <div className="space-y-5">
      {/* Totales en vivo */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border border-[var(--border)] p-3">
          <p className="text-xs text-[var(--muted-foreground)]">Disponible real</p>
          <p className="text-lg font-bold tabular-nums">{formatCOP(disponible)}</p>
        </div>
        <div className="rounded-lg border border-[var(--border)] p-3">
          <p className="text-xs text-[var(--muted-foreground)]">Asignado</p>
          <p className="text-lg font-bold tabular-nums">{formatCOP(asignado)}</p>
        </div>
        <div
          className={`rounded-lg border p-3 ${
            sinAsignar < 0
              ? "border-red-300 bg-red-50 dark:bg-red-950/30"
              : "border-[var(--border)]"
          }`}
        >
          <p className="text-xs text-[var(--muted-foreground)]">
            {sinAsignar >= 0 ? "Sin asignar (ahorro)" : "Sobregirado"}
          </p>
          <p className={`text-lg font-bold tabular-nums ${sinAsignar < 0 ? "text-red-500" : "text-green-600"}`}>
            {formatCOP(Math.abs(sinAsignar))}
          </p>
        </div>
      </div>

      {/* Barra 50/30/20 en vivo */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-xs font-medium text-[var(--muted-foreground)]">
            Tu mezcla vs regla 50/30/20
          </p>
          <p className="text-xs text-[var(--muted-foreground)] tabular-nums">
            {Math.round(pctNec)}% necesidades · {Math.round(pctGusto)}% gustos · {Math.round(pctLibre)}% libre
          </p>
        </div>
        <div className="relative">
          <div className="flex w-full h-3 rounded-full overflow-hidden bg-[var(--muted)]">
            <div className="h-full bg-sky-500" style={{ width: `${Math.min(pctNec, 100)}%` }} />
            <div className="h-full bg-pink-500" style={{ width: `${Math.min(pctGusto, 100 - Math.min(pctNec, 100))}%` }} />
            <div className="h-full bg-emerald-500" style={{ width: `${pctLibre}%` }} />
          </div>
          {/* Marcas ideales 50% y 80% */}
          <div className="absolute top-[-3px] h-[18px] w-px bg-[var(--foreground)] opacity-40" style={{ left: "50%" }} />
          <div className="absolute top-[-3px] h-[18px] w-px bg-[var(--foreground)] opacity-40" style={{ left: "80%" }} />
        </div>
        <div className="flex gap-4 mt-1.5 text-[11px] text-[var(--muted-foreground)]">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" /> Necesidades (ideal 50%)</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-pink-500" /> Gustos (ideal 30%)</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Libre/ahorro (ideal 20%)</span>
        </div>
      </div>

      {/* Asistente */}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={sugerirHistorial} disabled={!hayHistorial} title={hayHistorial ? "" : "Necesitas historial de gastos"}>
          <Sparkles size={14} className="mr-1.5" /> Sugerir por historial
        </Button>
        <Button variant="outline" size="sm" onClick={plantilla503020} disabled={disponible <= 0}>
          <LayoutTemplate size={14} className="mr-1.5" /> Plantilla 50/30/20
        </Button>
        <Button variant="ghost" size="sm" onClick={limpiar}>
          <Eraser size={14} className="mr-1.5" /> Limpiar
        </Button>
      </div>

      {/* Sobres */}
      <div className="space-y-3">
        {items.map((c) => {
          const monto = valores[c.id] ?? 0;
          const pct = monto > 0 ? Math.min((c.gastado / monto) * 100, 100) : 0;
          const sobrepasa = monto > 0 && c.gastado > monto;
          const cercano = monto > 0 && !sobrepasa && pct >= 80;

          // Proyección de cierre a ritmo actual
          let proyeccion: number | null = null;
          if (esMesActual && monto > 0 && c.gastado > 0 && diasTranscurridos > 0) {
            proyeccion = Math.round((c.gastado / diasTranscurridos) * diasMes);
          }

          return (
            <div key={c.id} className="rounded-lg border border-[var(--border)] p-3.5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 w-44 shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{c.nombre}</p>
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      {c.grupo === "necesidad" ? "necesidad" : "gusto"}
                      {c.promedio3m > 0 && ` · prom. ${formatCOP(c.promedio3m)}`}
                    </p>
                  </div>
                </div>

                <Input
                  className="max-w-[150px] tabular-nums"
                  placeholder="$ 0"
                  value={monto > 0 ? formatCOP(monto) : ""}
                  onChange={(e) => setValor(c.id, parseCOP(e.target.value))}
                />

                <div className="flex-1 min-w-[160px]">
                  {monto > 0 ? (
                    <>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className={sobrepasa ? "text-red-500 font-medium" : "text-[var(--muted-foreground)]"}>
                          {formatCOP(c.gastado)} gastado
                        </span>
                        {proyeccion !== null && (
                          <span className={proyeccion > monto ? "text-red-500 font-medium" : "text-green-600"}>
                            cierre ~{formatCOP(proyeccion)}
                          </span>
                        )}
                      </div>
                      <div className="w-full bg-[var(--muted)] rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-all ${
                            sobrepasa ? "bg-red-500" : cercano ? "bg-yellow-500" : "bg-green-500"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </>
                  ) : c.gastado > 0 ? (
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      {formatCOP(c.gastado)} gastado · sin sobre asignado
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={guardar} disabled={loading}>
          {loading ? "Guardando..." : "Guardar presupuesto"}
        </Button>
        {guardado && (
          <span className="flex items-center gap-1 text-sm text-green-600">
            <Check size={15} /> Guardado
          </span>
        )}
        {sinAsignar < 0 && (
          <span className="text-xs text-red-500">
            Asignaste {formatCOP(Math.abs(sinAsignar))} más de lo disponible
          </span>
        )}
      </div>
    </div>
  );
}
