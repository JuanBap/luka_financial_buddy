import { getMovimientosRango, getCategorias } from "@/server/gastos";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCOP } from "@/lib/money";
import {
  inicioSemana,
  finDeSemana,
  semanaVecina,
  semanaLabel,
  semanaLabelCorto,
} from "@/lib/semana";
import { PageHeader } from "@/components/page-header";
import { TabsVista } from "@/components/tabs-vista";
import { SemanaNav } from "@/components/semana-nav";
import { DonutGastos, type DonutSlice } from "@/components/charts/donut-gastos";
import { SemanaStackedChart, type SemanaCategoriaSerie } from "@/components/charts/semana-stacked-chart";
import { MovimientoRow } from "../movimiento-row";
import { ShoppingCart, TrendingDown, TrendingUp, Minus, CalendarRange } from "lucide-react";
import type { Categoria, Movimiento } from "@/db/schema";

const SEMANAS_TENDENCIA = 8;
const TOP_CATEGORIAS = 5;
const GRIS_OTROS = "#94a3b8";

function labelDia(fecha: string): string {
  const d = new Date(fecha + "T00:00:00");
  const dias = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${dias[d.getDay()]} ${d.getDate()} ${meses[d.getMonth()]}`;
}

function raizDe(m: Movimiento, catMap: Record<number, Categoria>) {
  const cat = m.categoriaId ? catMap[m.categoriaId] : undefined;
  return cat?.padreId ? catMap[cat.padreId] : cat;
}

export default async function GastosSemanalPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string }>;
}) {
  const params = await searchParams;
  const semana = params.semana ?? inicioSemana();
  const fin = finDeSemana(semana);
  const semanaAnteriorInicio = semanaVecina(semana, -1);

  // Ventana amplia para la tendencia de 8 semanas (incluye la semana seleccionada)
  const desdeTendencia = semanaVecina(semana, -(SEMANAS_TENDENCIA - 1));
  const [movsVentana, categorias] = await Promise.all([
    getMovimientosRango(desdeTendencia, fin),
    getCategorias(),
  ]);

  const catMap = Object.fromEntries(categorias.map((c) => [c.id, c])) as Record<number, Categoria>;

  const movsSemana = movsVentana.filter((m) => m.fecha >= semana && m.fecha <= fin);
  const gastosSemana = movsSemana.filter((m) => m.tipo === "gasto");
  const totalSemana = gastosSemana.reduce((s, m) => s + m.monto, 0);

  const movsSemanaAnterior = movsVentana.filter(
    (m) => m.fecha >= semanaAnteriorInicio && m.fecha < semana && m.tipo === "gasto"
  );
  const totalSemanaAnterior = movsSemanaAnterior.reduce((s, m) => s + m.monto, 0);
  const variacionPct =
    totalSemanaAnterior > 0
      ? Math.round(((totalSemana - totalSemanaAnterior) / totalSemanaAnterior) * 100)
      : null;

  // Promedio de las últimas 4 semanas completas (sin contar la semana en curso si aún no termina)
  const hoyISO = new Date().toISOString().split("T")[0];
  const semanaEsActual = fin >= hoyISO;
  const semanasParaPromedio = 4;
  let sumaPromedio = 0;
  for (let i = semanaEsActual ? 1 : 0; i < semanasParaPromedio + (semanaEsActual ? 1 : 0); i++) {
    const ini = semanaVecina(semana, -i);
    const finI = finDeSemana(ini);
    sumaPromedio += movsVentana
      .filter((m) => m.fecha >= ini && m.fecha <= finI && m.tipo === "gasto")
      .reduce((s, m) => s + m.monto, 0);
  }
  const promedio4Semanas = Math.round(sumaPromedio / semanasParaPromedio);

  // Día con más gasto de la semana seleccionada
  const gastoPorDia = new Map<string, number>();
  for (const m of gastosSemana) {
    gastoPorDia.set(m.fecha, (gastoPorDia.get(m.fecha) ?? 0) + m.monto);
  }
  const diaTop = [...gastoPorDia.entries()].sort((a, b) => b[1] - a[1])[0];

  // Dona de la semana seleccionada (rollup a categoría raíz)
  const porCategoriaSemana = new Map<string, DonutSlice>();
  for (const g of gastosSemana) {
    const raiz = raizDe(g, catMap);
    const nombre = raiz?.nombre ?? "Sin categoría";
    const color = raiz?.color ?? GRIS_OTROS;
    const prev = porCategoriaSemana.get(nombre);
    porCategoriaSemana.set(nombre, { name: nombre, value: (prev?.value ?? 0) + g.monto, color });
  }
  const donutData = [...porCategoriaSemana.values()].sort((a, b) => b.value - a.value);

  // Totales por categoría en toda la ventana, para elegir el top N de la gráfica apilada
  const totalPorCategoriaVentana = new Map<string, number>();
  for (const g of movsVentana.filter((m) => m.tipo === "gasto")) {
    const raiz = raizDe(g, catMap);
    const nombre = raiz?.nombre ?? "Sin categoría";
    totalPorCategoriaVentana.set(nombre, (totalPorCategoriaVentana.get(nombre) ?? 0) + g.monto);
  }
  const catOrdenadas = [...totalPorCategoriaVentana.entries()].sort((a, b) => b[1] - a[1]);
  const topNombres = new Set(catOrdenadas.slice(0, TOP_CATEGORIAS).map(([n]) => n));
  const hayOtros = catOrdenadas.length > TOP_CATEGORIAS;

  const colorPorNombre = new Map<string, string>();
  for (const c of categorias) {
    if (!c.padreId) colorPorNombre.set(c.nombre, c.color);
  }

  const series: SemanaCategoriaSerie[] = [
    ...[...topNombres].map((nombre) => ({ nombre, color: colorPorNombre.get(nombre) ?? GRIS_OTROS })),
    ...(hayOtros ? [{ nombre: "Otros", color: GRIS_OTROS }] : []),
  ];

  // Bucket de las últimas SEMANAS_TENDENCIA semanas
  const dataTendencia: Record<string, string | number>[] = [];
  for (let i = SEMANAS_TENDENCIA - 1; i >= 0; i--) {
    const ini = semanaVecina(semana, -i);
    const finI = finDeSemana(ini);
    const punto: Record<string, string | number> = { semana: semanaLabelCorto(ini) };
    for (const nombre of topNombres) punto[nombre] = 0;
    if (hayOtros) punto["Otros"] = 0;

    for (const m of movsVentana) {
      if (m.tipo !== "gasto" || m.fecha < ini || m.fecha > finI) continue;
      const raiz = raizDe(m, catMap);
      const nombre = raiz?.nombre ?? "Sin categoría";
      const key = topNombres.has(nombre) ? nombre : "Otros";
      punto[key] = (Number(punto[key]) || 0) + m.monto;
    }
    dataTendencia.push(punto);
  }

  const porDia = new Map<string, Movimiento[]>();
  for (const m of movsSemana) {
    const lista = porDia.get(m.fecha) ?? [];
    lista.push(m);
    porDia.set(m.fecha, lista);
  }
  const diasOrdenados = [...porDia.keys()].sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-6">
      <PageHeader
        icon={ShoppingCart}
        tint="#ef4444"
        title="Gastos"
        subtitle="Control semanal de hábitos de consumo"
      >
        <TabsVista
          activo="semanal"
          opciones={[
            { value: "mensual", label: "Mensual", href: "/gastos" },
            { value: "semanal", label: "Semanal", href: "/gastos/semanal" },
          ]}
        />
        <SemanaNav semana={semana} basePath="/gastos/semanal" />
      </PageHeader>

      {/* Stats */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <ShoppingCart size={14} /> Gastado esta semana
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-red-500 tabular-nums">{formatCOP(totalSemana)}</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">{semanaLabel(semana)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              {variacionPct === null ? (
                <Minus size={14} />
              ) : variacionPct > 0 ? (
                <TrendingUp size={14} className="text-red-500" />
              ) : (
                <TrendingDown size={14} className="text-green-600" />
              )}
              vs. semana anterior
            </CardTitle>
          </CardHeader>
          <CardContent>
            {variacionPct === null ? (
              <p className="text-xl font-bold">—</p>
            ) : (
              <p className={`text-xl font-bold tabular-nums ${variacionPct > 0 ? "text-red-500" : "text-green-600"}`}>
                {variacionPct > 0 ? "+" : ""}
                {variacionPct}%
              </p>
            )}
            <p className="text-xs text-[var(--muted-foreground)] mt-1">{formatCOP(totalSemanaAnterior)} la semana pasada</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <CalendarRange size={14} /> Promedio 4 semanas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums">{formatCOP(promedio4Semanas)}</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">semanas anteriores completas</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <ShoppingCart size={14} /> Día con más gasto
            </CardTitle>
          </CardHeader>
          <CardContent>
            {diaTop ? (
              <>
                <p className="text-xl font-bold tabular-nums">{formatCOP(diaTop[1])}</p>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">{labelDia(diaTop[0])}</p>
              </>
            ) : (
              <p className="text-xl font-bold">—</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tendencia semanal por categoría */}
      <Card>
        <CardHeader>
          <CardTitle>Tus hábitos semana a semana</CardTitle>
          <CardDescription>
            Gasto por categoría en las últimas {SEMANAS_TENDENCIA} semanas — identifica dónde se repite el gasto
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SemanaStackedChart data={dataTendencia} series={series} />
        </CardContent>
      </Card>

      {/* Distribución de la semana + lista */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <Card>
          <CardHeader>
            <CardTitle>¿En qué se fue la plata esta semana?</CardTitle>
            <CardDescription>{semanaLabel(semana)}</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutGastos data={donutData} total={totalSemana} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Movimientos</CardTitle>
            <CardDescription>
              {movsSemana.length} movimiento{movsSemana.length !== 1 ? "s" : ""} en {semanaLabel(semana)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {movsSemana.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)] text-center py-6">
                No hay movimientos esta semana.
              </p>
            ) : (
              <div className="space-y-4">
                {diasOrdenados.map((fecha) => (
                  <div key={fecha}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)] mb-1">
                      {labelDia(fecha)}
                    </p>
                    <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] px-3">
                      {porDia.get(fecha)!.map((m) => (
                        <MovimientoRow
                          key={m.id}
                          movimiento={m}
                          categoria={m.categoriaId ? catMap[m.categoriaId] : undefined}
                          categorias={categorias}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
