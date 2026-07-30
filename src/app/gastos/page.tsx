import { getMovimientos, getCategorias } from "@/server/gastos";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { MovimientoForm } from "./movimiento-form";
import { MovimientoRow } from "./movimiento-row";
import { DonutGastos, type DonutSlice } from "@/components/charts/donut-gastos";
import { PeriodoNav } from "@/components/periodo-nav";
import { PageHeader } from "@/components/page-header";
import { TabsVista } from "@/components/tabs-vista";
import { ShoppingCart, TrendingUp, Receipt, CalendarDays } from "lucide-react";
import type { Movimiento } from "@/db/schema";

function labelDia(fecha: string): string {
  const d = new Date(fecha + "T00:00:00");
  const dias = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${dias[d.getDay()]} ${d.getDate()} ${meses[d.getMonth()]}`;
}

export default async function GastosPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const params = await searchParams;
  const periodo = params.periodo ?? periodoActual();
  const esMesActual = periodo === periodoActual();

  const [movimientos, categorias] = await Promise.all([
    getMovimientos(periodo),
    getCategorias(),
  ]);

  const gastos = movimientos.filter((m) => m.tipo === "gasto");
  const ingresos = movimientos.filter((m) => m.tipo === "ingreso");
  const totalGastos = gastos.reduce((s, m) => s + m.monto, 0);
  const totalIngresos = ingresos.reduce((s, m) => s + m.monto, 0);

  const catMap = Object.fromEntries(categorias.map((c) => [c.id, c]));

  // Rollup de gastos por categoría raíz (subcategorías suman al padre)
  const porCategoria = new Map<string, DonutSlice>();
  for (const g of gastos) {
    const cat = g.categoriaId ? catMap[g.categoriaId] : undefined;
    const raiz = cat?.padreId ? catMap[cat.padreId] : cat;
    const nombre = raiz?.nombre ?? "Sin categoría";
    const color = raiz?.color ?? "#64748b";
    const prev = porCategoria.get(nombre);
    porCategoria.set(nombre, { name: nombre, value: (prev?.value ?? 0) + g.monto, color });
  }
  const donutData = [...porCategoria.values()].sort((a, b) => b.value - a.value);

  // Promedio diario de gasto
  const [anio, mes] = periodo.split("-").map(Number);
  const hoy = new Date();
  const diasTranscurridos = esMesActual
    ? hoy.getDate()
    : new Date(anio, mes, 0).getDate();
  const promedioDiario = diasTranscurridos > 0 ? Math.round(totalGastos / diasTranscurridos) : 0;

  // Agrupar movimientos por día
  const porDia = new Map<string, Movimiento[]>();
  for (const m of movimientos) {
    const lista = porDia.get(m.fecha) ?? [];
    lista.push(m);
    porDia.set(m.fecha, lista);
  }
  const dias = [...porDia.keys()].sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-6">
      <PageHeader
        icon={ShoppingCart}
        tint="#ef4444"
        title="Gastos"
        subtitle="Movimientos y distribución por categoría"
      >
        <TabsVista
          activo="mensual"
          opciones={[
            { value: "mensual", label: "Mensual", href: "/gastos" },
            { value: "semanal", label: "Semanal", href: "/gastos/semanal" },
          ]}
        />
        <PeriodoNav periodo={periodo} basePath="/gastos" />
      </PageHeader>

      {/* Stats */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <ShoppingCart size={14} /> Gastado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-red-500">{formatCOP(totalGastos)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <TrendingUp size={14} /> Ingresos registrados
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-green-600">{formatCOP(totalIngresos)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <CalendarDays size={14} /> Promedio diario
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{formatCOP(promedioDiario)}</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">{diasTranscurridos} día{diasTranscurridos !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <Receipt size={14} /> Movimientos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{movimientos.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Distribución + registro */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <Card>
          <CardHeader>
            <CardTitle>¿En qué se fue la plata?</CardTitle>
            <CardDescription>Gasto por categoría en {periodoLabel(periodo)}</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutGastos data={donutData} total={totalGastos} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Registro rápido</CardTitle>
            <CardDescription>Agrega un gasto en segundos</CardDescription>
          </CardHeader>
          <CardContent>
            <MovimientoForm categorias={categorias} />
          </CardContent>
        </Card>
      </div>

      {/* Lista agrupada por día */}
      <Card>
        <CardHeader>
          <CardTitle>Movimientos</CardTitle>
          <CardDescription>
            {movimientos.length} movimiento{movimientos.length !== 1 ? "s" : ""} en {periodoLabel(periodo)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {movimientos.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-6">
              No hay movimientos este mes. Registra tu primer gasto arriba.
            </p>
          ) : (
            <div className="space-y-5">
              {dias.map((fecha) => {
                const delDia = porDia.get(fecha)!;
                const totalDia = delDia.reduce(
                  (s, m) => s + (m.tipo === "gasto" ? -m.monto : m.monto),
                  0
                );
                return (
                  <div key={fecha}>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                        {labelDia(fecha)}
                      </p>
                      <p className={`text-xs font-medium tabular-nums ${totalDia < 0 ? "text-red-500" : "text-green-600"}`}>
                        {totalDia < 0 ? "-" : "+"}{formatCOP(Math.abs(totalDia))}
                      </p>
                    </div>
                    <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] px-3">
                      {delDia.map((m) => (
                        <MovimientoRow
                          key={m.id}
                          movimiento={m}
                          categoria={m.categoriaId ? catMap[m.categoriaId] : undefined}
                          categorias={categorias}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
