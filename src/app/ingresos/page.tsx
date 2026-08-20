import { getComponentesIngresos, getFuentes, getIngresosPorPeriodo } from "@/server/ingresos";
import { getMovimientos } from "@/server/gastos";
import { getConfigLegal } from "@/server/configuracion";
import { calcularPrestaciones } from "@/lib/engine/prestaciones";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DonutIngresos, type DonutIngresoSlice } from "@/components/charts/donut-ingresos";
import { PeriodoNav } from "@/components/periodo-nav";
import { PageHeader } from "@/components/page-header";
import { FuenteForm } from "./fuente-form";
import { FuenteRow } from "./fuente-row";
import { PagoRecibidoForm } from "./pago-recibido-form";
import { PagoCalendarCard } from "./pago-calendar-card";
import { MovimientoRow } from "../gastos/movimiento-row";
import { CalendarClock, CircleAlert, Gift, Landmark, TrendingUp, Wallet } from "lucide-react";
import type { FuenteIngreso } from "@/db/schema";

const PALETA = ["#10b981", "#3b82f6", "#8b5cf6", "#f59e0b", "#ec4899", "#14b8a6"];

function periodoVecino(periodo: string, delta: number) {
  const [anio, mes] = periodo.split("-").map(Number);
  const d = new Date(anio, mes - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function limitesPeriodo(periodo: string) {
  const [anio, mes] = periodo.split("-").map(Number);
  const ultimoDia = new Date(anio, mes, 0).getDate();
  return { desde: `${periodo}-01`, hasta: `${periodo}-${String(ultimoDia).padStart(2, "0")}`, ultimoDia };
}

function fuenteAplicaEnPeriodo(fuente: FuenteIngreso, periodo: string) {
  const { hasta } = limitesPeriodo(periodo);
  return fuente.activa && fuente.recurrente && fuente.fechaInicio <= hasta && (!fuente.fechaFin || fuente.fechaFin >= `${periodo}-01`);
}

function esperadoFuente(fuente: FuenteIngreso, periodo: string) {
  if (!fuenteAplicaEnPeriodo(fuente, periodo)) return 0;
  const { ultimoDia } = limitesPeriodo(periodo);
  if (fuente.prorratearPrimerMes && fuente.fechaInicio.startsWith(periodo)) {
    const diaInicio = Number(fuente.fechaInicio.slice(-2));
    return Math.round((fuente.montoMensual / ultimoDia) * Math.max(0, ultimoDia - diaInicio + 1));
  }
  return fuente.montoMensual;
}

function ingresosEsperados(fuentes: FuenteIngreso[], periodo: string) {
  return fuentes.filter((fuente) => fuenteAplicaEnPeriodo(fuente, periodo)).map((fuente) => ({ fuente, monto: esperadoFuente(fuente, periodo) }));
}

function periodoDeFecha(fecha: string) {
  return fecha.slice(0, 7);
}

function fechaEsperada(fuente: FuenteIngreso, periodo: string) {
  const { ultimoDia } = limitesPeriodo(periodo);
  return `${periodo}-${String(Math.min(fuente.diaPago, ultimoDia)).padStart(2, "0")}`;
}

function hoyLocal() {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
}

function periodosEntre(inicio: string, fin: string) {
  const periodos: string[] = [];
  let cursor = inicio;
  while (cursor <= fin && periodos.length < 36) {
    periodos.push(cursor);
    cursor = periodoVecino(cursor, 1);
  }
  return periodos;
}

export default async function IngresosPage({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const params = await searchParams;
  const periodoDetalle = params.periodo ?? periodoActual();
  const periodoHoy = periodoActual();
  const periodoPasado = periodoVecino(periodoHoy, -1);
  const [fuentes, movimientosTodos, ingresosDetalle, componentes, config] = await Promise.all([
    getFuentes(),
    getMovimientos(),
    getIngresosPorPeriodo(periodoDetalle),
    getComponentesIngresos(),
    getConfigLegal(),
  ]);

  const ingresosPasado = movimientosTodos
    .filter((movimiento) => movimiento.tipo === "ingreso" && movimiento.fecha.startsWith(periodoPasado))
    .reduce((total, movimiento) => total + movimiento.monto, 0);
  const esperadosHoy = ingresosEsperados(fuentes, periodoHoy);
  const totalEsperadoHoy = esperadosHoy.reduce((total, item) => total + item.monto, 0);
  const recibidosHoy = movimientosTodos
    .filter((movimiento) => movimiento.tipo === "ingreso" && movimiento.fecha.startsWith(periodoHoy))
    .reduce((total, movimiento) => total + movimiento.monto, 0);

  const anioActual = Number(periodoHoy.slice(0, 4));
  const mesesConIngreso = new Map<string, number>();
  for (const movimiento of movimientosTodos) {
    if (movimiento.tipo !== "ingreso" || !movimiento.fecha.startsWith(`${anioActual}-`)) continue;
    const periodo = movimiento.fecha.slice(0, 7);
    mesesConIngreso.set(periodo, (mesesConIngreso.get(periodo) ?? 0) + movimiento.monto);
  }
  const promedioAnual = mesesConIngreso.size > 0
    ? Math.round([...mesesConIngreso.values()].reduce((total, monto) => total + monto, 0) / mesesConIngreso.size)
    : 0;

  const esperadosDetalle = ingresosEsperados(fuentes, periodoDetalle);
  const totalEsperadoDetalle = esperadosDetalle.reduce((total, item) => total + item.monto, 0);
  const donutData: DonutIngresoSlice[] = esperadosDetalle.flatMap(({ fuente, monto }) => {
    if (fuente.tipo !== "salarial" || fuente.montoBonoNeto <= 0 || fuente.montoMensual <= 0) {
      return [{ name: fuente.nombre, value: monto, color: PALETA[0] }];
    }
    const factor = monto / fuente.montoMensual;
    return [
      { name: `${fuente.nombre} · salario`, value: Math.round(fuente.montoSalarialNeto * factor), color: PALETA[0] },
      { name: `${fuente.nombre} · bono`, value: Math.round(fuente.montoBonoNeto * factor), color: PALETA[3] },
    ];
  }).filter((item) => item.value > 0);
  const totalRecibidoDetalle = ingresosDetalle.reduce((total, movimiento) => total + movimiento.monto, 0);
  const tieneIngresosRegistrados = movimientosTodos.some((movimiento) => movimiento.tipo === "ingreso");
  const fuentePorId = new Map(fuentes.map((fuente) => [fuente.id, fuente]));
  const componentesPorMovimiento = new Map<number, typeof componentes>();
  for (const componente of componentes) {
    const actuales = componentesPorMovimiento.get(componente.movimientoId) ?? [];
    actuales.push(componente);
    componentesPorMovimiento.set(componente.movimientoId, actuales);
  }
  const recurrentes = fuentes.filter((fuente) => fuente.activa && fuente.recurrente);
  const laborales = recurrentes.filter((fuente) => fuente.tipo === "salarial" && fuente.contratoTipo !== "prestacion_servicios");
  const fechaHoy = hoyLocal();
  const pendientes = recurrentes.flatMap((fuente) =>
    periodosEntre(periodoDeFecha(fuente.fechaInicio), periodoHoy)
      .filter((periodo) => fuenteAplicaEnPeriodo(fuente, periodo))
      .map((periodo) => ({
        factor: fuente.montoMensual > 0 ? esperadoFuente(fuente, periodo) / fuente.montoMensual : 1,
        fuenteId: fuente.id,
        nombre: fuente.nombre,
        periodo,
        monto: esperadoFuente(fuente, periodo),
        fechaEsperada: fechaEsperada(fuente, periodo),
        montoSalarial: 0,
        montoBono: 0,
        financiaMesSiguiente: fuente.financiaMesSiguiente,
      }))
      .map((ingreso) => ({
        ...ingreso,
        montoSalarial: Math.round((fuente.montoSalarialNeto || fuente.montoMensual) * ingreso.factor),
        montoBono: Math.round(fuente.montoBonoNeto * ingreso.factor),
      }))
      .filter((ingreso) => ingreso.fechaEsperada <= fechaHoy)
      .filter((ingreso) => !movimientosTodos.some((movimiento) =>
        movimiento.tipo === "ingreso" && movimiento.fuenteIngresoId === ingreso.fuenteId &&
        (movimiento.periodoIngreso === ingreso.periodo || (!movimiento.periodoIngreso && movimiento.fecha.startsWith(ingreso.periodo)))
      ))
  ).sort((a, b) => a.fechaEsperada.localeCompare(b.fechaEsperada));
  const proximos = recurrentes
    .filter((fuente) => fuenteAplicaEnPeriodo(fuente, periodoHoy))
    .map((fuente) => {
      const monto = esperadoFuente(fuente, periodoHoy);
      const factor = fuente.montoMensual > 0 ? monto / fuente.montoMensual : 1;
      return { fuenteId: fuente.id, nombre: fuente.nombre, periodo: periodoHoy, monto, fechaEsperada: fechaEsperada(fuente, periodoHoy), montoSalarial: Math.round((fuente.montoSalarialNeto || fuente.montoMensual) * factor), montoBono: Math.round(fuente.montoBonoNeto * factor), financiaMesSiguiente: fuente.financiaMesSiguiente };
    })
    .filter((ingreso) => ingreso.fechaEsperada > fechaHoy)
    .sort((a, b) => a.fechaEsperada.localeCompare(b.fechaEsperada));
  const siguientePago = proximos[0]?.fechaEsperada ?? pendientes[0]?.fechaEsperada;

  return (
    <div className="space-y-6">
      <PageHeader icon={TrendingUp} tint="#22c55e" title="Ingresos" subtitle="Lo que recibiste, lo que esperas y de dónde viene">
        <FuenteForm config={config} />
      </PageHeader>

      {!tieneIngresosRegistrados && (
        <Card className="border-sky-200 dark:border-sky-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><CircleAlert size={17} className="text-sky-500" /> Guía rápida antes de tu primer pago</CardTitle>
            <CardDescription>Primero configura <strong>cómo</strong> te pagan. Así Luka sabe qué proyectar cada mes y qué conceptos generan prestaciones.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-lg border border-[var(--border)] p-4">
                <div className="flex items-center gap-2 text-sm font-medium"><Landmark size={16} className="text-emerald-500" /> Nómina laboral</div>
                <p className="text-xs text-[var(--muted-foreground)] mt-2">Elige término fijo o indefinido. Registra el neto mensual y la base contractual bruta para calcular prima y cesantías.</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] p-4">
                <div className="flex items-center gap-2 text-sm font-medium"><Gift size={16} className="text-amber-500" /> Bono dentro de la nómina</div>
                <p className="text-xs text-[var(--muted-foreground)] mt-2">Añádelo como componente fijo de la misma plantilla. El pago llega junto, pero el bono no genera prima ni cesantías.</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] p-4">
                <div className="flex items-center gap-2 text-sm font-medium"><Wallet size={16} className="text-violet-500" /> Prima y extras</div>
                <p className="text-xs text-[var(--muted-foreground)] mt-2">Cuando confirmes un pago podrás añadir la prima. Regalos o ventas se registran como ingresos extraordinarios.</p>
              </div>
            </div>
            <div className="rounded-lg bg-sky-50 dark:bg-sky-950/30 p-3 text-sm text-sky-950 dark:text-sky-100">
              <strong>En resumen:</strong> crea una sola plantilla de nómina y agrega dentro de ella la parte salarial y el bono fijo. Luka registrará una sola transferencia con el desglose correcto y podrá asignarla al presupuesto del mes siguiente.
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardContent className="pt-5"><div className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><CalendarClock size={14} /> Tus ingresos del mes pasado</div><p className="text-xl font-bold tabular-nums mt-2">{formatCOP(ingresosPasado)}</p><p className="text-xs text-[var(--muted-foreground)] mt-1">Recibidos en {periodoLabel(periodoPasado)}</p></CardContent></Card>
        <Card className="border-emerald-300 dark:border-emerald-800"><CardContent className="pt-5"><div className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><Landmark size={14} /> Tus ingresos esperados este mes</div><p className="text-xl font-bold text-emerald-600 tabular-nums mt-2">{formatCOP(totalEsperadoHoy)}</p><p className="text-xs text-[var(--muted-foreground)] mt-1">{formatCOP(recibidosHoy)} recibido · {formatCOP(Math.max(0, totalEsperadoHoy - recibidosHoy))} pendiente</p></CardContent></Card>
        <Card><CardContent className="pt-5"><div className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><TrendingUp size={14} /> Tu promedio de ingresos en el año</div><p className="text-xl font-bold tabular-nums mt-2">{formatCOP(promedioAnual)}</p><p className="text-xs text-[var(--muted-foreground)] mt-1">Promedio de {mesesConIngreso.size || 0} mes{mesesConIngreso.size === 1 ? "" : "es"} con ingresos registrados</p></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,.85fr)] gap-6">
        <Card className="border-emerald-300 dark:border-emerald-800">
          <CardHeader><CardTitle className="flex items-center gap-2"><Wallet size={17} className="text-emerald-500" /> Confirma lo que te llegó</CardTitle><CardDescription>Luka separa el mes al que corresponde el pago de la fecha en que lo recibiste. Así no tienes que adivinar qué fecha usar.</CardDescription></CardHeader>
          <CardContent><PagoRecibidoForm pendientes={pendientes} proximos={proximos} /></CardContent>
        </Card>
        <PagoCalendarCard hoy={fechaHoy} fechaPago={siguientePago} />
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap"><div><CardTitle>Composición y registros</CardTitle><CardDescription>La torta muestra los ingresos esperados; la lista conserva los ingresos realmente recibidos.</CardDescription></div><PeriodoNav periodo={periodoDetalle} basePath="/ingresos" /></div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)] gap-7">
          <div className="lg:pr-7 lg:border-r border-[var(--border)]"><h3 className="text-sm font-medium mb-1">Composición esperada · {periodoLabel(periodoDetalle)}</h3><p className="text-xs text-[var(--muted-foreground)] mb-4">Incluye reglas recurrentes activas; el primer mes puede estar prorrateado.</p><DonutIngresos data={donutData} total={totalEsperadoDetalle} /></div>
          <div className="min-w-0"><div className="flex items-center justify-between gap-3 mb-3"><div><h3 className="text-sm font-medium">Tus registros de ingresos</h3><p className="text-xs text-[var(--muted-foreground)]">Corresponden a {periodoLabel(periodoDetalle)}, aunque hayan llegado otro día</p></div><span className="font-semibold text-green-600 tabular-nums">+{formatCOP(totalRecibidoDetalle)}</span></div>{ingresosDetalle.length === 0 ? <p className="text-sm text-[var(--muted-foreground)] text-center py-10">Aún no registras ingresos correspondientes a este periodo.</p> : <div className="divide-y divide-[var(--border)] max-h-[330px] overflow-y-auto pr-1">{ingresosDetalle.map((movimiento) => <MovimientoRow key={movimiento.id} movimiento={movimiento} fuenteIngreso={movimiento.fuenteIngresoId ? fuentePorId.get(movimiento.fuenteIngresoId) : undefined} componentesIngreso={componentesPorMovimiento.get(movimiento.id)} />)}</div>}</div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Ingresos recurrentes</CardTitle><CardDescription>Estas reglas generan tus expectativas mensuales. Editarlas no cambia los pagos históricos ya registrados.</CardDescription></CardHeader>
          <CardContent>{recurrentes.length === 0 ? <p className="text-sm text-[var(--muted-foreground)] text-center py-5">Aún no tienes ingresos recurrentes. Agrega tu plantilla de nómina para ver proyecciones.</p> : <div className="divide-y divide-[var(--border)]">{recurrentes.map((fuente) => <FuenteRow key={fuente.id} fuente={fuente} />)}</div>}</CardContent>
        </Card>

        {laborales.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Gift size={16} className="text-blue-500" /> Prestaciones causadas</CardTitle><CardDescription>Se estiman con la base contractual bruta y la fecha de inicio de cada contrato laboral.</CardDescription></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">{laborales.map((fuente) => { const basePrestacional = Math.round((fuente.montoBrutoMensual || fuente.montoMensual) * (fuente.pctPrestacional || 1)); const prestaciones = calcularPrestaciones(basePrestacional, fuente.fechaInicio); return <div key={fuente.id} className="rounded-lg border border-[var(--border)] p-4"><p className="font-medium text-sm">{fuente.nombre}</p><p className="text-xs text-[var(--muted-foreground)] mt-1">Base prestacional: {formatCOP(basePrestacional)}</p><div className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><p className="text-xs text-[var(--muted-foreground)]">Prima causada</p><p className="font-semibold text-blue-500">{formatCOP(prestaciones.primaCausada)}</p></div><div><p className="text-xs text-[var(--muted-foreground)]">Cesantías</p><p className="font-semibold text-emerald-600">{formatCOP(prestaciones.cesantiasCausadas)}</p></div></div></div>; })}</CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
