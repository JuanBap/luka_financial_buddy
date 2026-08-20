"use client";

import { useState } from "react";
import type { CuentaAhorro } from "@/db/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { DashboardValor } from "@/app/dashboard-privacidad";
import { formatCOP, parseCOP } from "@/lib/money";
import { archivarCuenta, actualizarCuenta } from "@/server/ahorros";
import { ArrowRightLeft, Check, Landmark, Pencil, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { MovimientoCuentaForm } from "./movimiento-cuenta-form";

type UltimoMovimiento = { fecha: string; tipo: string; monto: number; nota: string | null } | null;
type Categoria = { id: number; nombre: string };
const TIPO_LABEL = { liquidez: "Liquidez", emergencia: "Emergencia", meta: "Meta", otro: "Otro" } as const;
const COLORES = ["#10b981", "#38bdf8", "#8b5cf6", "#f59e0b", "#ec4899", "#ef4444", "#14b8a6", "#f97316"];

function accesoLabel(dias: number) {
  if (dias === 0) return "Disponible de inmediato";
  if (dias === 1) return "Disponible en 1 día";
  if (dias <= 30) return `Disponible hasta en ${dias} días`;
  return "Dinero de largo plazo";
}

export function CuentaCard({ cuenta, cuentas, categorias, ultimoMovimiento }: { cuenta: CuentaAhorro; cuentas: CuentaAhorro[]; categorias: Categoria[]; ultimoMovimiento: UltimoMovimiento }) {
  const router = useRouter();
  const [moviendo, setMoviendo] = useState(false);
  const [editando, setEditando] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [nombre, setNombre] = useState(cuenta.nombre);
  const [entidad, setEntidad] = useState(cuenta.entidad);
  const [tasaEa, setTasaEa] = useState(String(cuenta.tasaEa));
  const [tipo, setTipo] = useState(cuenta.tipo);
  const [metaRaw, setMetaRaw] = useState(cuenta.metaMonto ? formatCOP(cuenta.metaMonto) : "");
  const [categoriaId, setCategoriaId] = useState(cuenta.categoriaPresupuestoId ? String(cuenta.categoriaPresupuestoId) : "");
  const [disponibilidadDias, setDisponibilidadDias] = useState(String(cuenta.disponibilidadDias));
  const [color, setColor] = useState(cuenta.color);
  const progreso = cuenta.metaMonto > 0 ? Math.min(100, Math.round((cuenta.saldo / cuenta.metaMonto) * 100)) : 0;

  async function guardarEdicion() {
    setLoadingEdit(true);
    await actualizarCuenta(cuenta.id, {
      nombre,
      entidad,
      tasaEa: parseFloat(tasaEa) || 0,
      color,
      tipo,
      metaMonto: parseCOP(metaRaw),
      categoriaPresupuestoId: Number(categoriaId) || null,
      disponibilidadDias: Number(disponibilidadDias) || 0,
    });
    router.refresh();
    setLoadingEdit(false);
    setEditando(false);
  }

  if (editando) {
    return (
      <Card className="overflow-hidden">
        <div className="h-1" style={{ backgroundColor: color }} />
        <CardContent className="space-y-4 pt-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2"><Label>Nombre</Label><Input value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Entidad</Label><Input value={entidad} onChange={(e) => setEntidad(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Tasa E.A. (%)</Label><Input type="number" step="0.01" value={tasaEa} onChange={(e) => setTasaEa(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Propósito</Label><Select value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}><option value="liquidez">Liquidez</option><option value="emergencia">Emergencia</option><option value="meta">Meta</option><option value="otro">Otro</option></Select></div>
            <div className="space-y-1.5"><Label>Sobre vinculado</Label><Select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}><option value="">Sin vincular</option>{categorias.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}</Select></div>
            <div className="space-y-1.5"><Label>Tiempo para retirar</Label><Select value={disponibilidadDias} onChange={(e) => setDisponibilidadDias(e.target.value)}><option value="0">Inmediato</option><option value="1">1 día</option><option value="7">Hasta 7 días</option><option value="30">Hasta 30 días</option><option value="90">Más de 30 días</option></Select></div>
            {(tipo === "emergencia" || tipo === "meta") && <div className="space-y-1.5"><Label>Meta</Label><Input value={metaRaw} onChange={(e) => { const v = parseCOP(e.target.value); setMetaRaw(v ? formatCOP(v) : e.target.value); }} /></div>}
          </div>
          <div className="space-y-1.5"><Label>Color</Label><div className="flex flex-wrap gap-2">{COLORES.map((item) => <button key={item} type="button" aria-label={`Color ${item}`} onClick={() => setColor(item)} className={`h-7 w-7 rounded-full ${color === item ? "ring-2 ring-[var(--ring)] ring-offset-2 ring-offset-[var(--card)]" : ""}`} style={{ backgroundColor: item }} />)}</div></div>
          <p className="rounded-lg bg-[var(--muted)] p-3 text-xs text-[var(--muted-foreground)]">El saldo no se edita aquí. Usa <strong>Conciliar</strong> para que cualquier diferencia quede en el historial.</p>
          <div className="flex justify-end gap-2"><Button variant="ghost" size="sm" onClick={() => setEditando(false)}><X size={14} className="mr-1" />Cancelar</Button><Button size="sm" onClick={guardarEdicion} disabled={loadingEdit}><Check size={14} className="mr-1" />{loadingEdit ? "Guardando..." : "Guardar"}</Button></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="h-1" style={{ backgroundColor: cuenta.color }} />
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${cuenta.color}1f` }}><Landmark size={18} style={{ color: cuenta.color }} /></div>
            <div className="min-w-0"><p className="truncate font-semibold">{cuenta.nombre}</p><p className="truncate text-xs text-[var(--muted-foreground)]">{cuenta.entidad || "Entidad no indicada"}</p></div>
          </div>
          <Badge variant="outline" className="shrink-0">{TIPO_LABEL[cuenta.tipo]}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <DashboardValor className="text-2xl font-bold tabular-nums">{formatCOP(cuenta.saldo)}</DashboardValor>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted-foreground)]"><span>{cuenta.tasaEa}% E.A.</span><span>{accesoLabel(cuenta.disponibilidadDias)}</span></div>
        </div>
        {cuenta.metaMonto > 0 && (
          <div className="space-y-1.5"><div className="flex justify-between text-xs"><span className="text-[var(--muted-foreground)]">Avance de la meta</span><span className="font-medium">{progreso}%</span></div><div className="h-2 overflow-hidden rounded-full bg-[var(--muted)]"><div className="h-full rounded-full" style={{ width: `${progreso}%`, backgroundColor: cuenta.color }} /></div><p className="text-xs text-[var(--muted-foreground)]"><DashboardValor>{formatCOP(Math.max(0, cuenta.metaMonto - cuenta.saldo))}</DashboardValor> para completar</p></div>
        )}
        <div className="rounded-lg bg-[var(--muted)]/55 px-3 py-2.5 text-xs">
          <p className="font-medium">Último movimiento</p>
          {ultimoMovimiento ? <p className="mt-0.5 text-[var(--muted-foreground)]">{ultimoMovimiento.fecha} · <DashboardValor>{formatCOP(ultimoMovimiento.monto)}</DashboardValor>{ultimoMovimiento.nota ? ` · ${ultimoMovimiento.nota}` : ""}</p> : <p className="mt-0.5 text-[var(--muted-foreground)]">Todavía no hay movimientos</p>}
        </div>
        {moviendo ? <MovimientoCuentaForm cuenta={cuenta} cuentas={cuentas} onClose={() => setMoviendo(false)} /> : (
          <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
            <Button size="sm" onClick={() => setMoviendo(true)}><ArrowRightLeft size={14} className="mr-1.5" />Mover dinero</Button>
            <div className="flex"><Button variant="ghost" size="icon" className="h-8 w-8 text-[var(--muted-foreground)]" onClick={() => setEditando(true)} aria-label="Editar cuenta"><Pencil size={14} /></Button><Button variant="ghost" size="icon" className="h-8 w-8 text-[var(--muted-foreground)] hover:text-red-500" aria-label="Archivar cuenta" onClick={async () => { if (confirm(`¿Archivar ${cuenta.nombre}? El historial se conservará.`)) { await archivarCuenta(cuenta.id); router.refresh(); } }}><Trash2 size={14} /></Button></div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
