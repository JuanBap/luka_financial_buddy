"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { crearMovimiento } from "@/server/gastos";
import { registrarPagoNomina } from "@/server/ingresos";
import { formatCOP, hoyISO, periodoLabel, parseCOP } from "@/lib/money";
import { CalendarClock, CheckCircle2, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";

export interface IngresoPlanificado {
  fuenteId: number;
  nombre: string;
  periodo: string;
  monto: number;
  fechaEsperada: string;
  montoSalarial: number;
  montoBono: number;
  financiaMesSiguiente: boolean;
}

type Modal =
  | { tipo: "confirmar"; ingreso: IngresoPlanificado }
  | { tipo: "extra" }
  | null;

function fechaCorta(fecha: string) {
  return new Date(`${fecha}T00:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

export function PagoRecibidoForm({ pendientes, proximos }: { pendientes: IngresoPlanificado[]; proximos: IngresoPlanificado[] }) {
  const router = useRouter();
  const [modal, setModal] = useState<Modal>(null);
  const [loading, setLoading] = useState(false);
  const [montoRaw, setMontoRaw] = useState("");
  const [salarioRaw, setSalarioRaw] = useState("");
  const [bonoRaw, setBonoRaw] = useState("");
  const [primaRaw, setPrimaRaw] = useState("");
  const [incluirPrima, setIncluirPrima] = useState(false);
  const [usarMesSiguiente, setUsarMesSiguiente] = useState(false);
  const [otraFecha, setOtraFecha] = useState(false);

  function abrirConfirmacion(ingreso: IngresoPlanificado) {
    setSalarioRaw(ingreso.montoSalarial > 0 ? formatCOP(ingreso.montoSalarial) : "");
    setBonoRaw(ingreso.montoBono > 0 ? formatCOP(ingreso.montoBono) : "");
    setPrimaRaw("");
    setIncluirPrima(false);
    setUsarMesSiguiente(ingreso.financiaMesSiguiente);
    setOtraFecha(false);
    setModal({ tipo: "confirmar", ingreso });
  }

  function cerrar() {
    setModal(null);
    setMontoRaw("");
    setSalarioRaw("");
    setBonoRaw("");
    setPrimaRaw("");
    setIncluirPrima(false);
    setUsarMesSiguiente(false);
    setOtraFecha(false);
  }

  async function confirmar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal || modal.tipo !== "confirmar") return;
    const salario = parseCOP(salarioRaw);
    const bono = parseCOP(bonoRaw);
    const prima = incluirPrima ? parseCOP(primaRaw) : 0;
    if (salario + bono + prima <= 0) return;
    const form = new FormData(event.currentTarget);
    const fecha = otraFecha ? String(form.get("fecha") || modal.ingreso.fechaEsperada) : modal.ingreso.fechaEsperada;

    setLoading(true);
    const [anio, mes] = modal.ingreso.periodo.split("-").map(Number);
    const siguiente = new Date(anio, mes, 1);
    const periodoSiguiente = `${siguiente.getFullYear()}-${String(siguiente.getMonth() + 1).padStart(2, "0")}`;
    await registrarPagoNomina({
      fuenteId: modal.ingreso.fuenteId,
      periodoIngreso: modal.ingreso.periodo,
      periodoPresupuesto: usarMesSiguiente ? periodoSiguiente : modal.ingreso.periodo,
      fecha,
      componentes: [
        { tipo: "salario", nombre: "Salario", monto: salario, generaPrestaciones: true },
        { tipo: "bono", nombre: "Bono fijo", monto: bono, generaPrestaciones: false },
        { tipo: "prima", nombre: "Prima de servicios", monto: prima, generaPrestaciones: true },
      ],
    });
    setLoading(false);
    cerrar();
    router.refresh();
  }

  async function crearExtra(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const monto = parseCOP(montoRaw);
    if (monto <= 0) return;
    const form = new FormData(event.currentTarget);
    setLoading(true);
    await crearMovimiento({
      fecha: String(form.get("fecha") || hoyISO()),
      tipo: "ingreso",
      monto,
      nota: String(form.get("nombre") || "Ingreso extraordinario"),
    });
    setLoading(false);
    cerrar();
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {pendientes.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Pendientes de confirmar</p>
          {pendientes.map((ingreso) => (
            <div key={`${ingreso.fuenteId}-${ingreso.periodo}`} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-3">
              <div className="min-w-0"><p className="text-sm font-medium truncate">{ingreso.nombre} · {periodoLabel(ingreso.periodo)}</p><p className="text-xs text-[var(--muted-foreground)] mt-0.5">Esperado alrededor del {fechaCorta(ingreso.fechaEsperada)} · {formatCOP(ingreso.monto)}</p></div>
              <Button size="sm" onClick={() => abrirConfirmacion(ingreso)}><CheckCircle2 size={14} className="mr-1.5" /> Confirmar que ya llegó</Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[var(--muted-foreground)]">No tienes pagos recurrentes pendientes de confirmar.</p>
      )}

      {proximos.length > 0 && (
        <div className="rounded-lg bg-[var(--muted)]/60 p-3 text-sm"><div className="flex items-center gap-2 font-medium"><CalendarClock size={15} /> Próximamente</div><div className="mt-2 space-y-2">{proximos.map((ingreso) => <div key={`${ingreso.fuenteId}-${ingreso.periodo}`} className="flex items-center justify-between gap-3"><p className="text-xs text-[var(--muted-foreground)]">{ingreso.nombre} · {fechaCorta(ingreso.fechaEsperada)} · {formatCOP(ingreso.monto)}</p><Button size="sm" variant="outline" className="shrink-0" onClick={() => abrirConfirmacion(ingreso)}><CheckCircle2 size={14} className="mr-1.5" /> Confirmar que ya llegó</Button></div>)}</div></div>
      )}

      <Button variant="outline" onClick={() => { setMontoRaw(""); setModal({ tipo: "extra" }); }}><Plus size={15} className="mr-1.5" /> Registrar ingreso extraordinario</Button>

      {modal?.tipo === "confirmar" && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="confirmar-ingreso-title">
          <form onSubmit={confirmar} className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-xl p-5">
            <div className="flex items-start justify-between gap-4"><div><h2 id="confirmar-ingreso-title" className="text-lg font-semibold">¿Te llegó este ingreso?</h2><p className="text-sm text-[var(--muted-foreground)] mt-1">{modal.ingreso.nombre} · corresponde a {periodoLabel(modal.ingreso.periodo)}</p></div><Button type="button" variant="ghost" size="icon" onClick={cerrar} aria-label="Cerrar"><X size={17} /></Button></div>
            <div className="mt-5 space-y-4">
              <div className="rounded-lg bg-[var(--muted)] p-3 text-sm"><p className="text-[var(--muted-foreground)]">Fecha esperada</p><p className="font-medium mt-0.5">{fechaCorta(modal.ingreso.fechaEsperada)}</p></div>
              <div className="rounded-lg border border-[var(--border)] p-3 space-y-3">
                <p className="text-sm font-medium">¿Qué incluía el pago?</p>
                <div className="space-y-1.5"><Label htmlFor="salario">Salario neto</Label><Input id="salario" value={salarioRaw} onChange={(event) => { const value = parseCOP(event.target.value); setSalarioRaw(value ? formatCOP(value) : event.target.value); }} required /></div>
                <div className="space-y-1.5"><Label htmlFor="bono">Bono fijo</Label><Input id="bono" value={bonoRaw} onChange={(event) => { const value = parseCOP(event.target.value); setBonoRaw(value ? formatCOP(value) : event.target.value); }} /></div>
                {!incluirPrima ? <Button type="button" variant="outline" size="sm" onClick={() => setIncluirPrima(true)}><Plus size={14} className="mr-1" /> Añadir prima</Button> : <div className="space-y-1.5"><div className="flex items-center justify-between"><Label htmlFor="prima">Prima</Label><button type="button" className="text-xs text-[var(--muted-foreground)] hover:text-red-500" onClick={() => { setIncluirPrima(false); setPrimaRaw(""); }}>Quitar</button></div><Input id="prima" value={primaRaw} onChange={(event) => { const value = parseCOP(event.target.value); setPrimaRaw(value ? formatCOP(value) : event.target.value); }} required /></div>}
                <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 text-sm"><span className="text-[var(--muted-foreground)]">Total recibido</span><strong>{formatCOP(parseCOP(salarioRaw) + parseCOP(bonoRaw) + (incluirPrima ? parseCOP(primaRaw) : 0))}</strong></div>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={otraFecha} onChange={(event) => setOtraFecha(event.target.checked)} /> Me llegó en otro día</label>
              {otraFecha && <div className="space-y-1.5"><Label htmlFor="fecha">Fecha real de llegada</Label><Input id="fecha" name="fecha" type="date" defaultValue={modal.ingreso.fechaEsperada} required /></div>}
              <label className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950"><input type="checkbox" checked={usarMesSiguiente} onChange={(event) => setUsarMesSiguiente(event.target.checked)} className="mt-0.5" /><span><strong>Usar esta nómina para el presupuesto de {periodoLabel((() => { const [a, m] = modal.ingreso.periodo.split("-").map(Number); const d = new Date(a, m, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })())}</strong><br /><span className="text-xs">Porque lo que recibes al final de este mes financia tus gastos del siguiente.</span></span></label>
            </div>
            <div className="flex justify-end gap-2 mt-6"><Button type="button" variant="outline" onClick={cerrar}>Ahora no</Button><Button type="submit" disabled={loading}>{loading ? "Guardando..." : "Confirmar ingreso"}</Button></div>
          </form>
        </div>
      )}

      {modal?.tipo === "extra" && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="extra-ingreso-title">
          <form onSubmit={crearExtra} className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-xl p-5">
            <div className="flex items-start justify-between gap-4"><div><h2 id="extra-ingreso-title" className="text-lg font-semibold">Registrar ingreso extraordinario</h2><p className="text-sm text-[var(--muted-foreground)] mt-1">Para regalos, ventas o ingresos que no se repiten cada mes.</p></div><Button type="button" variant="ghost" size="icon" onClick={cerrar} aria-label="Cerrar"><X size={17} /></Button></div>
            <div className="mt-5 space-y-4"><div className="space-y-1.5"><Label htmlFor="nombre">¿De dónde llegó?</Label><Input id="nombre" name="nombre" placeholder="Ej: regalo de cumpleaños" required /></div><div className="space-y-1.5"><Label htmlFor="montoExtra">Monto recibido</Label><Input id="montoExtra" value={montoRaw} onChange={(event) => { const value = parseCOP(event.target.value); setMontoRaw(value ? formatCOP(value) : event.target.value); }} required /></div><div className="space-y-1.5"><Label htmlFor="fechaExtra">Fecha de llegada</Label><Input id="fechaExtra" name="fecha" type="date" defaultValue={hoyISO()} required /></div></div>
            <div className="flex justify-end gap-2 mt-6"><Button type="button" variant="outline" onClick={cerrar}>Cancelar</Button><Button type="submit" disabled={loading}>{loading ? "Guardando..." : "Registrar ingreso"}</Button></div>
          </form>
        </div>
      )}
    </div>
  );
}
