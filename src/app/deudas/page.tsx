import Link from "next/link";
import { AlertCircle, ArrowRight, CalendarDays, CheckCircle2, CircleDollarSign, CreditCard, Flag, Plus, ReceiptText, Scale, Target } from "lucide-react";
import { getTodasDeudas, getTodosPagosDeuda } from "@/server/deudas";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { DashboardPrivacidadButton, DashboardPrivacidadProvider, DashboardValor } from "@/app/dashboard-privacidad";
import { formatCOP, hoyISO, periodoActual, periodoLabel } from "@/lib/money";
import { tasaMensual } from "@/lib/engine/amortizacion";
import { DeudaForm } from "./deuda-form";
import { DeudaCard } from "./deuda-card";

function fechaPago(periodo: string, dia: number) {
  const [anio, mes] = periodo.split("-").map(Number);
  const ultimoDia = new Date(anio, mes, 0).getDate();
  return `${periodo}-${String(Math.min(ultimoDia, Math.max(1, dia))).padStart(2, "0")}`;
}

function sumarMes(periodo: string, cantidad: number) {
  const [anio, mes] = periodo.split("-").map(Number);
  const fecha = new Date(anio, mes - 1 + cantidad, 1);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}`;
}

function diasEntre(desde: string, hasta: string) {
  return Math.round((new Date(`${hasta}T12:00:00`).getTime() - new Date(`${desde}T12:00:00`).getTime()) / 86_400_000);
}

function fechaCorta(fecha: string) {
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short" }).format(new Date(`${fecha}T12:00:00`)).replace(".", "");
}

export default async function DeudasPage() {
  const [todasLasDeudas, pagos] = await Promise.all([getTodasDeudas(), getTodosPagosDeuda()]);
  const deudas = todasLasDeudas.filter((deuda) => deuda.activa && deuda.saldoActual > 0);
  const deudasCerradas = todasLasDeudas.filter((deuda) => !deuda.activa || deuda.saldoActual === 0);
  const periodo = periodoActual();
  const hoy = hoyISO();
  const totalDeudas = deudas.reduce((total, deuda) => total + deuda.saldoActual, 0);
  const pagosReales = pagos.filter((pago) => pago.tipo === "pago");
  const pagadoEsteMes = pagosReales.filter((pago) => pago.fecha.startsWith(periodo)).reduce((total, pago) => total + pago.monto, 0);
  const pagosMesPorDeuda = new Map<number, number>();
  for (const pago of pagosReales.filter((item) => item.fecha.startsWith(periodo))) pagosMesPorDeuda.set(pago.deudaId, (pagosMesPorDeuda.get(pago.deudaId) ?? 0) + pago.monto);
  const cuotaTotal = deudas.reduce((total, deuda) => total + deuda.cuotaMinima, 0);
  const cuotasPendientes = deudas.reduce((total, deuda) => total + Math.max(0, deuda.cuotaMinima - (pagosMesPorDeuda.get(deuda.id) ?? 0)), 0);
  const deudasSinCuota = deudas.filter((deuda) => deuda.cuotaMinima <= 0);

  const vencimientos = deudas.map((deuda) => {
    let periodoVencimiento = periodo;
    let fecha = fechaPago(periodoVencimiento, deuda.diaPago);
    if (fecha < hoy) {
      periodoVencimiento = sumarMes(periodo, 1);
      fecha = fechaPago(periodoVencimiento, deuda.diaPago);
    }
    return { deuda, fecha, dias: diasEntre(hoy, fecha) };
  }).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const proximo = vencimientos[0] ?? null;
  const deudaPrioritaria = deudasSinCuota[0] ?? [...deudas].sort((a, b) => tasaMensual(b.tasaValor, b.tasaTipo) - tasaMensual(a.tasaValor, a.tasaTipo))[0] ?? null;
  const mapaDeudas = new Map(todasLasDeudas.map((deuda) => [deuda.id, deuda]));

  return (
    <DashboardPrivacidadProvider>
      <div className="space-y-6">
        <PageHeader icon={CreditCard} tint="#f97316" title="Deudas" subtitle="Qué debes, qué toca pagar y cómo cada abono te acerca a terminar">
          <DashboardPrivacidadButton />
        </PageHeader>

        {deudas.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><CreditCard size={15} className="text-orange-500" />Saldo pendiente</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(totalDeudas)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]">entre {deudas.length} deuda{deudas.length === 1 ? "" : "s"} activa{deudas.length === 1 ? "" : "s"}</p></CardContent></Card>
            <Card className="border-emerald-500/25"><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><ReceiptText size={15} className="text-emerald-500" />Pagado en {periodoLabel(periodo)}</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold tabular-nums text-emerald-600"><DashboardValor>{formatCOP(pagadoEsteMes)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]">pagos confirmados este mes</p></CardContent></Card>
            <Card className={deudasSinCuota.length > 0 ? "border-amber-500/35" : ""}><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><Target size={15} className="text-amber-500" />Cuotas por cubrir</CardTitle></CardHeader><CardContent>{deudasSinCuota.length > 0 ? <><p className="text-xl font-bold text-amber-500">Por completar</p><p className="mt-1 text-xs text-[var(--muted-foreground)]">{deudasSinCuota.length} deuda{deudasSinCuota.length === 1 ? "" : "s"} sin cuota definida</p></> : <><p className="text-2xl font-bold tabular-nums"><DashboardValor>{formatCOP(cuotasPendientes)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]">de <DashboardValor>{formatCOP(cuotaTotal)}</DashboardValor> programado</p></>}</CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><CalendarDays size={15} className="text-sky-500" />Próximo vencimiento</CardTitle></CardHeader><CardContent>{proximo ? <><p className="text-2xl font-bold">{proximo.dias === 0 ? "Hoy" : proximo.dias === 1 ? "Mañana" : `En ${proximo.dias} días`}</p><p className="mt-1 truncate text-xs text-[var(--muted-foreground)]">{proximo.deuda.nombre} · {fechaCorta(proximo.fecha)}</p></> : <p className="text-sm text-[var(--muted-foreground)]">Sin vencimientos activos</p>}</CardContent></Card>
          </div>
        )}

        {deudas.length > 0 && (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(330px,0.7fr)]">
            <Card>
              <CardHeader><CardTitle>Tu plan de {periodoLabel(periodo)}</CardTitle><CardDescription>La cuota esperada, lo que ya pagaste y lo que falta decidir.</CardDescription></CardHeader>
              <CardContent className="divide-y divide-[var(--border)]">
                {deudas.map((deuda) => {
                  const pagado = pagosMesPorDeuda.get(deuda.id) ?? 0;
                  const pendiente = Math.max(0, deuda.cuotaMinima - pagado);
                  return <div key={deuda.id} className="flex flex-wrap items-center gap-3 py-4 first:pt-0 last:pb-0"><div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${deuda.cuotaMinima === 0 ? "bg-amber-500/10 text-amber-500" : pendiente === 0 ? "bg-emerald-500/10 text-emerald-500" : "bg-orange-500/10 text-orange-500"}`}>{deuda.cuotaMinima === 0 ? <AlertCircle size={18} /> : pendiente === 0 ? <CheckCircle2 size={18} /> : <CircleDollarSign size={18} />}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{deuda.nombre}</p><p className="mt-0.5 text-xs text-[var(--muted-foreground)]">Vence el {deuda.diaPago} · saldo <DashboardValor>{formatCOP(deuda.saldoActual)}</DashboardValor></p></div><div className="min-w-28 text-right">{deuda.cuotaMinima === 0 ? <Link href={`#deuda-${deuda.id}`} className="text-xs font-medium text-amber-500 hover:underline">Definir cuota</Link> : pendiente === 0 ? <p className="text-xs font-medium text-emerald-500">Cuota cubierta</p> : <><p className="text-sm font-semibold tabular-nums"><DashboardValor>{formatCOP(pendiente)}</DashboardValor></p><p className="text-[11px] text-[var(--muted-foreground)]">por cubrir</p></>}</div></div>;
                })}
              </CardContent>
            </Card>

            <Card className={deudasSinCuota.length > 0 ? "border-amber-500/30" : ""}>
              <CardHeader><CardTitle>Siguiente decisión</CardTitle><CardDescription>La acción con mayor impacto ahora.</CardDescription></CardHeader>
              <CardContent>{deudaPrioritaria ? deudasSinCuota.length > 0 ? <div className="space-y-4"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500"><Flag size={22} /></div><div><p className="font-semibold">Define la cuota de {deudaPrioritaria.nombre}</p><p className="mt-1 text-sm text-[var(--muted-foreground)]">Sin ese valor, Luka no puede proyectar cuándo terminas ni cuánto reservar en el presupuesto.</p></div><Link href={`#deuda-${deudaPrioritaria.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-amber-600 hover:underline">Completar condiciones <ArrowRight size={13} /></Link></div> : <div className="space-y-4"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-500/10 text-orange-500"><Flag size={22} /></div><div><p className="font-semibold">Prioriza {deudaPrioritaria.nombre}</p><p className="mt-1 text-sm text-[var(--muted-foreground)]">Es la deuda con mayor costo financiero registrado: {deudaPrioritaria.tasaValor}% {deudaPrioritaria.tasaTipo}.</p></div><Link href={`#deuda-${deudaPrioritaria.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-orange-500 hover:underline">Ver opciones de pago <ArrowRight size={13} /></Link></div> : null}</CardContent>
            </Card>
          </div>
        )}

        {deudas.length > 0 ? (
          <section className="space-y-3"><div><h2 className="text-lg font-semibold">Tus deudas activas</h2><p className="mt-1 text-sm text-[var(--muted-foreground)]">Registra pagos, corrige condiciones o simula un abono sin mezclar esas acciones.</p></div><div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">{deudas.map((deuda) => <DeudaCard key={deuda.id} deuda={deuda} pagos={pagos.filter((pago) => pago.deudaId === deuda.id)} />)}</div></section>
        ) : (
          <Card><CardContent className="py-12 text-center"><CheckCircle2 size={36} className="mx-auto text-emerald-500" /><p className="mt-3 font-semibold">No tienes deudas activas</p><p className="mt-1 text-sm text-[var(--muted-foreground)]">Si registras una nueva, aquí podrás conectar sus pagos con Gastos y Presupuesto.</p></CardContent></Card>
        )}

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Actividad reciente</CardTitle><CardDescription>Pagos y conciliaciones que explican los saldos.</CardDescription></CardHeader>
            <CardContent>{pagos.length === 0 ? <p className="py-6 text-center text-sm text-[var(--muted-foreground)]">Todavía no hay movimientos de deuda.</p> : <div className="divide-y divide-[var(--border)]">{pagos.slice(0, 6).map((pago) => { const deuda = mapaDeudas.get(pago.deudaId); const esPago = pago.tipo === "pago"; return <div key={pago.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"><div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${esPago ? "bg-emerald-500/10 text-emerald-500" : "bg-slate-500/10 text-slate-500"}`}>{esPago ? <ReceiptText size={15} /> : <Scale size={15} />}</div><div className="min-w-0 flex-1"><div className="flex justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{esPago ? `Pago de ${deuda?.nombre ?? "deuda"}` : `Conciliación de ${deuda?.nombre ?? "deuda"}`}</p><p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">{pago.fecha}{pago.esAbonoExtra ? " · abono extra" : ""}</p></div><DashboardValor className={`shrink-0 text-sm font-semibold tabular-nums ${esPago ? "text-emerald-500" : ""}`}>{esPago ? "−" : pago.tipo === "ajuste_aumento" ? "+" : "−"}{formatCOP(pago.monto)}</DashboardValor></div>{pago.nota && <p className="mt-1 truncate text-[11px] text-[var(--muted-foreground)]">{pago.nota}</p>}</div></div>; })}</div>}</CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Deudas pagadas y archivadas</CardTitle><CardDescription>El historial se conserva aunque una deuda ya no forme parte del plan activo.</CardDescription></CardHeader>
            <CardContent>{deudasCerradas.length === 0 ? <p className="py-6 text-center text-sm text-[var(--muted-foreground)]">Todavía no hay deudas fuera del plan activo.</p> : <div className="space-y-2">{deudasCerradas.map((deuda) => { const pagada = deuda.saldoActual === 0; return <div key={deuda.id} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{deuda.nombre}</p><p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{pagada ? <>Monto original: <DashboardValor>{formatCOP(deuda.montoOriginal)}</DashboardValor></> : <>Saldo al archivar: <DashboardValor>{formatCOP(deuda.saldoActual)}</DashboardValor></>}</p></div><span className={`shrink-0 text-xs font-medium ${pagada ? "text-emerald-500" : "text-[var(--muted-foreground)]"}`}>{pagada ? "Pagada" : "Archivada"}</span></div>; })}</div>}</CardContent>
          </Card>
        </div>

        <Card>
          <details className="group" open={deudas.length === 0}><summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-6"><div><h2 className="flex items-center gap-2 font-semibold"><Plus size={16} />Registrar una deuda</h2><p className="mt-1 text-sm text-[var(--muted-foreground)]">Agrega el saldo, la cuota y la tasa para incorporarla al plan mensual.</p></div><span className="text-sm font-medium text-orange-500 group-open:hidden">Abrir</span><span className="hidden text-sm font-medium text-orange-500 group-open:inline">Cerrar</span></summary><CardContent className="border-t border-[var(--border)] pt-6"><DeudaForm /></CardContent></details>
        </Card>
      </div>
    </DashboardPrivacidadProvider>
  );
}
