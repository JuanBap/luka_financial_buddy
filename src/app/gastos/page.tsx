import { getMovimientos, getCategorias, getGastosFijosPeriodo, getIngresosParaPresupuesto } from "@/server/gastos";
import { getDeudas } from "@/server/deudas";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { periodoActual, periodoLabel } from "@/lib/money";
import { MovimientoForm } from "./movimiento-form";
import { GastosFijosCard } from "./gastos-fijos-card";
import { MovimientoRow } from "./movimiento-row";
import { type DonutSlice } from "@/components/charts/donut-gastos";
import { GastosBreakdownCard } from "./gastos-breakdown-card";
import { GastosPrivacidadProvider } from "./gastos-privacidad";
import { GastosSummaryCards } from "./gastos-summary-cards";
import { MovimientosDescripcion, TotalDiaProtegido } from "./movimientos-privacidad";
import { PeriodoNav } from "@/components/periodo-nav";
import { PageHeader } from "@/components/page-header";
import { TabsVista } from "@/components/tabs-vista";
import { ShoppingCart } from "lucide-react";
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

  const [movimientos, categorias, ingresosParaPresupuesto, gastosFijos, deudas] = await Promise.all([
    getMovimientos(periodo),
    getCategorias(),
    getIngresosParaPresupuesto(periodo),
    getGastosFijosPeriodo(periodo),
    getDeudas(),
  ]);

  const gastos = movimientos.filter((m) => m.tipo === "gasto");
  const totalGastos = gastos.reduce((s, m) => s + m.monto, 0);
  const gastosFijosPendientes = gastosFijos.filter(({ pago }) => pago.estado === "pendiente");
  const totalFijosPendientes = gastosFijosPendientes.reduce((suma, { regla }) => suma + regla.monto, 0);
  const totalSalidas = totalGastos + totalFijosPendientes;
  const totalIngresos = ingresosParaPresupuesto;

  const catMap = Object.fromEntries(categorias.map((c) => [c.id, c]));

  // Rollup de gastos por categoría raíz (subcategorías suman al padre)
  const porCategoria = new Map<string, DonutSlice>();
  for (const g of gastos) {
    if (g.esAhorro) {
      const previo = porCategoria.get("Ahorro / inversión");
      porCategoria.set("Ahorro / inversión", { name: "Ahorro / inversión", value: (previo?.value ?? 0) + g.monto, color: "#0ea5e9", textured: true });
      continue;
    }
    const cat = g.categoriaId ? catMap[g.categoriaId] : undefined;
    const raiz = cat?.padreId ? catMap[cat.padreId] : cat;
    const nombre = raiz?.nombre ?? "Sin categoría";
    const color = raiz?.color ?? "#64748b";
    const prev = porCategoria.get(nombre);
    porCategoria.set(nombre, { name: nombre, value: (prev?.value ?? 0) + g.monto, color });
  }
  for (const { regla } of gastosFijosPendientes) {
    const cat = regla.categoriaId ? catMap[regla.categoriaId] : undefined;
    const raiz = cat?.padreId ? catMap[cat.padreId] : cat;
    const nombre = raiz?.nombre ?? "Gastos fijos";
    const color = raiz?.color ?? "#8b5cf6";
    const previo = porCategoria.get(nombre);
    porCategoria.set(nombre, { name: nombre, value: (previo?.value ?? 0) + regla.monto, color });
  }
  const donutData = [...porCategoria.values()].sort((a, b) => b.value - a.value);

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

      <GastosPrivacidadProvider>
      <GastosSummaryCards totalSalidas={totalSalidas} totalFijosPendientes={totalFijosPendientes} totalIngresos={totalIngresos} movimientos={movimientos.length} periodo={periodoLabel(periodo)} />

      {/* Distribución + registro */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <GastosBreakdownCard
          data={donutData}
          total={totalSalidas}
          disponible={totalIngresos - totalSalidas}
          periodo={periodoLabel(periodo)}
        />

        <Card className="h-full flex flex-col">
          <CardHeader>
            <CardTitle>Registro rápido</CardTitle>
            <CardDescription>Registra un gasto, ingreso, ahorro o aporte a una deuda</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            <MovimientoForm categorias={categorias} deudas={deudas} periodo={periodo} />
          </CardContent>
        </Card>
      </div>

      {/* Movimientos y gastos fijos */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
      <Card className="h-full flex flex-col">
        <CardHeader>
          <CardTitle>Movimientos</CardTitle>
          <CardDescription>
            <MovimientosDescripcion cantidad={movimientos.length} periodo={periodoLabel(periodo)} />
          </CardDescription>
        </CardHeader>
        <CardContent className="flex-1">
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
                      <TotalDiaProtegido total={totalDia} />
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
      <Card className="h-full flex flex-col">
        <CardHeader><CardTitle>Gastos fijos</CardTitle><CardDescription>Compromisos recurrentes del mes. Se descuentan desde ahora y se convierten en movimiento al confirmarlos.</CardDescription></CardHeader>
        <CardContent className="flex-1 min-h-0"><GastosFijosCard categorias={categorias} gastos={gastosFijos.map(({ regla, pago }) => { const categoria = regla.categoriaId ? catMap[regla.categoriaId] : undefined; return { id: regla.id, pagoId: pago.id, titulo: regla.titulo, monto: regla.monto, categoriaId: regla.categoriaId, diaCobro: regla.diaCobro, frecuenciaMeses: regla.frecuenciaMeses, fechaInicio: regla.fechaInicio, nota: regla.nota, categoria: categoria?.nombre ?? "Sin categoría", color: categoria?.color ?? "#8b5cf6", estado: pago.estado }; })} /></CardContent>
      </Card>
      </div>
      </GastosPrivacidadProvider>
    </div>
  );
}
