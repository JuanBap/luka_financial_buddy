"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { crearCuenta } from "@/server/ahorros";
import { parseCOP, formatCOP } from "@/lib/money";
import { useRouter } from "next/navigation";

const COLORES = ["#10b981", "#38bdf8", "#8b5cf6", "#f59e0b", "#ec4899", "#ef4444", "#14b8a6", "#f97316"];

export function CuentaForm({ categorias }: { categorias: { id: number; nombre: string }[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [saldoRaw, setSaldoRaw] = useState("");
  const [metaRaw, setMetaRaw] = useState("");
  const [color, setColor] = useState(COLORES[0]);
  const [tipo, setTipo] = useState<"liquidez" | "emergencia" | "meta" | "otro">("liquidez");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    await crearCuenta({
      nombre: fd.get("nombre") as string,
      entidad: (fd.get("entidad") as string) || "",
      tasaEa: parseFloat(fd.get("tasaEa") as string) || 0,
      saldo: parseCOP(saldoRaw),
      color,
      tipo,
      metaMonto: parseCOP(metaRaw),
      categoriaPresupuestoId: Number(fd.get("categoriaPresupuestoId")) || null,
      disponibilidadDias: Number(fd.get("disponibilidadDias")) || 0,
    });
    setSaldoRaw("");
    setMetaRaw("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="nombre">Nombre de la cuenta</Label>
        <Input id="nombre" name="nombre" placeholder="Ej: Emergencias" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="tipo">¿Para qué la usas?</Label>
        <Select id="tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
          <option value="liquidez">Liquidez disponible</option>
          <option value="emergencia">Fondo de emergencia</option>
          <option value="meta">Una meta específica</option>
          <option value="otro">Otro propósito</option>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="entidad">Dónde está</Label>
        <Input id="entidad" name="entidad" placeholder="Ej: Lulo Bank" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="tasaEa">Rendimiento (% E.A.)</Label>
        <Input id="tasaEa" name="tasaEa" type="number" step="0.01" min="0" placeholder="Ej: 9.25" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="categoriaPresupuestoId">Sobre que la alimenta</Label>
        <Select id="categoriaPresupuestoId" name="categoriaPresupuestoId" defaultValue="">
          <option value="">Sin vincular todavía</option>
          {categorias.map((categoria) => <option key={categoria.id} value={categoria.id}>{categoria.nombre}</option>)}
        </Select>
        <p className="text-xs text-[var(--muted-foreground)]">Los próximos aportes descontarán automáticamente de este sobre.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="disponibilidadDias">Tiempo para retirar</Label>
        <Select id="disponibilidadDias" name="disponibilidadDias" defaultValue="0">
          <option value="0">Inmediato</option>
          <option value="1">1 día</option>
          <option value="7">Hasta 7 días</option>
          <option value="30">Hasta 30 días</option>
          <option value="90">Más de 30 días</option>
        </Select>
      </div>
      {(tipo === "emergencia" || tipo === "meta") && (
        <div className="space-y-1.5">
          <Label>Meta</Label>
          <Input value={metaRaw} placeholder="Ej: 3.000.000" onChange={(e) => { const v = parseCOP(e.target.value); setMetaRaw(v ? formatCOP(v) : e.target.value); }} />
        </div>
      )}
      <div className="space-y-1.5">
        <Label>Saldo que ya tienes</Label>
        <Input value={saldoRaw} placeholder="Ej: 1.500.000" onChange={(e) => { const v = parseCOP(e.target.value); setSaldoRaw(v ? formatCOP(v) : e.target.value); }} />
        <p className="text-xs text-[var(--muted-foreground)]">Se guardará como saldo inicial trazable; no afectará el presupuesto del mes.</p>
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label>Color</Label>
        <div className="flex flex-wrap gap-2">
          {COLORES.map((c) => (
            <button key={c} type="button" aria-label={`Color ${c}`} onClick={() => setColor(c)} className={`h-7 w-7 rounded-full transition-transform ${color === c ? "scale-110 ring-2 ring-[var(--ring)] ring-offset-2 ring-offset-[var(--card)]" : ""}`} style={{ backgroundColor: c }} />
          ))}
        </div>
      </div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={loading}>{loading ? "Guardando..." : "Crear cuenta"}</Button>
      </div>
    </form>
  );
}
