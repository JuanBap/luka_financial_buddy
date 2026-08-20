"use client";

import { useEffect, useState } from "react";
import type { Deuda, PagoDeuda } from "@/db/schema";
import { AlertCircle, Calculator, Check, ChevronDown, ChevronUp, Pencil, ReceiptText, Scale, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { DashboardValor } from "@/app/dashboard-privacidad";
import { formatCOP, hoyISO, parseCOP, periodoActual } from "@/lib/money";
import { simularAmortizacion } from "@/lib/engine/amortizacion";
import { actualizarDeuda, conciliarSaldoDeuda, eliminarDeuda, registrarPago } from "@/server/deudas";
import { useRouter } from "next/navigation";

type Panel = "pago" | "editar" | "conciliar" | null;

function fechaLibreDeuda(meses: number) {
  const fecha = new Date();
  fecha.setMonth(fecha.getMonth() + meses);
  return new Intl.DateTimeFormat("es-CO", { month: "short", year: "numeric" }).format(fecha).replace(".", "");
}

export function DeudaCard({ deuda, pagos }: { deuda: Deuda; pagos: PagoDeuda[] }) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [confirmarArchivo, setConfirmarArchivo] = useState(false);
  const [simuladorAbierto, setSimuladorAbierto] = useState(false);
  const [abonoExtra, setAbonoExtra] = useState("");

  const [nombre, setNombre] = useState(deuda.nombre);
  const [montoOriginalRaw, setMontoOriginalRaw] = useState(formatCOP(deuda.montoOriginal));
  const [tasaValor, setTasaValor] = useState(String(deuda.tasaValor));
  const [tasaTipo, setTasaTipo] = useState(deuda.tasaTipo);
  const [cuotaMinimaRaw, setCuotaMinimaRaw] = useState(deuda.cuotaMinima ? formatCOP(deuda.cuotaMinima) : "");
  const [diaPago, setDiaPago] = useState(String(deuda.diaPago));

  const [pagoRaw, setPagoRaw] = useState("");
  const [pagoFecha, setPagoFecha] = useState(hoyISO());
  const [pagoPeriodo, setPagoPeriodo] = useState(periodoActual());
  const [pagoNota, setPagoNota] = useState("");
  const [saldoRealRaw, setSaldoRealRaw] = useState(formatCOP(deuda.saldoActual));
  const [ajusteNota, setAjusteNota] = useState("");

  const pagadoTotal = Math.max(0, deuda.montoOriginal - deuda.saldoActual);
  const progreso = deuda.montoOriginal > 0 ? Math.min(100, Math.round((pagadoTotal / deuda.montoOriginal) * 100)) : 0;
  const pagosReales = pagos.filter((pago) => pago.tipo === "pago");
  const pagadoEsteMes = pagosReales.filter((pago) => pago.fecha.startsWith(periodoActual())).reduce((total, pago) => total + pago.monto, 0);
  const restanteCuota = Math.max(0, deuda.cuotaMinima - pagadoEsteMes);
  const simulacionBase = deuda.cuotaMinima > 0 ? simularAmortizacion({ saldoInicial: deuda.saldoActual, tasaTipo: deuda.tasaTipo, tasaValor: deuda.tasaValor, cuotaMensual: deuda.cuotaMinima }) : null;
  const extra = parseCOP(abonoExtra);
  const simulacionExtra = deuda.cuotaMinima > 0 && extra > 0 ? simularAmortizacion({ saldoInicial: deuda.saldoActual, tasaTipo: deuda.tasaTipo, tasaValor: deuda.tasaValor, cuotaMensual: deuda.cuotaMinima, abonoExtra: extra }) : null;

  useEffect(() => {
    function abrirDesdeEnlace() {
      if (window.location.hash === `#deuda-${deuda.id}`) {
        setError("");
        setPanel("editar");
      }
    }
    abrirDesdeEnlace();
    window.addEventListener("hashchange", abrirDesdeEnlace);
    return () => window.removeEventListener("hashchange", abrirDesdeEnlace);
  }, [deuda.id]);

  function abrirPago() {
    const sugerido = restanteCuota > 0 ? restanteCuota : deuda.cuotaMinima > 0 ? deuda.cuotaMinima : 0;
    setPagoRaw(sugerido ? formatCOP(Math.min(sugerido, deuda.saldoActual)) : "");
    setPagoFecha(hoyISO());
    setPagoPeriodo(periodoActual());
    setPagoNota("");
    setError("");
    setPanel("pago");
  }

  async function guardarPago() {
    const monto = parseCOP(pagoRaw);
    setCargando(true);
    setError("");
    try {
      await registrarPago({
        deudaId: deuda.id,
        monto,
        esAbonoExtra: deuda.cuotaMinima > 0 && pagadoEsteMes + monto > deuda.cuotaMinima,
        registrarGasto: true,
        fecha: pagoFecha,
        periodoPresupuesto: pagoPeriodo,
        nota: pagoNota || null,
      });
      setPanel(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos registrar el pago.");
    } finally {
      setCargando(false);
    }
  }

  async function guardarEdicion() {
    setCargando(true);
    setError("");
    try {
      await actualizarDeuda(deuda.id, {
        nombre,
        montoOriginal: parseCOP(montoOriginalRaw),
        tasaValor: parseFloat(tasaValor) || 0,
        tasaTipo,
        cuotaMinima: parseCOP(cuotaMinimaRaw),
        diaPago: Number(diaPago) || 1,
      });
      setPanel(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos actualizar la deuda.");
    } finally {
      setCargando(false);
    }
  }

  async function guardarConciliacion() {
    setCargando(true);
    setError("");
    try {
      await conciliarSaldoDeuda({ deudaId: deuda.id, saldoReal: parseCOP(saldoRealRaw), nota: ajusteNota || null });
      setPanel(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos conciliar el saldo.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <Card id={`deuda-${deuda.id}`} className={`overflow-hidden ${deuda.cuotaMinima === 0 ? "border-amber-500/35" : ""}`}>
      <div className={`h-1 ${deuda.cuotaMinima === 0 ? "bg-amber-500" : "bg-orange-500"}`} />
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="truncate">{deuda.nombre}</CardTitle>
            <div className="mt-2 flex flex-wrap items-center gap-2"><Badge variant="outline">{deuda.tasaValor}% {deuda.tasaTipo}</Badge><span className="text-xs text-[var(--muted-foreground)]">vence el día {deuda.diaPago}</span></div>
          </div>
          <div className="text-right"><p className="text-xl font-bold tabular-nums"><DashboardValor>{formatCOP(deuda.saldoActual)}</DashboardValor></p><p className="mt-0.5 text-xs text-[var(--muted-foreground)]">saldo pendiente</p></div>
        </div>
        <div className="pt-3"><div className="flex justify-between text-xs"><span className="text-[var(--muted-foreground)]">{progreso}% pagado</span><DashboardValor className="text-[var(--muted-foreground)]">{formatCOP(pagadoTotal)} de {formatCOP(deuda.montoOriginal)}</DashboardValor></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--muted)]"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${progreso}%` }} /></div></div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[var(--muted)]/45 p-3 text-xs">
          <div><p className="text-[var(--muted-foreground)]">Cuota</p><p className={`mt-1 font-semibold ${deuda.cuotaMinima === 0 ? "text-amber-500" : ""}`}><DashboardValor>{deuda.cuotaMinima > 0 ? formatCOP(deuda.cuotaMinima) : "Por definir"}</DashboardValor></p></div>
          <div><p className="text-[var(--muted-foreground)]">Este mes</p><p className="mt-1 font-semibold"><DashboardValor>{formatCOP(pagadoEsteMes)}</DashboardValor></p></div>
          <div><p className="text-[var(--muted-foreground)]">Fin estimado</p><p className="mt-1 font-semibold">{simulacionBase && !simulacionBase.error ? fechaLibreDeuda(simulacionBase.meses) : "Sin plan"}</p></div>
        </div>

        {deuda.cuotaMinima === 0 && <button type="button" onClick={() => setPanel("editar")} className="flex w-full items-start gap-2 rounded-lg bg-amber-500/8 p-3 text-left text-sm transition-colors hover:bg-amber-500/12"><AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-500" /><span><strong>Falta definir la cuota mensual.</strong><span className="mt-0.5 block text-xs text-[var(--muted-foreground)]">Sin ella no podemos calcular el plazo ni reservar el pago en tu plan.</span></span></button>}
        {deuda.cuotaMinima > 0 && restanteCuota === 0 && <div className="flex items-center gap-2 rounded-lg bg-emerald-500/8 p-3 text-sm text-emerald-600"><Check size={16} />La cuota de este mes ya está cubierta.</div>}

        {panel === "pago" && (
          <div className="space-y-4 rounded-xl border border-orange-500/25 bg-orange-500/5 p-4">
            <div><p className="font-semibold">Registrar pago</p><p className="mt-1 text-xs text-[var(--muted-foreground)]">El saldo, Gastos y el presupuesto se actualizarán juntos.</p></div>
            <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label>Monto pagado</Label><Input value={pagoRaw} onChange={(e) => { const valor = parseCOP(e.target.value); setPagoRaw(valor ? formatCOP(valor) : e.target.value); }} placeholder="$ 0" /></div><div className="space-y-1.5"><Label>Fecha</Label><Input type="date" value={pagoFecha} onChange={(e) => setPagoFecha(e.target.value)} /></div><div className="space-y-1.5"><Label>Presupuesto</Label><Input type="month" value={pagoPeriodo} onChange={(e) => setPagoPeriodo(e.target.value)} /></div><div className="space-y-1.5"><Label>Nota opcional</Label><Input value={pagoNota} onChange={(e) => setPagoNota(e.target.value)} placeholder="Ej: cuota de agosto" /></div></div>
            {deuda.cuotaMinima > 0 && pagadoEsteMes + parseCOP(pagoRaw) > deuda.cuotaMinima && <p className="text-xs font-medium text-orange-500">La parte que supera la cuota quedará identificada como abono extra.</p>}
            {error && <p className="text-sm text-red-500">{error}</p>}
            <div className="flex justify-end gap-2"><Button variant="ghost" size="sm" onClick={() => setPanel(null)}>Cancelar</Button><Button size="sm" onClick={guardarPago} disabled={cargando || parseCOP(pagoRaw) <= 0}>{cargando ? "Guardando..." : "Confirmar pago"}</Button></div>
          </div>
        )}

        {panel === "editar" && (
          <div className="space-y-4 rounded-xl border border-[var(--border)] p-4">
            <div><p className="font-semibold">Editar condiciones</p><p className="mt-1 text-xs text-[var(--muted-foreground)]">El saldo se corrige por separado para dejar evidencia del ajuste.</p></div>
            <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5 sm:col-span-2"><Label>Nombre</Label><Input value={nombre} onChange={(e) => setNombre(e.target.value)} /></div><div className="space-y-1.5"><Label>Monto original</Label><Input value={montoOriginalRaw} onChange={(e) => { const valor = parseCOP(e.target.value); setMontoOriginalRaw(valor ? formatCOP(valor) : e.target.value); }} /></div><div className="space-y-1.5"><Label>Cuota mensual</Label><Input value={cuotaMinimaRaw} onChange={(e) => { const valor = parseCOP(e.target.value); setCuotaMinimaRaw(valor ? formatCOP(valor) : e.target.value); }} placeholder="$ 0" /></div><div className="space-y-1.5"><Label>Tasa (%)</Label><Input type="number" step="0.01" value={tasaValor} onChange={(e) => setTasaValor(e.target.value)} /></div><div className="space-y-1.5"><Label>Tipo de tasa</Label><Select value={tasaTipo} onChange={(e) => setTasaTipo(e.target.value as typeof tasaTipo)}><option value="EA">Efectiva anual</option><option value="MV">Mensual vencida</option><option value="NAMV">Nominal anual mes vencido</option></Select></div><div className="space-y-1.5"><Label>Día de pago</Label><Input type="number" min={1} max={31} value={diaPago} onChange={(e) => setDiaPago(e.target.value)} /></div></div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" size="sm" onClick={() => { setSaldoRealRaw(formatCOP(deuda.saldoActual)); setAjusteNota(""); setPanel("conciliar"); }}><Scale size={13} className="mr-1" />Conciliar saldo</Button><Button variant="ghost" size="sm" onClick={() => setPanel(null)}>Cancelar</Button><Button size="sm" onClick={guardarEdicion} disabled={cargando}>{cargando ? "Guardando..." : "Guardar cambios"}</Button></div>
          </div>
        )}

        {panel === "conciliar" && (
          <div className="space-y-4 rounded-xl border border-[var(--border)] p-4"><div><p className="font-semibold">Conciliar saldo</p><p className="mt-1 text-xs text-[var(--muted-foreground)]">Usa el saldo del extracto. La diferencia quedará en el historial y no afectará el presupuesto.</p></div><div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label>Saldo real pendiente</Label><Input value={saldoRealRaw} onChange={(e) => { const valor = parseCOP(e.target.value); setSaldoRealRaw(valor ? formatCOP(valor) : e.target.value); }} /></div><div className="space-y-1.5"><Label>Motivo opcional</Label><Input value={ajusteNota} onChange={(e) => setAjusteNota(e.target.value)} placeholder="Ej: saldo según extracto" /></div></div>{error && <p className="text-sm text-red-500">{error}</p>}<div className="flex justify-end gap-2"><Button variant="ghost" size="sm" onClick={() => setPanel(null)}>Cancelar</Button><Button size="sm" onClick={guardarConciliacion} disabled={cargando}>{cargando ? "Guardando..." : "Guardar ajuste"}</Button></div></div>
        )}

        {!panel && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
            <Button size="sm" onClick={abrirPago}><ReceiptText size={14} className="mr-1.5" />Registrar pago</Button>
            <div className="flex items-center"><Button variant="ghost" size="icon" className="h-8 w-8 text-[var(--muted-foreground)]" aria-label="Editar deuda" onClick={() => { setError(""); setPanel("editar"); }}><Pencil size={14} /></Button><Button variant="ghost" size="icon" className="h-8 w-8 text-[var(--muted-foreground)] hover:text-red-500" aria-label="Archivar deuda" onClick={() => setConfirmarArchivo(true)}><Trash2 size={14} /></Button></div>
          </div>
        )}

        {deuda.cuotaMinima > 0 && (
          <div className="border-t border-[var(--border)] pt-4">
            <button type="button" onClick={() => setSimuladorAbierto((actual) => !actual)} className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"><Calculator size={14} />{simuladorAbierto ? "Cerrar simulador" : "Simular un abono mensual"}{simuladorAbierto ? <ChevronUp size={13} /> : <ChevronDown size={13} />}</button>
            {simuladorAbierto && <div className="mt-4 space-y-3 rounded-xl bg-[var(--muted)]/40 p-4"><div className="space-y-1.5"><Label>Abono adicional cada mes</Label><Input className="max-w-xs" value={abonoExtra} onChange={(e) => { const valor = parseCOP(e.target.value); setAbonoExtra(valor ? formatCOP(valor) : e.target.value); }} placeholder="$ 0" /></div>{simulacionBase?.error && <p className="text-xs text-amber-500">{simulacionBase.error}</p>}{simulacionExtra && !simulacionExtra.error && simulacionBase && !simulacionBase.error && <div className="grid gap-2 sm:grid-cols-2"><div className="rounded-lg bg-[var(--card)] p-3"><p className="text-xs text-[var(--muted-foreground)]">Terminarías antes</p><p className="mt-1 font-semibold">{Math.max(0, simulacionBase.meses - simulacionExtra.meses)} meses</p></div><div className="rounded-lg bg-[var(--card)] p-3"><p className="text-xs text-[var(--muted-foreground)]">Intereses que evitarías</p><p className="mt-1 font-semibold text-emerald-500"><DashboardValor>{formatCOP(Math.max(0, simulacionBase.totalIntereses - simulacionExtra.totalIntereses))}</DashboardValor></p></div></div>}<p className="text-[11px] text-[var(--muted-foreground)]">La simulación no registra pagos ni cambia tu presupuesto.</p></div>}
          </div>
        )}
      </CardContent>

      <ConfirmDeleteDialog open={confirmarArchivo} title="¿Archivar esta deuda?" description={`“${deuda.nombre}” dejará de aparecer como activa, pero conservará su historial de pagos.`} confirmLabel="Sí, archivar" loadingLabel="Archivando..." onClose={() => setConfirmarArchivo(false)} onConfirm={async () => { await eliminarDeuda(deuda.id); setConfirmarArchivo(false); router.refresh(); }} />
    </Card>
  );
}
