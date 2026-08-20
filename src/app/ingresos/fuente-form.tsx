"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { crearFuente } from "@/server/ingresos";
import { calcularPila } from "@/lib/engine/pila";
import { formatCOP, hoyISO, parseCOP } from "@/lib/money";
import type { ConfigLegal } from "@/db/schema";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";

type Tipo = "salarial" | "bono" | "otro";
type Contrato = "indefinido" | "fijo" | "prestacion_servicios" | "otro";

export function FuenteForm({ config }: { config: ConfigLegal | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tipo, setTipo] = useState<Tipo>("salarial");
  const [contrato, setContrato] = useState<Contrato>("indefinido");
  const [netoRaw, setNetoRaw] = useState("");
  const [bonoRaw, setBonoRaw] = useState("");
  const [bonoIncluido, setBonoIncluido] = useState(false);
  const [brutoRaw, setBrutoRaw] = useState("");
  const [pctPrestacional, setPctPrestacional] = useState(60);
  const [financiaSiguiente, setFinanciaSiguiente] = useState(true);
  const [recurrente, setRecurrente] = useState(true);
  const [prorratear, setProrratear] = useState(true);

  const bruto = parseCOP(brutoRaw);
  const esServicios = contrato === "prestacion_servicios";
  const descuentoLaboral = config ? config.pctSaludEmp + config.pctPensionEmp : 0;
  const baseSalarialBruta = tipo === "salarial" && !esServicios
    ? Math.round(bruto * (bonoIncluido ? pctPrestacional / 100 : 1))
    : 0;
  const salarioNetoEstimado = Math.max(0, Math.round(baseSalarialBruta * (1 - descuentoLaboral)));
  const bonoNeto = bonoIncluido ? parseCOP(bonoRaw) : 0;
  const estimacionServicios = esServicios && bruto > 0 && config
    ? calcularPila(bruto, {
        smmlv: config.smmlv,
        pctSaludInd: config.pctSaludInd,
        pctPensionInd: config.pctPensionInd,
        pctArl: config.pctArl,
        pctIbc: config.pctIbc,
        pctSaludEmp: config.pctSaludEmp,
        pctPensionEmp: config.pctPensionEmp,
      }, "independiente", true)
    : null;
  const netoServicios = estimacionServicios ? Math.max(0, bruto - estimacionServicios.total) : 0;

  function cerrar() {
    setOpen(false);
    setTipo("salarial");
    setContrato("indefinido");
    setNetoRaw("");
    setBonoRaw("");
    setBonoIncluido(false);
    setBrutoRaw("");
    setPctPrestacional(60);
    setFinanciaSiguiente(true);
    setRecurrente(true);
    setProrratear(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const montoNeto = esServicios ? netoServicios : tipo === "salarial" ? salarioNetoEstimado + bonoNeto : parseCOP(netoRaw);
    const montoBruto = tipo === "salarial" ? (bruto || montoNeto) : 0;
    if (!form.get("nombre") || montoNeto <= 0) return;

    setLoading(true);
    await crearFuente({
      nombre: String(form.get("nombre")),
      tipo,
      contratoTipo: tipo === "salarial" ? contrato : "otro",
      contratoOtro: tipo === "otro" ? String(form.get("contratoOtro") || "") : null,
      montoMensual: montoNeto,
      montoBrutoMensual: montoBruto,
      montoSalarialNeto: tipo === "salarial" && !esServicios ? salarioNetoEstimado : 0,
      montoBonoNeto: tipo === "bono" ? montoNeto : bonoNeto,
      pctPrestacional: tipo === "salarial" && !esServicios ? (bonoIncluido ? pctPrestacional / 100 : 1) : 0,
      financiaMesSiguiente: tipo === "salarial" && !esServicios ? financiaSiguiente : false,
      incluyeEnIbc: esServicios || form.get("incluyeEnIbc") === "on",
      recurrente,
      prorratearPrimerMes: prorratear,
      fechaFin: (form.get("fechaFin") as string) || null,
      diaPago: Math.min(31, Math.max(1, Number(form.get("diaPago")) || 31)),
      fechaInicio: String(form.get("fechaInicio")),
    });
    setLoading(false);
    cerrar();
    router.refresh();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus size={16} className="mr-1.5" /> Añadir ingreso fijo
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="nuevo-ingreso-title">
          <form onSubmit={handleSubmit} className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <h2 id="nuevo-ingreso-title" className="text-lg font-semibold">Añadir ingreso fijo</h2>
                <p className="text-sm text-[var(--muted-foreground)] mt-1">Crea una regla recurrente; luego confirmas cada pago real cuando llegue.</p>
              </div>
              <Button type="button" variant="ghost" size="icon" onClick={cerrar} aria-label="Cerrar"><X size={17} /></Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="nombre">Nombre del ingreso</Label>
                <Input id="nombre" name="nombre" placeholder="Ej: Nómina Rappi" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tipo">Clase de ingreso</Label>
                <Select id="tipo" value={tipo} onChange={(event) => setTipo(event.target.value as Tipo)}>
                  <option value="salarial">Nómina / salarial</option>
                  <option value="bono">Bono no salarial</option>
                  <option value="otro">Otro ingreso</option>
                </Select>
              </div>

              {tipo === "salarial" ? (
                <>
                  <div className="md:col-span-2 space-y-1.5">
                    <Label htmlFor="bruto">{esServicios ? "Honorarios brutos mensuales" : "Bruto mensual de la nómina"}</Label>
                  <Input id="bruto" placeholder="Ej: 5.000.000" value={brutoRaw} onChange={(event) => {
                    const value = parseCOP(event.target.value);
                    setBrutoRaw(value ? formatCOP(value) : event.target.value);
                  }} required />
                    {!esServicios && <p className="text-xs text-[var(--muted-foreground)]">Antes de descuentos. Si tu nómina es 60/40, usa el bruto total: Luka toma el 60% como base salarial.</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contrato">Tipo de contrato</Label>
                    <Select id="contrato" value={contrato} onChange={(event) => setContrato(event.target.value as Contrato)}>
                      <option value="indefinido">Término indefinido</option>
                      <option value="fijo">Término fijo</option>
                      <option value="prestacion_servicios">Prestación de servicios</option>
                      <option value="otro">Otro</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="netoCalculado">{esServicios ? "Neto disponible estimado" : "Neto salarial estimado"}</Label>
                    <Input id="netoCalculado" value={formatCOP(esServicios ? netoServicios : salarioNetoEstimado)} readOnly className="bg-[var(--muted)] font-medium" />
                    <p className="text-xs text-[var(--muted-foreground)]">{esServicios ? "Después de aportes estimados." : "Descuenta salud y pensión; no incluye el bono."}</p>
                  </div>
                  {contrato === "otro" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="contratoOtro">Describe el contrato</Label>
                      <Input id="contratoOtro" name="contratoOtro" placeholder="Ej: contrato por obra" />
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="neto">Monto neto mensual esperado</Label>
                  <Input id="neto" placeholder="Ej: 3.000.000" value={netoRaw} onChange={(event) => {
                    const value = parseCOP(event.target.value);
                    setNetoRaw(value ? formatCOP(value) : event.target.value);
                  }} required />
                </div>
              )}

              {tipo === "salarial" && !esServicios && (
                <div className="md:col-span-2 rounded-lg border border-[var(--border)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div><p className="text-sm font-medium">Composición de la nómina</p><p className="text-xs text-[var(--muted-foreground)] mt-0.5">El pago llega junto, pero Luka conserva qué parte es salarial y cuál es bono.</p></div>
                    {!bonoIncluido && <Button type="button" size="sm" variant="outline" onClick={() => setBonoIncluido(true)}><Plus size={14} className="mr-1" /> Añadir bono fijo</Button>}
                  </div>
                  {bonoIncluido && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1.5"><Label htmlFor="bono">Neto mensual del bono</Label><Input id="bono" placeholder="Valor que recibes por bono" value={bonoRaw} onChange={(event) => { const value = parseCOP(event.target.value); setBonoRaw(value ? formatCOP(value) : event.target.value); }} required /></div>
                      <div className="space-y-1.5"><Label htmlFor="pctPrestacional">Porcentaje prestacional</Label><div className="relative"><Input id="pctPrestacional" type="number" min={1} max={100} value={pctPrestacional} onChange={(event) => setPctPrestacional(Number(event.target.value) || 0)} className="pr-8" /><span className="absolute right-3 top-2.5 text-sm text-[var(--muted-foreground)]">%</span></div><p className="text-xs text-[var(--muted-foreground)]">El porcentaje restante corresponde al bono no salarial.</p></div>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 text-sm"><span className="text-[var(--muted-foreground)]">Neto mensual total esperado</span><strong className="tabular-nums">{formatCOP(salarioNetoEstimado + bonoNeto)}</strong></div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="fechaInicio">Fecha de inicio</Label>
                <Input id="fechaInicio" name="fechaInicio" type="date" defaultValue={hoyISO()} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="diaPago">Día esperado de pago</Label>
                <Input id="diaPago" name="diaPago" type="number" min={1} max={31} defaultValue={31} />
                <p className="text-xs text-[var(--muted-foreground)]">31 significa el último día de cada mes.</p>
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="fechaFin">Fecha de finalización (opcional)</Label>
                <Input id="fechaFin" name="fechaFin" type="date" />
              </div>

              <label className="md:col-span-2 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={recurrente} onChange={(event) => setRecurrente(event.target.checked)} className="rounded" />
                Mantener como ingreso recurrente
              </label>
              {recurrente && (
                <>
                  <label className="md:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={prorratear} onChange={(event) => setProrratear(event.target.checked)} className="rounded" /> Estimar el primer mes de forma proporcional a la fecha de inicio</label>
                  {tipo === "salarial" && !esServicios && <label className="md:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={financiaSiguiente} onChange={(event) => setFinanciaSiguiente(event.target.checked)} className="rounded" /> Sugerir esta nómina para financiar el presupuesto del mes siguiente</label>}
                </>
              )}
            </div>

            {tipo === "salarial" && !esServicios && (
              <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
                <strong>Contrato laboral:</strong> Luka aplicará las prestaciones sobre el {bonoIncluido ? pctPrestacional : 100}% de la compensación bruta{bonoIncluido ? " y tratará el bono como un componente separado del mismo pago" : ""}.
              </div>
            )}
            {tipo === "bono" && (
              <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <strong>Bono no salarial:</strong> no genera prima ni cesantías. Registra el valor neto que recibes; su tratamiento tributario depende de tu comprobante de nómina.
              </div>
            )}
            {estimacionServicios && (
              <div className="mt-5 rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-violet-950 grid grid-cols-2 gap-x-4 gap-y-1">
                <span>Salud + pensión + ARL estimadas</span><strong className="text-right">−{formatCOP(estimacionServicios.total)}</strong>
                <span>Neto disponible estimado</span><strong className="text-right">{formatCOP(netoServicios)}</strong>
              </div>
            )}

            <div className="flex justify-end gap-2 mt-6">
              <Button type="button" variant="outline" onClick={cerrar}>Cancelar</Button>
              <Button type="submit" disabled={loading}>{loading ? "Guardando..." : "Crear ingreso recurrente"}</Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
