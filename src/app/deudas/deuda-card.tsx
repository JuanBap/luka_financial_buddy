"use client";
import { useState } from "react";
import { Deuda } from "@/db/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatCOP, parseCOP, hoyISO } from "@/lib/money";
import { simularAmortizacion } from "@/lib/engine/amortizacion";
import { registrarPago, eliminarDeuda, actualizarDeuda } from "@/server/deudas";
import { ChevronDown, ChevronUp, Trash2, Pencil, TrendingDown, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";

export function DeudaCard({ deuda }: { deuda: Deuda }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editando, setEditando] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [abonoExtra, setAbonoExtra] = useState("");
  const [pagoRaw, setPagoRaw] = useState("");
  const [loadingPago, setLoadingPago] = useState(false);

  const [nombre, setNombre] = useState(deuda.nombre);
  const [montoOriginalRaw, setMontoOriginalRaw] = useState(formatCOP(deuda.montoOriginal));
  const [saldoActualRaw, setSaldoActualRaw] = useState(formatCOP(deuda.saldoActual));
  const [tasaValor, setTasaValor] = useState(String(deuda.tasaValor));
  const [tasaTipo, setTasaTipo] = useState(deuda.tasaTipo);
  const [cuotaMinimaRaw, setCuotaMinimaRaw] = useState(formatCOP(deuda.cuotaMinima));
  const [diaPago, setDiaPago] = useState(String(deuda.diaPago));

  const pct = Math.round((1 - deuda.saldoActual / deuda.montoOriginal) * 100);

  const escBase = { saldoInicial: deuda.saldoActual, tasaTipo: deuda.tasaTipo, tasaValor: deuda.tasaValor, cuotaMensual: deuda.cuotaMinima };
  const simBase = simularAmortizacion(escBase);
  const abonoExtraNum = parseCOP(abonoExtra);
  const simExtra = abonoExtraNum > 0
    ? simularAmortizacion({ ...escBase, abonoExtra: abonoExtraNum })
    : null;

  const mesesAhorro = simExtra ? simBase.meses - simExtra.meses : 0;
  const interesesAhorro = simExtra ? simBase.totalIntereses - simExtra.totalIntereses : 0;

  async function handlePago(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoadingPago(true);
    await registrarPago({
      deudaId: deuda.id,
      monto: parseCOP(pagoRaw),
      esAbonoExtra: abonoExtraNum > 0,
    });
    setPagoRaw("");
    router.refresh();
    setLoadingPago(false);
  }

  async function guardarEdicion() {
    setLoadingEdit(true);
    await actualizarDeuda(deuda.id, {
      nombre,
      montoOriginal: parseCOP(montoOriginalRaw),
      saldoActual: parseCOP(saldoActualRaw),
      tasaValor: parseFloat(tasaValor) || 0,
      tasaTipo,
      cuotaMinima: parseCOP(cuotaMinimaRaw),
      diaPago: parseInt(diaPago) || 1,
    });
    router.refresh();
    setLoadingEdit(false);
    setEditando(false);
  }

  function cancelarEdicion() {
    setNombre(deuda.nombre);
    setMontoOriginalRaw(formatCOP(deuda.montoOriginal));
    setSaldoActualRaw(formatCOP(deuda.saldoActual));
    setTasaValor(String(deuda.tasaValor));
    setTasaTipo(deuda.tasaTipo);
    setCuotaMinimaRaw(formatCOP(deuda.cuotaMinima));
    setDiaPago(String(deuda.diaPago));
    setEditando(false);
  }

  return (
    <Card>
      <CardHeader>
        {editando ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1 md:col-span-2">
                <Label className="text-xs">Nombre</Label>
                <Input value={nombre} onChange={(e) => setNombre(e.target.value)} className="h-9 text-sm" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Monto original</Label>
                <Input
                  value={montoOriginalRaw}
                  onChange={(e) => {
                    const v = parseCOP(e.target.value);
                    setMontoOriginalRaw(v ? formatCOP(v) : e.target.value);
                  }}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Saldo actual</Label>
                <Input
                  value={saldoActualRaw}
                  onChange={(e) => {
                    const v = parseCOP(e.target.value);
                    setSaldoActualRaw(v ? formatCOP(v) : e.target.value);
                  }}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tasa (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={tasaValor}
                  onChange={(e) => setTasaValor(e.target.value)}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tipo de tasa</Label>
                <Select value={tasaTipo} onChange={(e) => setTasaTipo(e.target.value as typeof tasaTipo)} className="h-9 text-sm">
                  <option value="EA">E.A.</option>
                  <option value="MV">M.V.</option>
                  <option value="NAMV">N.A.M.V.</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Cuota mínima</Label>
                <Input
                  value={cuotaMinimaRaw}
                  onChange={(e) => {
                    const v = parseCOP(e.target.value);
                    setCuotaMinimaRaw(v ? formatCOP(v) : e.target.value);
                  }}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Día de pago</Label>
                <Input type="number" min={1} max={31} value={diaPago} onChange={(e) => setDiaPago(e.target.value)} className="h-9 text-sm" />
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={guardarEdicion} disabled={loadingEdit}>
                <Check size={14} className="mr-1" /> Guardar
              </Button>
              <Button size="sm" variant="ghost" onClick={cancelarEdicion}>
                <X size={14} className="mr-1" /> Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <CardTitle className="text-base">{deuda.nombre}</CardTitle>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs">{deuda.tasaValor}% {deuda.tasaTipo}</Badge>
                  <span className="text-xs text-[var(--muted-foreground)]">día pago: {deuda.diaPago}</span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <div className="text-right shrink-0">
                  <p className="text-lg font-bold text-orange-500">{formatCOP(deuda.saldoActual)}</p>
                  <p className="text-xs text-[var(--muted-foreground)]">de {formatCOP(deuda.montoOriginal)} · {pct}% pagado</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] shrink-0"
                  onClick={() => setEditando(true)}
                  aria-label="Editar deuda"
                >
                  <Pencil size={15} />
                </Button>
              </div>
            </div>
            {/* Barra de progreso */}
            <div className="mt-3 w-full bg-[var(--muted)] rounded-full h-1.5">
              <div className="h-1.5 rounded-full bg-orange-400 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </>
        )}
      </CardHeader>

      <CardContent>
        {/* Resumen simulación base */}
        {simBase.error ? (
          <p className="text-xs text-red-500">{simBase.error}</p>
        ) : (
          <div className="flex items-center gap-6 text-sm text-[var(--muted-foreground)] mb-4">
            <span>Cuota: <strong className="text-[var(--foreground)]">{formatCOP(deuda.cuotaMinima)}</strong></span>
            <span>Meses restantes: <strong className="text-[var(--foreground)]">{simBase.meses}</strong></span>
            <span>Intereses totales: <strong className="text-[var(--foreground)]">{formatCOP(simBase.totalIntereses)}</strong></span>
          </div>
        )}

        {/* Simulador de abono extra */}
        <div className="border border-[var(--border)] rounded-lg p-4 space-y-3">
          <p className="text-sm font-medium flex items-center gap-1.5">
            <TrendingDown size={15} className="text-green-600" />
            Simulador de abono extra
          </p>
          <div className="flex items-center gap-3">
            <Input
              className="max-w-[180px]"
              placeholder="Abono extra mensual"
              value={abonoExtra}
              onChange={(e) => {
                const v = parseCOP(e.target.value);
                setAbonoExtra(v ? formatCOP(v) : e.target.value);
              }}
            />
            {abonoExtra && <span className="text-xs text-[var(--muted-foreground)]">adicional a la cuota mínima</span>}
          </div>
          {simExtra && !simExtra.error && mesesAhorro > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-md p-3 text-sm text-green-800">
              <p>Ahorras <strong>{mesesAhorro} mes{mesesAhorro !== 1 ? "es" : ""}</strong> y <strong>{formatCOP(interesesAhorro)}</strong> en intereses.</p>
              <p className="text-xs mt-0.5 text-green-700">Nuevo plazo: {simExtra.meses} meses · intereses totales: {formatCOP(simExtra.totalIntereses)}</p>
            </div>
          )}
          {simExtra?.error && <p className="text-xs text-red-500">{simExtra.error}</p>}
        </div>

        {/* Registrar pago */}
        <div className="mt-4 pt-4 border-t border-[var(--border)]">
          <form onSubmit={handlePago} className="flex items-end gap-3">
            <div className="space-y-1.5 flex-1">
              <Label>Registrar pago</Label>
              <Input
                placeholder={`Cuota mínima: ${formatCOP(deuda.cuotaMinima)}`}
                value={pagoRaw}
                onChange={(e) => {
                  const v = parseCOP(e.target.value);
                  setPagoRaw(v ? formatCOP(v) : e.target.value);
                }}
                required
              />
            </div>
            <Button type="submit" disabled={loadingPago} size="sm">
              {loadingPago ? "Guardando..." : "Registrar pago"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-[var(--muted-foreground)] hover:text-red-500 shrink-0"
              onClick={async () => {
                if (confirm("¿Archivar esta deuda?")) {
                  await eliminarDeuda(deuda.id);
                  router.refresh();
                }
              }}
            >
              <Trash2 size={15} />
            </Button>
          </form>
        </div>

        {/* Tabla amortización colapsable */}
        {simBase.tabla.length > 0 && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            >
              {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {open ? "Ocultar" : "Ver"} tabla de amortización
            </button>
            {open && (
              <div className="mt-3 overflow-auto max-h-60 rounded border border-[var(--border)]">
                <table className="w-full text-xs">
                  <thead className="bg-[var(--muted)] sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Mes</th>
                      <th className="px-3 py-2 text-right font-medium">Cuota</th>
                      <th className="px-3 py-2 text-right font-medium">Interés</th>
                      <th className="px-3 py-2 text-right font-medium">Capital</th>
                      <th className="px-3 py-2 text-right font-medium">Saldo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {simBase.tabla.slice(0, 48).map((fila) => (
                      <tr key={fila.mes} className="hover:bg-[var(--muted)] transition-colors">
                        <td className="px-3 py-1.5">{fila.mes}</td>
                        <td className="px-3 py-1.5 text-right">{formatCOP(fila.cuota)}</td>
                        <td className="px-3 py-1.5 text-right text-red-500">{formatCOP(fila.interes)}</td>
                        <td className="px-3 py-1.5 text-right text-green-600">{formatCOP(fila.capital)}</td>
                        <td className="px-3 py-1.5 text-right">{formatCOP(fila.saldo)}</td>
                      </tr>
                    ))}
                    {simBase.tabla.length > 48 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-1.5 text-center text-[var(--muted-foreground)]">
                          … {simBase.tabla.length - 48} meses más
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
