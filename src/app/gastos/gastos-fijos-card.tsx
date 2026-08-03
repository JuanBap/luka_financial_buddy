"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { formatCOP, parseCOP } from "@/lib/money";
import { actualizarGastoRecurrente, confirmarGastoFijo, deshacerConfirmacionGastoFijo, eliminarGastoRecurrente } from "@/server/gastos";
import { Check, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useGastosPrivacidad } from "./gastos-privacidad";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";

export type GastoFijoVista = {
  id: number;
  pagoId: number;
  titulo: string;
  monto: number;
  categoriaId: number | null;
  diaCobro: number;
  frecuenciaMeses: number;
  fechaInicio: string;
  nota: string | null;
  categoria: string;
  color: string;
  estado: "pendiente" | "pagado";
};

type CategoriaOpcion = { id: number; nombre: string; padreId: number | null };

export function GastosFijosCard({ gastos, categorias }: { gastos: GastoFijoVista[]; categorias: CategoriaOpcion[] }) {
  const router = useRouter();
  const [cargando, setCargando] = useState<number | null>(null);
  const [editando, setEditando] = useState<GastoFijoVista | null>(null);
  const [eliminando, setEliminando] = useState<GastoFijoVista | null>(null);
  const [eliminandoRegla, setEliminandoRegla] = useState(false);
  const { ocultarValores } = useGastosPrivacidad();
  const pendientes = gastos.filter((gasto) => gasto.estado === "pendiente");
  const totalPendiente = pendientes.reduce((suma, gasto) => suma + gasto.monto, 0);
  const padres = categorias.filter((categoria) => !categoria.padreId);
  const hijos = categorias.filter((categoria) => categoria.padreId);

  async function ejecutar(pagoId: number, accion: () => Promise<void>) {
    setCargando(pagoId);
    await accion();
    router.refresh();
    setCargando(null);
  }

  return (
    <>
      <div className="h-full max-h-[420px] space-y-3 overflow-y-auto pr-1">
        {gastos.length === 0 ? <p className="py-5 text-center text-sm text-[var(--muted-foreground)]">No tienes gastos fijos este mes.</p> : <>
          <p className="text-xs text-[var(--muted-foreground)]">{ocultarValores ? "•••••• pendiente" : `${formatCOP(totalPendiente)} pendiente${pendientes.length === 1 ? "" : "s"}`} ya incluido{pendientes.length === 1 ? "" : "s"} en tus salidas del mes.</p>
          <div className="divide-y divide-[var(--border)]">
            {gastos.map((gasto) => <div key={gasto.pagoId} className="flex items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={gasto.estado === "pagado" ? { backgroundColor: "#10b9811f", color: "#059669" } : { backgroundColor: `${gasto.color}1f`, color: gasto.color }}>{gasto.estado === "pagado" ? <Check size={14} /> : <RotateCcw size={13} />}</div>
                <div className="min-w-0"><p className="truncate text-sm font-medium">{gasto.titulo}</p><p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{gasto.categoria} · día {gasto.diaCobro}</p></div>
              </div>
              <div className="flex items-center gap-1.5">
                <p className="mr-1 text-sm font-semibold tabular-nums">{ocultarValores ? "••••••" : formatCOP(gasto.monto)}</p>
                {gasto.estado === "pagado" ? <Button size="sm" variant="outline" className="w-[88px]" disabled={cargando === gasto.pagoId} onClick={() => ejecutar(gasto.pagoId, () => deshacerConfirmacionGastoFijo(gasto.pagoId))}>Deshacer</Button> : <Button size="sm" variant="outline" className="w-[88px]" disabled={cargando === gasto.pagoId} onClick={() => ejecutar(gasto.pagoId, () => confirmarGastoFijo(gasto.pagoId))}>Confirmar</Button>}
                <Button size="icon" variant="ghost" className="h-8 w-8 text-[var(--muted-foreground)] hover:text-orange-500" aria-label={`Editar ${gasto.titulo}`} onClick={() => setEditando(gasto)}><Pencil size={14} /></Button>
                <Button size="icon" variant="ghost" className="h-8 w-8 text-[var(--muted-foreground)] hover:text-red-500" aria-label={`Eliminar ${gasto.titulo}`} onClick={() => setEliminando(gasto)}><Trash2 size={14} /></Button>
              </div>
            </div>)}
          </div>
        </>}
      </div>

      {editando && <EditorGastoFijo gasto={editando} padres={padres} hijos={hijos} onClose={() => setEditando(null)} onGuardar={async (data) => { await actualizarGastoRecurrente(editando.id, data); router.refresh(); setEditando(null); }} />}
      <ConfirmDeleteDialog open={!!eliminando} loading={eliminandoRegla} title="¿Eliminar este gasto fijo?" description={eliminando ? `“${eliminando.titulo}” dejará de programarse en los próximos periodos.` : undefined} onClose={() => setEliminando(null)} onConfirm={async () => { if (!eliminando) return; setEliminandoRegla(true); await eliminarGastoRecurrente(eliminando.id); router.refresh(); setEliminandoRegla(false); setEliminando(null); }} />
    </>
  );
}

function EditorGastoFijo({ gasto, padres, hijos, onClose, onGuardar }: { gasto: GastoFijoVista; padres: CategoriaOpcion[]; hijos: CategoriaOpcion[]; onClose: () => void; onGuardar: (data: { titulo: string; monto: number; categoriaId: number | null; frecuenciaMeses: number; diaCobro: number; fechaInicio: string; nota: string | null }) => Promise<void> }) {
  const [titulo, setTitulo] = useState(gasto.titulo);
  const [montoRaw, setMontoRaw] = useState(formatCOP(gasto.monto));
  const [categoriaId, setCategoriaId] = useState(gasto.categoriaId ? String(gasto.categoriaId) : "");
  const [diaCobro, setDiaCobro] = useState(String(gasto.diaCobro));
  const [frecuenciaMeses, setFrecuenciaMeses] = useState(String(gasto.frecuenciaMeses));
  const [fechaInicio, setFechaInicio] = useState(gasto.fechaInicio);
  const [nota, setNota] = useState(gasto.nota ?? "");
  const [guardando, setGuardando] = useState(false);

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="editar-gasto-fijo-title"><form onSubmit={async (event) => { event.preventDefault(); setGuardando(true); await onGuardar({ titulo, monto: parseCOP(montoRaw), categoriaId: categoriaId ? Number(categoriaId) : null, frecuenciaMeses: Number(frecuenciaMeses), diaCobro: Number(diaCobro), fechaInicio, nota: nota || null }); setGuardando(false); }} className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl"><div className="flex items-start justify-between gap-4"><div><h2 id="editar-gasto-fijo-title" className="text-lg font-semibold">Editar gasto fijo</h2><p className="mt-1 text-sm text-[var(--muted-foreground)]">Los cambios aplican a los próximos cobros.</p></div><Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Cerrar"><X size={17} /></Button></div><div className="mt-5 space-y-4"><div className="space-y-1.5"><Label htmlFor="editarTitulo">Título</Label><Input id="editarTitulo" value={titulo} onChange={(event) => setTitulo(event.target.value)} required /></div><div className="space-y-1.5"><Label htmlFor="editarMonto">Monto esperado</Label><Input id="editarMonto" value={montoRaw} onChange={(event) => { const monto = parseCOP(event.target.value); setMontoRaw(monto ? formatCOP(monto) : event.target.value); }} required /></div><div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="editarCategoria">Categoría</Label><Select id="editarCategoria" value={categoriaId} onChange={(event) => setCategoriaId(event.target.value)}><option value="">Sin categoría</option>{padres.map((padre) => <optgroup key={padre.id} label={padre.nombre}><option value={padre.id}>{padre.nombre}</option>{hijos.filter((hijo) => hijo.padreId === padre.id).map((hijo) => <option key={hijo.id} value={hijo.id}>&nbsp;&nbsp;{hijo.nombre}</option>)}</optgroup>)}</Select></div><div className="space-y-1.5"><Label htmlFor="editarDia">Día de cobro</Label><Input id="editarDia" type="number" min={1} max={31} value={diaCobro} onChange={(event) => setDiaCobro(event.target.value)} required /></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="editarFrecuencia">Se repite cada</Label><Select id="editarFrecuencia" value={frecuenciaMeses} onChange={(event) => setFrecuenciaMeses(event.target.value)}><option value="1">Mes</option><option value="2">2 meses</option><option value="3">3 meses</option><option value="12">Año</option></Select></div><div className="space-y-1.5"><Label htmlFor="editarInicio">Empieza</Label><Input id="editarInicio" type="date" value={fechaInicio} onChange={(event) => setFechaInicio(event.target.value)} required /></div></div><div className="space-y-1.5"><Label htmlFor="editarNota">Nota (opcional)</Label><Input id="editarNota" value={nota} onChange={(event) => setNota(event.target.value)} /></div></div><div className="mt-6 flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={guardando}>{guardando ? "Guardando..." : "Guardar cambios"}</Button></div></form></div>;
}
