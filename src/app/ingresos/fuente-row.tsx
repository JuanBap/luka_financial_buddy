"use client";
import { useState } from "react";
import { FuenteIngreso } from "@/db/schema";
import { formatCOP, parseCOP } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { eliminarFuente, actualizarFuente } from "@/server/ingresos";
import { Trash2, Pencil, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";

const TIPO_LABELS = {
  salarial: { label: "Salarial", variant: "success" as const },
  bono: { label: "Bono no salarial", variant: "outline" as const },
  otro: { label: "Otro", variant: "outline" as const },
};

export function FuenteRow({ fuente }: { fuente: FuenteIngreso }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [loading, setLoading] = useState(false);
  const [nombre, setNombre] = useState(fuente.nombre);
  const [tipo, setTipo] = useState(fuente.tipo);
  const [montoRaw, setMontoRaw] = useState(formatCOP(fuente.montoMensual));
  const [fechaInicio, setFechaInicio] = useState(fuente.fechaInicio);
  const { label, variant } = TIPO_LABELS[fuente.tipo];

  async function guardar() {
    setLoading(true);
    await actualizarFuente(fuente.id, {
      nombre,
      tipo,
      montoMensual: parseCOP(montoRaw),
      fechaInicio,
    });
    router.refresh();
    setLoading(false);
    setEditando(false);
  }

  function cancelar() {
    setNombre(fuente.nombre);
    setTipo(fuente.tipo);
    setMontoRaw(formatCOP(fuente.montoMensual));
    setFechaInicio(fuente.fechaInicio);
    setEditando(false);
  }

  if (editando) {
    return (
      <div className="py-3 space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre" className="h-9 text-sm" />
          <Select value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} className="h-9 text-sm">
            <option value="salarial">Salarial (genera prestaciones)</option>
            <option value="bono">Bono no salarial</option>
            <option value="otro">Otro ingreso</option>
          </Select>
          <Input
            value={montoRaw}
            onChange={(e) => {
              const v = parseCOP(e.target.value);
              setMontoRaw(v ? formatCOP(v) : e.target.value);
            }}
            className="h-9 text-sm"
            placeholder="Monto mensual"
          />
          <Input
            type="date"
            value={fechaInicio}
            onChange={(e) => setFechaInicio(e.target.value)}
            className="h-9 text-sm"
          />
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
      <div className="flex items-center gap-3">
        <div>
          <p className="text-sm font-medium">{fuente.nombre}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <Badge variant={variant}>{label}</Badge>
            {fuente.tipo === "salarial" && (
              <span className="text-xs text-[var(--muted-foreground)]">genera prestaciones</span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <p className="font-semibold">{formatCOP(fuente.montoMensual)}</p>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setEditando(true)}
          className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Editar fuente"
        >
          <Pencil size={14} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={async () => {
            await eliminarFuente(fuente.id);
            router.refresh();
          }}
          className="text-[var(--muted-foreground)] hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Eliminar fuente"
        >
          <Trash2 size={15} />
        </Button>
      </div>
    </div>
  );
}
