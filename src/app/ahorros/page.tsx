import Link from "next/link";
import { ArrowRight, Banknote, CheckCircle2, Landmark, PiggyBank, ShieldCheck, Sparkles, Target, Wallet } from "lucide-react";
import { getAhorrosPendientes, getCuentas, getMovimientosAhorro } from "@/server/ahorros";
import { getComprasUsd, getTodasComprasAccion } from "@/server/inversiones";
import { getTRMActual } from "@/server/cotizaciones";
import { getResumenPlan } from "@/server/presupuesto";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { ProyeccionAhorros } from "@/components/charts/proyeccion-ahorros";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { DashboardPrivacidadButton, DashboardPrivacidadProvider, DashboardValor } from "@/app/dashboard-privacidad";
import { AhorrosTabs } from "./ahorros-tabs";
import { AhorrosPendientes } from "./ahorros-pendientes";
import { MetaFondoEmergencia } from "./meta-fondo-emergencia";

function porcentaje(parte: number, total: number) {
  return total > 0 ? Math.round((parte / total) * 100) : 0;
}

const MOVIMIENTO_LABEL: Record<string, string> = {
  deposito: "Aporte",
  retiro: "Retiro",
  rendimiento: "Rendimiento",
  transferencia_entrada: "Transferencia recibida",
  transferencia_salida: "Transferencia enviada",
  ajuste_entrada: "Ajuste de entrada",
  ajuste_salida: "Ajuste de salida",
};

function esEntrada(tipo: string) {
  return ["deposito", "rendimiento", "transferencia_entrada", "ajuste_entrada"].includes(tipo);
}

export default async function AhorrosPage() {
  const periodo = periodoActual();
  const [cuentas, pendientes, movimientosAhorro, plan, comprasUsd, comprasAccion] = await Promise.all([
    getCuentas(),
    getAhorrosPendientes(),
    getMovimientosAhorro(),
    getResumenPlan(periodo),
    getComprasUsd(),
    getTodasComprasAccion(),
  ]);
  const trmActual = comprasAccion.length > 0 ? await getTRMActual() : null;
  const totalCuentas = cuentas.reduce((total, cuenta) => total + cuenta.saldo, 0);
  const dolaresCosto = comprasUsd.reduce((total, compra) => total + Math.round(compra.cantidadUsd * compra.trmCompra), 0);
  const accionesCostoUsd = comprasAccion.reduce((total, compra) => total + compra.cantidad * compra.precioCompra, 0);
  const trmReferencia = trmActual ?? (comprasUsd.length > 0 ? dolaresCosto / comprasUsd.reduce((total, compra) => total + compra.cantidadUsd, 0) : 0);
  const accionesCostoCop = Math.round(accionesCostoUsd * trmReferencia);
  const patrimonioProtegido = totalCuentas + dolaresCosto + accionesCostoCop;
  const liquidezInmediata = cuentas.filter((cuenta) => cuenta.disponibilidadDias === 0).reduce((total, cuenta) => total + cuenta.saldo, 0);

  const categoriasAhorro = plan.categoriasRaiz.filter((categoria) => categoria.grupoMacro === "ahorro" && (categoria.presupuesto > 0 || categoria.gastado > 0));
  const planAhorro = categoriasAhorro.reduce((total, categoria) => total + categoria.presupuesto, 0);
  const ahorroEjecutado = categoriasAhorro.reduce((total, categoria) => total + categoria.gastado, 0);
  const fondoEmergencia = cuentas.filter((cuenta) => cuenta.tipo === "emergencia");
  const cuentaEmergenciaPrincipal = fondoEmergencia[0] ?? null;
  const saldoEmergencia = fondoEmergencia.reduce((total, cuenta) => total + cuenta.saldo, 0);
  const necesidadesMes = plan.categoriasRaiz.filter((categoria) => categoria.grupoMacro === "necesidad").reduce((total, categoria) => total + categoria.presupuesto, 0);
  const metaEmergenciaConfigurada = cuentaEmergenciaPrincipal?.metaMonto ?? 0;
  const metaEmergencia = metaEmergenciaConfigurada || necesidadesMes * 3;
  const mesesCubiertos = necesidadesMes > 0 ? saldoEmergencia / necesidadesMes : 0;
  const mesesObjetivo = necesidadesMes > 0 ? metaEmergencia / necesidadesMes : 0;
  const totalPendiente = pendientes.reduce((total, movimiento) => total + movimiento.monto, 0);

  return (
    <DashboardPrivacidadProvider>
      <div className="space-y-6">
        <PageHeader icon={PiggyBank} tint="#10b981" title="Ahorros" subtitle="La plata que ya protegiste, tu plan del mes y el siguiente paso más útil">
          <DashboardPrivacidadButton />
          <AhorrosTabs activo="resumen" />
        </PageHeader>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="border-emerald-200 dark:border-emerald-900">
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><ShieldCheck size={15} className="text-emerald-500" />Patrimonio protegido</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(patrimonioProtegido)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]">Cuentas e inversiones registradas a costo</p><div className="mt-3 space-y-1 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted-foreground)]"><p className="flex justify-between"><span>Cuentas</span><DashboardValor>{formatCOP(totalCuentas)}</DashboardValor></p><p className="flex justify-between"><span>Inversiones</span><DashboardValor>{formatCOP(dolaresCosto + accionesCostoCop)}</DashboardValor></p></div></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><Target size={15} className="text-violet-500" />Plan de {periodoLabel(periodo)}</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(ahorroEjecutado)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]">de <DashboardValor>{formatCOP(planAhorro)}</DashboardValor> destinado a tu futuro</p><div className="mt-4 h-2 overflow-hidden rounded-full bg-violet-500/15"><div className={`h-full rounded-full ${ahorroEjecutado > planAhorro ? "bg-red-500" : "bg-violet-500"}`} style={{ width: `${Math.min(100, porcentaje(ahorroEjecutado, planAhorro))}%` }} /></div><p className="mt-2 text-[11px] text-[var(--muted-foreground)]">{planAhorro > 0 ? `${porcentaje(ahorroEjecutado, planAhorro)}% ejecutado` : "Aún no has definido un plan de ahorro"}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><Wallet size={15} className="text-sky-500" />Liquidez inmediata</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(liquidezInmediata)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]">Puedes disponer de ella hoy</p><p className="mt-3 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted-foreground)]">{cuentas.filter((cuenta) => cuenta.disponibilidadDias === 0).length} cuenta{cuentas.filter((cuenta) => cuenta.disponibilidadDias === 0).length === 1 ? "" : "s"} con acceso inmediato</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><Landmark size={15} className="text-amber-500" />Fondo de emergencia</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(saldoEmergencia)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]"><DashboardValor oculto="•• meses">{mesesCubiertos.toLocaleString("es-CO", { maximumFractionDigits: 1 })} meses</DashboardValor> de necesidades cubiertas</p><div className="mt-4 h-2 overflow-hidden rounded-full bg-amber-500/15"><div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(100, porcentaje(saldoEmergencia, metaEmergencia))}%` }} /></div><MetaFondoEmergencia cuentaId={cuentaEmergenciaPrincipal?.id ?? null} metaMonto={metaEmergencia} mesesObjetivo={mesesObjetivo} /></CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(330px,0.75fr)]">
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-4"><div><CardTitle>Tu plan de ahorro del mes</CardTitle><CardDescription className="mt-1">Qué decidiste separar y dónde terminó realmente.</CardDescription></div><Link href={`/presupuesto?periodo=${periodo}`} className="flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-600 hover:underline">Editar plan <ArrowRight size={13} /></Link></CardHeader>
            <CardContent className="space-y-4">
              {categoriasAhorro.length === 0 ? <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">Aún no asignas presupuesto a ahorro o inversión.</p> : categoriasAhorro.map((categoria) => {
                const restante = categoria.presupuesto - categoria.gastado;
                return <div key={categoria.id} className="rounded-xl border border-[var(--border)] p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{categoria.nombre}</p><p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{categoria.nombre.toLowerCase().includes("invers") ? "Dinero convertido en un activo" : "Dinero disponible pero separado del gasto"}</p></div><div className="text-right"><p className="font-semibold tabular-nums"><DashboardValor>{formatCOP(categoria.gastado)}</DashboardValor></p><p className="text-xs text-[var(--muted-foreground)]">de <DashboardValor>{formatCOP(categoria.presupuesto)}</DashboardValor></p></div></div><div className="relative mt-3 h-2 overflow-hidden rounded-full bg-[var(--muted)]"><div className="absolute inset-y-0 left-0 rounded-full opacity-20" style={{ width: "100%", backgroundColor: categoria.color }} /><div className={`absolute inset-y-0 left-0 rounded-full ${categoria.gastado > categoria.presupuesto ? "bg-red-500" : ""}`} style={{ width: `${Math.min(100, porcentaje(categoria.gastado, categoria.presupuesto))}%`, backgroundColor: categoria.gastado > categoria.presupuesto ? undefined : categoria.color }} /></div><p className={`mt-2 text-xs ${restante < 0 ? "text-red-500" : "text-[var(--muted-foreground)]"}`}><DashboardValor>{restante < 0 ? `Te pasaste ${formatCOP(Math.abs(restante))}` : `${formatCOP(restante)} por ejecutar`}</DashboardValor></p></div>;
              })}
            </CardContent>
          </Card>

          <Card className={pendientes.length > 0 ? "border-sky-200 dark:border-sky-900" : ""}>
            <CardHeader><CardTitle>{pendientes.length > 0 ? "Dinero por ubicar" : "Todo está clasificado"}</CardTitle><CardDescription>{pendientes.length > 0 ? "Ya salió del presupuesto. Solo falta confirmar dónde quedó." : "Cada peso separado ya tiene un destino visible."}</CardDescription></CardHeader>
            <CardContent>
              {pendientes.length > 0 ? <><p className="mb-4 text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(totalPendiente)}</DashboardValor></p><AhorrosPendientes pendientes={pendientes} cuentas={cuentas} /></> : <div className="flex min-h-52 flex-col items-center justify-center text-center"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500"><CheckCircle2 size={24} /></div><p className="mt-3 text-sm font-medium">No tienes decisiones pendientes</p><p className="mt-1 max-w-xs text-xs text-[var(--muted-foreground)]">Cuando registres un ahorro desde Gastos, aparecerá aquí para que elijas la cuenta o inversión destino.</p></div>}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)]">
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-4"><div><CardTitle>Dónde está tu ahorro</CardTitle><CardDescription className="mt-1">Propósito, acceso y avance de cada bolsillo.</CardDescription></div><Link href="/ahorros/cuentas" className="flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-600 hover:underline">Administrar cuentas <ArrowRight size={13} /></Link></CardHeader>
            <CardContent>
              {cuentas.length === 0 ? <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">Crea tu primera cuenta para ubicar el dinero que ya separaste.</p> : <div className="grid gap-3 sm:grid-cols-2">{cuentas.map((cuenta) => { const avance = cuenta.metaMonto > 0 ? porcentaje(cuenta.saldo, cuenta.metaMonto) : null; return <Link key={cuenta.id} href="/ahorros/cuentas" className="rounded-xl border border-[var(--border)] p-4 transition-colors hover:bg-[var(--muted)]/50"><div className="flex items-center justify-between gap-2"><p className="flex min-w-0 items-center gap-2 truncate font-medium"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: cuenta.color }} />{cuenta.nombre}</p><span className="text-xs text-[var(--muted-foreground)]">{cuenta.disponibilidadDias === 0 ? "Hoy" : `${cuenta.disponibilidadDias}d`}</span></div><p className="mt-3 text-lg font-bold tabular-nums"><DashboardValor>{formatCOP(cuenta.saldo)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]">{cuenta.tipo === "emergencia" ? "Fondo de emergencia" : cuenta.tipo === "meta" ? "Meta específica" : "Liquidez"}{avance !== null ? ` · ${Math.min(100, avance)}% de la meta` : ""}</p></Link>; })}</div>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Actividad reciente</CardTitle><CardDescription>El historial que explica tus saldos.</CardDescription></CardHeader>
            <CardContent>{movimientosAhorro.length === 0 ? <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">Todavía no hay movimientos.</p> : <div className="divide-y divide-[var(--border)]">{movimientosAhorro.slice(0, 6).map((movimiento) => <div key={movimiento.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"><div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${esEntrada(movimiento.tipo) ? "bg-emerald-500/10 text-emerald-500" : "bg-slate-500/10 text-slate-500"}`}>{movimiento.tipo === "rendimiento" ? <Sparkles size={15} /> : movimiento.tipo.includes("transferencia") ? <Banknote size={15} /> : <PiggyBank size={15} />}</div><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-medium">{MOVIMIENTO_LABEL[movimiento.tipo] ?? "Movimiento"}</p><p className="mt-0.5 truncate text-[11px] text-[var(--muted-foreground)]">{movimiento.cuentaNombre} · {movimiento.fecha}</p></div><DashboardValor className={`shrink-0 text-sm font-semibold tabular-nums ${esEntrada(movimiento.tipo) ? "text-emerald-600" : ""}`}>{esEntrada(movimiento.tipo) ? "+" : "−"}{formatCOP(movimiento.monto)}</DashboardValor></div>{movimiento.nota && <p className="mt-1 truncate text-[11px] text-[var(--muted-foreground)]">{movimiento.nota}</p>}</div></div>)}</div>}</CardContent>
          </Card>
        </div>

        {cuentas.length > 0 && (
          <Card>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-6"><div><h2 className="font-semibold">Simular cómo crecería tu ahorro</h2><p className="mt-1 text-sm text-[var(--muted-foreground)]">Una herramienta opcional; no cambia tus saldos ni tu presupuesto.</p></div><span className="text-sm font-medium text-emerald-600 group-open:hidden">Abrir simulador</span><span className="hidden text-sm font-medium text-emerald-600 group-open:inline">Cerrar</span></summary>
              <CardContent className="border-t border-[var(--border)] pt-6"><ProyeccionAhorros cuentas={cuentas.map((cuenta) => ({ nombre: cuenta.nombre, color: cuenta.color, saldo: cuenta.saldo, tasaEa: cuenta.tasaEa }))} /></CardContent>
            </details>
          </Card>
        )}
      </div>
    </DashboardPrivacidadProvider>
  );
}
