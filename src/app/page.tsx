import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Landmark,
  LayoutDashboard,
  PiggyBank,
  ShoppingCart,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { PeriodoNav } from "@/components/periodo-nav";
import { SaldoDisponibleChart, type PuntoDisponible } from "@/components/charts/saldo-disponible-chart";
import { getMovimientosDashboard, getPagosDeudaDashboard } from "@/server/dashboard";
import { getCategorias, getGastosFijosPeriodo } from "@/server/gastos";
import { getFuentes } from "@/server/ingresos";
import { getDeudas } from "@/server/deudas";
import { getCuentas } from "@/server/ahorros";
import { getComprasUsd } from "@/server/inversiones";
import { getResumenPlan } from "@/server/presupuesto";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import {
  DashboardDonutPresupuesto,
  DashboardPrivacidadButton,
  DashboardPrivacidadProvider,
  DashboardValor,
} from "./dashboard-privacidad";

function periodoVecino(periodo: string, delta: number) {
  const [anio, mes] = periodo.split("-").map(Number);
  const fecha = new Date(anio, mes - 1 + delta, 1);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}`;
}

function fechaDelPeriodo(periodo: string, dia: number) {
  const [anio, mes] = periodo.split("-").map(Number);
  const ultimoDia = new Date(anio, mes, 0).getDate();
  return `${periodo}-${String(Math.min(Math.max(dia, 1), ultimoDia)).padStart(2, "0")}`;
}

function fechaCorta(fecha: string) {
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short" })
    .format(new Date(`${fecha}T12:00:00`))
    .replace(".", "");
}

function diasEntre(desde: Date, hasta: Date) {
  const inicio = Date.UTC(desde.getFullYear(), desde.getMonth(), desde.getDate());
  const fin = Date.UTC(hasta.getFullYear(), hasta.getMonth(), hasta.getDate());
  return Math.round((fin - inicio) / 86_400_000);
}

function etiquetaVencimiento(fecha: string, esMesActual: boolean) {
  if (!esMesActual) return fechaCorta(fecha);
  const diferencia = diasEntre(new Date(), new Date(`${fecha}T12:00:00`));
  if (diferencia < 0) return `Venció ${fechaCorta(fecha)}`;
  if (diferencia === 0) return "Hoy";
  if (diferencia === 1) return "Mañana";
  return `En ${diferencia} días`;
}

function porcentaje(parte: number, total: number) {
  return total > 0 ? Math.round((parte / total) * 100) : 0;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const params = await searchParams;
  const periodo = params.periodo ?? periodoActual();
  const esMesActual = periodo === periodoActual();

  const [movimientos, categorias, fuentes, deudas, cuentas, comprasUsd, plan, gastosFijos, pagosDeuda] =
    await Promise.all([
      getMovimientosDashboard(periodo),
      getCategorias(),
      getFuentes(),
      getDeudas(),
      getCuentas(),
      getComprasUsd(),
      getResumenPlan(periodo),
      getGastosFijosPeriodo(periodo),
      getPagosDeudaDashboard(periodo),
    ]);

  const catMap = new Map(categorias.map((categoria) => [categoria.id, categoria]));
  const salidas = movimientos.filter((movimiento) => movimiento.tipo === "gasto");
  const totalSalidas = salidas.reduce((total, movimiento) => total + movimiento.monto, 0);
  const ahorroInversion = salidas.reduce((total, movimiento) => {
    const categoria = movimiento.categoriaId ? catMap.get(movimiento.categoriaId) : undefined;
    const raiz = categoria?.padreId ? catMap.get(categoria.padreId) : categoria;
    return total + (movimiento.esAhorro || raiz?.grupoMacro === "ahorro" ? movimiento.monto : 0);
  }, 0);
  const consumoReal = Math.max(0, totalSalidas - ahorroInversion);
  const disponibleAhora = plan.disponible - totalSalidas;

  const fijosPendientes = gastosFijos.filter(({ pago }) => pago.estado === "pendiente");
  const totalFijosPendientes = fijosPendientes.reduce((total, { regla }) => total + regla.monto, 0);
  const pagoPorDeuda = new Map<number, number>();
  for (const pago of pagosDeuda) pagoPorDeuda.set(pago.deudaId, (pagoPorDeuda.get(pago.deudaId) ?? 0) + pago.monto);
  const deudasConCuotaPendiente = deudas
    .map((deuda) => ({
      ...deuda,
      cuotaPendiente: Math.max(0, deuda.cuotaMinima - (pagoPorDeuda.get(deuda.id) ?? 0)),
    }))
    .filter((deuda) => deuda.cuotaPendiente > 0);
  const cuotasPendientes = deudasConCuotaPendiente.reduce((total, deuda) => total + deuda.cuotaPendiente, 0);
  const disponibleTrasFijos = disponibleAhora - totalFijosPendientes;
  const disponibleTrasCuotas = disponibleTrasFijos - cuotasPendientes;

  const presupuestado = plan.categoriasRaiz.reduce((total, categoria) => total + categoria.presupuesto, 0);
  const desfaseAsignacion = presupuestado - plan.disponible;
  const distribucionMacro = plan.gruposMacro
    .map((grupo) => ({
      clave: grupo.clave,
      nombre: grupo.nombre,
      color: grupo.color,
      presupuestado: plan.categoriasRaiz
        .filter((categoria) => categoria.grupoMacro === grupo.clave)
        .reduce((total, categoria) => total + categoria.presupuesto, 0),
      gastado: plan.categoriasRaiz
        .filter((categoria) => categoria.grupoMacro === grupo.clave)
        .reduce((total, categoria) => total + categoria.gastado, 0),
    }))
    .filter((grupo) => grupo.presupuestado > 0 || grupo.gastado > 0);
  const categoriasSobrepasadas = plan.categoriasRaiz
    .filter((categoria) => categoria.grupoMacro !== "ahorro" && categoria.presupuesto > 0 && categoria.gastado > categoria.presupuesto)
    .sort((a, b) => (b.gastado - b.presupuesto) - (a.gastado - a.presupuesto));
  const categoriasCerca = plan.categoriasRaiz
    .filter((categoria) => categoria.grupoMacro !== "ahorro" && categoria.presupuesto > 0 && categoria.gastado <= categoria.presupuesto && categoria.gastado / categoria.presupuesto >= 0.85)
    .sort((a, b) => (b.gastado / b.presupuesto) - (a.gastado / a.presupuesto));

  const fuentesActivas = fuentes.filter((fuente) => fuente.activa);
  const ingresoEsperado = fuentesActivas.reduce((total, fuente) => total + fuente.montoMensual, 0);
  const fuentePrincipal = [...fuentesActivas].sort((a, b) => b.montoMensual - a.montoMensual)[0];
  let periodoPago = periodo;
  let fechaPago = fuentePrincipal ? fechaDelPeriodo(periodoPago, fuentePrincipal.diaPago) : null;
  if (fechaPago && esMesActual && diasEntre(new Date(), new Date(`${fechaPago}T12:00:00`)) < 0) {
    periodoPago = periodoVecino(periodo, 1);
    fechaPago = fechaDelPeriodo(periodoPago, fuentePrincipal.diaPago);
  }
  const diasParaPago = fechaPago && esMesActual ? Math.max(0, diasEntre(new Date(), new Date(`${fechaPago}T12:00:00`))) : null;
  const periodoFinanciado = fuentePrincipal?.financiaMesSiguiente ? periodoVecino(periodoPago, 1) : periodoPago;
  const ingresoRegistrado = movimientos.find((movimiento) => movimiento.tipo === "ingreso");

  const [anio, mes] = periodo.split("-").map(Number);
  const diasDelMes = new Date(anio, mes, 0).getDate();
  const hoy = new Date();
  const mayorDiaConSalida = salidas.reduce((mayor, movimiento) => {
    return movimiento.fecha.slice(0, 7) === periodo ? Math.max(mayor, Number(movimiento.fecha.slice(8, 10))) : mayor;
  }, 1);
  const ultimoDiaGrafica = esMesActual ? Math.max(hoy.getDate(), mayorDiaConSalida) : diasDelMes;
  const salidasPorDia = new Map<number, number>();
  for (const salida of salidas) {
    const dia = salida.fecha.slice(0, 7) === periodo ? Number(salida.fecha.slice(8, 10)) : 1;
    salidasPorDia.set(dia, (salidasPorDia.get(dia) ?? 0) + salida.monto);
  }
  const evolucionDisponible: PuntoDisponible[] = [{ dia: 0, disponible: plan.disponible }];
  let saldoDia = plan.disponible;
  for (let dia = 1; dia <= ultimoDiaGrafica; dia++) {
    saldoDia -= salidasPorDia.get(dia) ?? 0;
    evolucionDisponible.push({ dia, disponible: saldoDia });
  }

  const proximos = [
    ...fijosPendientes.map(({ regla }) => ({
      id: `fijo-${regla.id}`,
      dia: regla.diaCobro,
      fecha: fechaDelPeriodo(periodo, regla.diaCobro),
      titulo: regla.titulo,
      detalle: "Gasto fijo pendiente",
      monto: regla.monto,
      href: `/gastos?periodo=${periodo}`,
      accion: "Confirmar",
      tipo: "gasto" as const,
    })),
    ...(cuotasPendientes > 0 ? [{
      id: "cuotas-deuda",
      dia: Math.min(...deudasConCuotaPendiente.map((deuda) => deuda.diaPago)),
      fecha: fechaDelPeriodo(periodo, Math.min(...deudasConCuotaPendiente.map((deuda) => deuda.diaPago))),
      titulo: "Cuotas mínimas de deuda",
      detalle: `${deudasConCuotaPendiente.length} deuda${deudasConCuotaPendiente.length === 1 ? "" : "s"} por decidir`,
      monto: cuotasPendientes,
      href: `/gastos?periodo=${periodo}`,
      accion: "Hacer aporte",
      tipo: "deuda" as const,
    }] : []),
    ...(fechaPago && ingresoEsperado > 0 ? [{
      id: "proximo-ingreso",
      dia: Number(fechaPago.slice(8, 10)),
      fecha: fechaPago,
      titulo: fuentePrincipal?.nombre ?? "Próximo ingreso",
      detalle: `Financiará ${periodoLabel(periodoFinanciado)}`,
      monto: ingresoEsperado,
      href: "/ingresos",
      accion: "Ver ingreso",
      tipo: "ingreso" as const,
    }] : []),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));

  const totalLiquidez = cuentas.reduce((total, cuenta) => total + cuenta.saldo, 0);
  const dolaresACosto = comprasUsd.reduce((total, compra) => total + Math.round(compra.cantidadUsd * compra.trmCompra), 0);
  const totalActivosRegistrados = totalLiquidez + dolaresACosto;
  const totalDeudas = deudas.reduce((total, deuda) => total + deuda.saldoActual, 0);
  const patrimonioParcial = totalActivosRegistrados - totalDeudas;

  return (
    <DashboardPrivacidadProvider>
      <div className="space-y-6">
        <PageHeader
          icon={LayoutDashboard}
          tint="#8b5cf6"
          title="Dashboard"
          subtitle={`Tu dinero de ${periodoLabel(periodo)}: qué queda, qué viene y qué ya pusiste a trabajar`}
        >
          <DashboardPrivacidadButton />
          <PeriodoNav periodo={periodo} basePath="/" />
        </PageHeader>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 items-stretch">
          <Card className="border-violet-200 dark:border-violet-900">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
                <Wallet size={15} className="text-violet-500" /> Disponible ahora
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(disponibleAhora)}</DashboardValor></p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                de <DashboardValor>{formatCOP(plan.disponible)}</DashboardValor> para {periodoLabel(periodo)}
              </p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-violet-500/15">
                <div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.min(100, Math.max(0, porcentaje(disponibleAhora, plan.disponible)))}%` }} />
              </div>
              <div className="mt-3 space-y-1 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted-foreground)]">
                <p className="flex justify-between gap-2"><span>Después de gastos fijos</span><DashboardValor className="font-medium text-[var(--foreground)]">{formatCOP(disponibleTrasFijos)}</DashboardValor></p>
                {cuotasPendientes > 0 && <p className="flex justify-between gap-2"><span>Si cubres cuotas mínimas</span><DashboardValor className="font-medium text-[var(--foreground)]">{formatCOP(disponibleTrasCuotas)}</DashboardValor></p>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
                <ShoppingCart size={15} /> Consumo real del mes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(consumoReal)}</DashboardValor></p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]"><DashboardValor oculto="••%">{porcentaje(consumoReal, plan.disponible)}%</DashboardValor> del dinero de {periodoLabel(periodo)}</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--muted)]">
                <div className="h-full rounded-full bg-slate-400 dark:bg-slate-300" style={{ width: `${Math.min(100, porcentaje(consumoReal, plan.disponible))}%` }} />
              </div>
              <p className="mt-3 text-[11px] text-[var(--muted-foreground)]">No cuenta ahorro ni inversión como consumo.</p>
            </CardContent>
          </Card>

          <Card className="border-emerald-200 dark:border-emerald-900">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
                <PiggyBank size={15} className="text-emerald-500" /> Separado para tu futuro
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(ahorroInversion)}</DashboardValor></p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]"><DashboardValor oculto="••%">{porcentaje(ahorroInversion, plan.disponible)}%</DashboardValor> entre ahorro e inversión</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-emerald-500/15">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, porcentaje(ahorroInversion, distribucionMacro.find((grupo) => grupo.clave === "ahorro")?.presupuestado ?? ahorroInversion))}%` }} />
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"><CheckCircle2 size={13} /> El dinero sigue siendo parte de tu patrimonio.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]">
                <CalendarDays size={15} className="text-green-500" /> Próximo ingreso
              </CardTitle>
            </CardHeader>
            <CardContent>
              {fechaPago && ingresoEsperado > 0 ? <>
                <p className="text-2xl font-bold">{diasParaPago !== null ? (diasParaPago === 0 ? "Hoy" : `${diasParaPago} días`) : fechaCorta(fechaPago)}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-green-600"><DashboardValor>{formatCOP(ingresoEsperado)}</DashboardValor></p>
                <div className="mt-3 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted-foreground)]">
                  <p>{fuentePrincipal?.nombre}</p>
                  <p className="mt-1">Llegaría el {fechaCorta(fechaPago)} y financiaría {periodoLabel(periodoFinanciado)}.</p>
                </div>
              </> : <p className="text-sm text-[var(--muted-foreground)]">No tienes un ingreso recurrente activo.</p>}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.75fr)] items-stretch">
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-4">
              <div>
                <CardTitle>Plan de {periodoLabel(periodo)}</CardTitle>
                <CardDescription className="mt-1">Lo presupuestado en tenue; lo usado en color sólido.</CardDescription>
              </div>
              <Link href={`/presupuesto?periodo=${periodo}`} className="flex shrink-0 items-center gap-1 text-xs font-medium text-violet-600 hover:underline">Editar presupuesto <ArrowRight size={13} /></Link>
            </CardHeader>
            <CardContent>
              <div className="grid items-center gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
                <div className="flex justify-center">
                  <DashboardDonutPresupuesto data={distribucionMacro} total={presupuestado} posible={plan.disponible} size={280} />
                </div>
                <div className="space-y-3">
                  {distribucionMacro.map((grupo) => {
                    const restante = grupo.presupuestado - grupo.gastado;
                    const escala = Math.max(grupo.presupuestado, grupo.gastado, 1);
                    return (
                      <div key={grupo.nombre} className="rounded-lg border border-[var(--border)] p-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="flex items-center gap-2 text-sm font-medium"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: grupo.color }} />{grupo.nombre}</p>
                          <span className={`text-xs font-medium ${restante < 0 ? "text-red-500" : "text-[var(--muted-foreground)]"}`}><DashboardValor>{restante < 0 ? `Desfase ${formatCOP(Math.abs(restante))}` : `${formatCOP(restante)} libre`}</DashboardValor></span>
                        </div>
                        <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-[var(--muted)]">
                          <div className="absolute inset-y-0 left-0 rounded-full opacity-25" style={{ width: `${Math.min(100, (grupo.presupuestado / escala) * 100)}%`, backgroundColor: grupo.color }} />
                          <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (grupo.gastado / escala) * 100)}%`, backgroundColor: grupo.color }} />
                        </div>
                        <p className="mt-1.5 text-[11px] text-[var(--muted-foreground)]"><DashboardValor>{formatCOP(grupo.gastado)}</DashboardValor> usado de <DashboardValor>{formatCOP(grupo.presupuestado)}</DashboardValor></p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 grid gap-2 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
                {desfaseAsignacion > 0 && <Link href={`/presupuesto?periodo=${periodo}`} className="flex items-start gap-2 rounded-lg bg-red-500/8 p-3 text-sm hover:bg-red-500/12"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-500" /><span>Asignaste <DashboardValor className="font-semibold">{formatCOP(desfaseAsignacion)}</DashboardValor> más de lo disponible. <span className="font-medium underline">Ajustar</span></span></Link>}
                {categoriasSobrepasadas.slice(0, 2).map((categoria) => <div key={categoria.id} className="flex items-start gap-2 rounded-lg bg-red-500/8 p-3 text-sm"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-500" /><span>{categoria.nombre} se pasó por <DashboardValor className="font-semibold">{formatCOP(categoria.gastado - categoria.presupuesto)}</DashboardValor>.</span></div>)}
                {categoriasCerca.slice(0, Math.max(0, 2 - categoriasSobrepasadas.length)).map((categoria) => <div key={categoria.id} className="flex items-start gap-2 rounded-lg bg-amber-500/8 p-3 text-sm"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-500" /><span>A {categoria.nombre} le quedan <DashboardValor className="font-semibold">{formatCOP(categoria.presupuesto - categoria.gastado)}</DashboardValor>.</span></div>)}
                {desfaseAsignacion <= 0 && categoriasSobrepasadas.length === 0 && categoriasCerca.length === 0 && <div className="flex items-center gap-2 rounded-lg bg-emerald-500/8 p-3 text-sm text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={16} /> Tu plan está bajo control.</div>}
              </div>
            </CardContent>
          </Card>

          <Card className="flex h-full flex-col">
            <CardHeader>
              <CardTitle>Lo próximo</CardTitle>
              <CardDescription>Pagos y entradas que merecen tu atención.</CardDescription>
            </CardHeader>
            <CardContent className="flex-1">
              {proximos.length === 0 ? <div className="flex h-full min-h-52 items-center justify-center text-center text-sm text-[var(--muted-foreground)]">No tienes compromisos pendientes en este periodo.</div> : <div className="divide-y divide-[var(--border)]">
                {proximos.map((item) => (
                  <div key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.tipo === "ingreso" ? "bg-green-500/10 text-green-600" : item.tipo === "deuda" ? "bg-orange-500/10 text-orange-500" : "bg-slate-500/10 text-slate-500"}`}>
                      {item.tipo === "ingreso" ? <Banknote size={17} /> : item.tipo === "deuda" ? <CreditCard size={17} /> : <CalendarDays size={17} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0"><p className="truncate text-sm font-medium">{item.titulo}</p><p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">{etiquetaVencimiento(item.fecha, esMesActual)} · {item.detalle}</p></div>
                        <DashboardValor className={`shrink-0 text-sm font-semibold tabular-nums ${item.tipo === "ingreso" ? "text-green-600" : ""}`}>{formatCOP(item.monto)}</DashboardValor>
                      </div>
                      <Link href={item.href} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-violet-600 hover:underline">{item.accion} <ArrowRight size={12} /></Link>
                    </div>
                  </div>
                ))}
              </div>}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.75fr)] items-stretch">
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-4">
              <div>
                <CardTitle>Tu disponible durante el mes</CardTitle>
                <CardDescription className="mt-1">Comienza con el dinero que financia {periodoLabel(periodo)} y baja con cada salida registrada.</CardDescription>
              </div>
              <div className="shrink-0 text-right"><p className="text-[11px] text-[var(--muted-foreground)]">Ahora</p><p className="text-sm font-semibold tabular-nums"><DashboardValor>{formatCOP(disponibleAhora)}</DashboardValor></p></div>
            </CardHeader>
            <CardContent>
              <SaldoDisponibleChart data={evolucionDisponible} />
              {ingresoRegistrado && <p className="mt-2 text-xs text-[var(--muted-foreground)]">{periodoLabel(periodo)} está financiado con el ingreso recibido el {fechaCorta(ingresoRegistrado.fecha)}.</p>}
            </CardContent>
          </Card>

          <Card className="flex h-full flex-col">
            <CardHeader>
              <CardTitle>Patrimonio registrado</CardTitle>
              <CardDescription>Una vista parcial mientras consolidamos todos tus activos en COP.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              <div className="rounded-xl bg-violet-500/8 p-4">
                <p className="text-xs text-[var(--muted-foreground)]">Activos registrados</p>
                <p className="mt-1 text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(totalActivosRegistrados)}</DashboardValor></p>
              </div>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-[var(--muted-foreground)]"><Landmark size={15} /> Liquidez</span><DashboardValor className="font-semibold tabular-nums">{formatCOP(totalLiquidez)}</DashboardValor></div>
                <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-[var(--muted-foreground)]"><Banknote size={15} /> Dólares a costo</span><DashboardValor className="font-semibold tabular-nums">{formatCOP(dolaresACosto)}</DashboardValor></div>
                <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3"><span className="flex items-center gap-2 text-[var(--muted-foreground)]"><CreditCard size={15} /> Deudas</span><DashboardValor className="font-semibold tabular-nums">{formatCOP(totalDeudas)}</DashboardValor></div>
              </div>
              <div className="mt-4 border-t border-[var(--border)] pt-4">
                <p className="text-xs text-[var(--muted-foreground)]">Patrimonio neto parcial</p>
                <p className="mt-1 text-lg font-bold tabular-nums"><DashboardValor>{formatCOP(patrimonioParcial)}</DashboardValor></p>
              </div>
              <Link href="/ahorros" className="mt-auto inline-flex items-center gap-1 pt-5 text-xs font-medium text-violet-600 hover:underline">Ver activos registrados <ArrowRight size={12} /></Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardPrivacidadProvider>
  );
}
