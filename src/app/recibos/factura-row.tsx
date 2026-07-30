"use client";
import { useState } from "react";
import { Factura, Categoria } from "@/db/schema";
import { formatCOP, parseCOP } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { archivarFactura, actualizarFactura } from "@/server/facturas";
import { labelFrecuencia } from "@/lib/facturas";
import { Trash2, Pencil, Users, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";

const FRECUENCIAS = [
  { value: 1, label: "Mensual" },
  { value: 2, label: "Bimestral (cada 2 meses)" },
  { value: 3, label: "Trimestral (cada 3 meses)" },
  { value: 6, label: "Semestral" },
  { value: 12, label: "Anual" },
];

export function FacturaRow({ factura, categorias }: { factura: Factura; categorias?: Categoria[] }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [loading, setLoading] = useState(false);

  const [nombre, setNombre] = useState(factura.nombre);
  const [categoriaId, setCategoriaId] = useState(factura.categoriaId ? String(factura.categoriaId) : "");
  const [frecuenciaMeses, setFrecuenciaMeses] = useState(String(factura.frecuenciaMeses));
  const [mesReferencia, setMesReferencia] = useState(factura.mesReferencia);
  const [diaVencimiento, setDiaVencimiento] = useState(String(factura.diaVencimiento));
  const [montoRaw, setMontoRaw] = useState(formatCOP(factura.montoEstimado));
  const [compartida, setCompartida] = useState(factura.compartida);
  const [pctMiParte, setPctMiParte] = useState(factura.pctMiParte);

  const padres = (categorias ?? []).filter((c) => !c.padreId);
  const hijos = (categorias ?? []).filter((c) => c.padreId);

  async function guardar() {
    setLoading(true);
    await actualizarFactura(factura.id, {
      nombre,
      categoriaId: categoriaId ? parseInt(categoriaId) : null,
      frecuenciaMeses: parseInt(frecuenciaMeses),
      mesReferencia,
      diaVencimiento: parseInt(diaVencimiento) || 1,
      montoEstimado: parseCOP(montoRaw),
      compartida,
      pctMiParte: compartida ? pctMiParte : 100,
    });
    router.refresh();
    setLoading(false);
    setEditando(false);
  }

  function cancelar() {
    setNombre(factura.nombre);
    setCategoriaId(factura.categoriaId ? String(factura.categoriaId) : "");
    setFrecuenciaMeses(String(factura.frecuenciaMeses));
    setMesReferencia(factura.mesReferencia);
    setDiaVencimiento(String(factura.diaVencimiento));
    setMontoRaw(formatCOP(factura.montoEstimado));
    setCompartida(factura.compartida);
    setPctMiParte(factura.pctMiParte);
    setEditando(false);
  }

  if (editando) {
    return (
      <div className="py-3 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div className="space-y-1 md:col-span-2">
            <Label className="text-xs">Nombre</Label>
            <Input value={nombre} onChange={(e) => setNombre(e.target.value)} className="h-9 text-sm" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Categoría</Label>
            <Select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} className="h-9 text-sm">
              <option value="">Sin categoría</option>
              {padres.map((p) => (
                <optgroup key={p.id} label={p.nombre}>
                  <option value={p.id}>{p.nombre}</option>
                  {hijos.filter((h) => h.padreId === p.id).map((h) => (
                    <option key={h.id} value={h.id}>&nbsp;&nbsp;{h.nombre}</option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Frecuencia</Label>
            <Select value={frecuenciaMeses} onChange={(e) => setFrecuenciaMeses(e.target.value)} className="h-9 text-sm">
              {FRECUENCIAS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Último mes que facturó</Label>
            <Input type="month" value={mesReferencia} onChange={(e) => setMesReferencia(e.target.value)} className="h-9 text-sm" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Día de vencimiento</Label>
            <Input type="number" min={1} max={31} value={diaVencimiento} onChange={(e) => setDiaVencimiento(e.target.value)} className="h-9 text-sm" />
          </div>
          <div className="space-y-1 md:col-span-2">
            <Label className="text-xs">Monto total estimado</Label>
            <Input
              value={montoRaw}
              onChange={(e) => {
                const v = parseCOP(e.target.value);
                setMontoRaw(v ? formatCOP(v) : e.target.value);
              }}
              className="h-9 text-sm"
            />
          </div>
          <div className="md:col-span-2 flex items-center gap-2">
            <input
              type="checkbox"
              id={`compartida-${factura.id}`}
              checked={compartida}
              onChange={(e) => setCompartida(e.target.checked)}
              className="rounded"
            />
            <Label htmlFor={`compartida-${factura.id}`} className="text-xs">Es compartida</Label>
          </div>
          {compartida && (
            <div className="md:col-span-2 flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={pctMiParte}
                onChange={(e) => setPctMiParte(Number(e.target.value))}
                className="flex-1 accent-amber-500"
              />
              <span className="text-sm font-medium tabular-nums w-12 text-right">{pctMiParte}%</span>
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={guardar} disabled={loading}>
            <Check size={14} className="mr-1" /> Guardar
          </Button>
          <Button size="sm" variant="ghost" onClick={cancelar}>
            <X size={14} className="mr-1" /> Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between py-3 group">
      <div className="min-w-0">
        <p className="text-sm font-medium">{factura.nombre}</p>
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <Badge variant="outline">{labelFrecuencia(factura.frecuenciaMeses)}</Badge>
          {factura.compartida && (
            <Badge variant="outline" className="flex items-center gap-1">
              <Users size={11} /> tu parte: {factura.pctMiParte}%
            </Badge>
          )}
          <span className="text-xs text-[var(--muted-foreground)]">vence día {factura.diaVencimiento}</span>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <p className="text-sm font-semibold tabular-nums">{formatCOP(factura.montoEstimado)}</p>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setEditando(true)}
          className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Editar recibo"
        >
          <Pencil size={14} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={async () => {
            if (confirm(`¿Archivar el recibo ${factura.nombre}?`)) {
              await archivarFactura(factura.id);
              router.refresh();
            }
          }}
          className="text-[var(--muted-foreground)] hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Archivar recibo"
        >
          <Trash2 size={15} />
        </Button>
      </div>
    </div>
  );
}
