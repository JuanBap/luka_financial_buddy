"use client";

import { useState } from "react";
import type { FuenteIngreso } from "@/db/schema";
import { formatCOP, parseCOP } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { eliminarFuente, actualizarFuente } from "@/server/ingresos";
import { Check, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";

const CONTRACT_LABEL: Record<FuenteIngreso["contratoTipo"], string> = {
  indefinido: "Término indefinido",
  fijo: "Término fijo",
  prestacion_servicios: "Prestación de servicios",
  otro: "Otro",
};

export function FuenteRow({ fuente }: { fuente: FuenteIngreso }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState(fuente.nombre);
  const [tipo, setTipo] = useState(fuente.tipo);
  const [contratoTipo, setContratoTipo] = useState(fuente.contratoTipo);
  const [montoRaw, setMontoRaw] = useState(formatCOP(fuente.montoMensual));
  const [salarioRaw, setSalarioRaw] = useState(formatCOP(fuente.montoSalarialNeto || fuente.montoMensual));
  const [bonoRaw, setBonoRaw] = useState(fuente.montoBonoNeto ? formatCOP(fuente.montoBonoNeto) : "");
  const [brutoRaw, setBrutoRaw] = useState(fuente.montoBrutoMensual ? formatCOP(fuente.montoBrutoMensual) : "");
  const [pctPrestacional, setPctPrestacional] = useState(Math.round((fuente.pctPrestacional || 1) * 100));
  const [financiaSiguiente, setFinanciaSiguiente] = useState(fuente.financiaMesSiguiente);
  const [fechaInicio, setFechaInicio] = useState(fuente.fechaInicio);
  const [recurrente, setRecurrente] = useState(fuente.recurrente);

  async function guardar() {
    const salario = parseCOP(salarioRaw);
    const bono = parseCOP(bonoRaw);
    const montoMensual = tipo === "salarial" && contratoTipo !== "prestacion_servicios"
      ? salario + bono
      : parseCOP(montoRaw);
    setLoading(true);
    await actualizarFuente(fuente.id, {
      nombre,
      tipo,
      contratoTipo: tipo === "salarial" ? contratoTipo : "otro",
      montoMensual,
      montoBrutoMensual: tipo === "salarial" ? (parseCOP(brutoRaw) || montoMensual) : 0,
      montoSalarialNeto: tipo === "salarial" && contratoTipo !== "prestacion_servicios" ? salario : 0,
      montoBonoNeto: tipo === "salarial" && contratoTipo !== "prestacion_servicios" ? bono : 0,
      pctPrestacional: tipo === "salarial" && contratoTipo !== "prestacion_servicios" ? pctPrestacional / 100 : 0,
      financiaMesSiguiente: tipo === "salarial" && contratoTipo !== "prestacion_servicios" ? financiaSiguiente : false,
      fechaInicio,
      recurrente,
    });
    router.refresh();
    setLoading(false);
    setEditando(false);
  }

  function cancelar() {
    setNombre(fuente.nombre);
    setTipo(fuente.tipo);
    setContratoTipo(fuente.contratoTipo);
    setMontoRaw(formatCOP(fuente.montoMensual));
    setSalarioRaw(formatCOP(fuente.montoSalarialNeto || fuente.montoMensual));
    setBonoRaw(fuente.montoBonoNeto ? formatCOP(fuente.montoBonoNeto) : "");
    setBrutoRaw(fuente.montoBrutoMensual ? formatCOP(fuente.montoBrutoMensual) : "");
    setPctPrestacional(Math.round((fuente.pctPrestacional || 1) * 100));
    setFinanciaSiguiente(fuente.financiaMesSiguiente);
    setFechaInicio(fuente.fechaInicio);
    setRecurrente(fuente.recurrente);
    setEditando(false);
  }

  if (editando) {
    return (
      <div className="py-3 space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <Input value={nombre} onChange={(event) => setNombre(event.target.value)} placeholder="Nombre" className="h-9 text-sm" />
          <Select value={tipo} onChange={(event) => setTipo(event.target.value as typeof tipo)} className="h-9 text-sm">
            <option value="salarial">Nómina / salarial</option><option value="bono">Bono no salarial</option><option value="otro">Otro ingreso</option>
          </Select>
          {tipo === "salarial" && <Select value={contratoTipo} onChange={(event) => setContratoTipo(event.target.value as typeof contratoTipo)} className="h-9 text-sm"><option value="indefinido">Término indefinido</option><option value="fijo">Término fijo</option><option value="prestacion_servicios">Prestación de servicios</option><option value="otro">Otro</option></Select>}
          {tipo === "salarial" && contratoTipo !== "prestacion_servicios" ? <><Input value={salarioRaw} onChange={(event) => { const value = parseCOP(event.target.value); setSalarioRaw(value ? formatCOP(value) : event.target.value); }} className="h-9 text-sm" placeholder="Neto salarial" /><Input value={bonoRaw} onChange={(event) => { const value = parseCOP(event.target.value); setBonoRaw(value ? formatCOP(value) : event.target.value); }} className="h-9 text-sm" placeholder="Bono fijo neto" /></> : <Input value={montoRaw} onChange={(event) => { const value = parseCOP(event.target.value); setMontoRaw(value ? formatCOP(value) : event.target.value); }} className="h-9 text-sm" placeholder="Neto mensual" />}
          {tipo === "salarial" && <Input value={brutoRaw} onChange={(event) => { const value = parseCOP(event.target.value); setBrutoRaw(value ? formatCOP(value) : event.target.value); }} className="h-9 text-sm" placeholder="Compensación bruta total" />}
          {tipo === "salarial" && contratoTipo !== "prestacion_servicios" && <div className="relative"><Input type="number" min={1} max={100} value={pctPrestacional} onChange={(event) => setPctPrestacional(Number(event.target.value) || 0)} className="h-9 text-sm pr-8" aria-label="Porcentaje prestacional" /><span className="absolute right-3 top-2 text-sm text-[var(--muted-foreground)]">%</span></div>}
          <Input type="date" value={fechaInicio} onChange={(event) => setFechaInicio(event.target.value)} className="h-9 text-sm" />
        </div>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={recurrente} onChange={(event) => setRecurrente(event.target.checked)} /> Mantener como ingreso recurrente</label>
        {tipo === "salarial" && contratoTipo !== "prestacion_servicios" && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={financiaSiguiente} onChange={(event) => setFinanciaSiguiente(event.target.checked)} /> Sugerir el pago para el presupuesto del mes siguiente</label>}
        <div className="flex gap-2"><Button size="sm" onClick={guardar} disabled={loading}><Check size={14} className="mr-1" /> Guardar</Button><Button size="sm" variant="ghost" onClick={cancelar}><X size={14} className="mr-1" /> Cancelar</Button></div>
      </div>
    );
  }

  const etiqueta = fuente.tipo === "salarial" ? CONTRACT_LABEL[fuente.contratoTipo] : fuente.tipo === "bono" ? "Bono no salarial" : "Otro ingreso";
  const tieneComposicion = fuente.tipo === "salarial" && fuente.montoBonoNeto > 0;
  return (
    <div className="flex items-center justify-between py-3 gap-3 group">
      <div className="min-w-0"><p className="text-sm font-medium truncate">{fuente.nombre}</p><div className="flex flex-wrap items-center gap-2 mt-1"><Badge variant={fuente.tipo === "salarial" ? "success" : "outline"}>{etiqueta}</Badge>{fuente.recurrente && <span className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]"><RotateCcw size={11} /> mensual</span>}{tieneComposicion ? <span className="text-xs text-[var(--muted-foreground)]">{formatCOP(fuente.montoSalarialNeto)} salario + {formatCOP(fuente.montoBonoNeto)} bono · {Math.round(fuente.pctPrestacional * 100)}% prestacional</span> : fuente.tipo === "salarial" && <span className="text-xs text-[var(--muted-foreground)]">genera prestaciones</span>}</div></div>
      <div className="flex items-center gap-1 shrink-0"><p className="font-semibold tabular-nums">{formatCOP(fuente.montoMensual)}</p><Button variant="ghost" size="icon" onClick={() => setEditando(true)} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] opacity-0 group-hover:opacity-100 transition-opacity" aria-label="Editar fuente"><Pencil size={14} /></Button><Button variant="ghost" size="icon" onClick={async () => { if (confirm(`¿Archivar ${fuente.nombre}?`)) { await eliminarFuente(fuente.id); router.refresh(); } }} className="text-[var(--muted-foreground)] hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity" aria-label="Archivar fuente"><Trash2 size={15} /></Button></div>
    </div>
  );
}
