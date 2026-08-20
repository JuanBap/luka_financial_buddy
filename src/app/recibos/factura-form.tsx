"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { crearFactura } from "@/server/facturas";
import { parseCOP, formatCOP } from "@/lib/money";
import { Categoria } from "@/db/schema";
import { useRouter } from "next/navigation";

const FRECUENCIAS = [
  { value: 1, label: "Mensual" },
  { value: 2, label: "Bimestral (cada 2 meses)" },
  { value: 3, label: "Trimestral (cada 3 meses)" },
  { value: 6, label: "Semestral" },
  { value: 12, label: "Anual" },
];

function mesActualInput(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function FacturaForm({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [montoRaw, setMontoRaw] = useState("");
  const [compartida, setCompartida] = useState(false);
  const [pctMiParte, setPctMiParte] = useState(50);

  const padres = categorias.filter((c) => !c.padreId);
  const hijos = categorias.filter((c) => c.padreId);
  const montoTotal = parseCOP(montoRaw);
  const miParte = compartida ? Math.round(montoTotal * (pctMiParte / 100)) : montoTotal;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const catVal = fd.get("categoriaId") as string;
    await crearFactura({
      nombre: fd.get("nombre") as string,
      categoriaId: catVal ? parseInt(catVal) : null,
      frecuenciaMeses: parseInt(fd.get("frecuenciaMeses") as string),
      mesReferencia: fd.get("mesReferencia") as string,
      diaVencimiento: parseInt(fd.get("diaVencimiento") as string) || 1,
      montoEstimado: montoTotal,
      compartida,
      pctMiParte: compartida ? pctMiParte : 100,
    });
    setMontoRaw("");
    setCompartida(false);
    setPctMiParte(50);
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="nombre">Nombre</Label>
        <Input id="nombre" name="nombre" placeholder="Ej: Luz, Agua, Internet" required />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="categoriaId">Categoría</Label>
        <Select id="categoriaId" name="categoriaId">
          <option value="">Sin categoría</option>
          {padres.map((p) => (
            <optgroup key={p.id} label={p.nombre}>
              <option value={p.id}>{p.nombre}</option>
              {hijos.filter((h) => h.padreId === p.id).map((h) => (
                <option key={h.id} value={h.id}>
                  &nbsp;&nbsp;{h.nombre}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="frecuenciaMeses">Frecuencia de facturación</Label>
        <Select id="frecuenciaMeses" name="frecuenciaMeses" defaultValue="1">
          {FRECUENCIAS.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="mesReferencia">Último mes que facturó (o factura)</Label>
        <Input id="mesReferencia" name="mesReferencia" type="month" defaultValue={mesActualInput()} required />
        <p className="text-[11px] text-[var(--muted-foreground)]">
          Ej: si el agua llegó en julio y es bimestral, vuelve a llegar en septiembre
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="diaVencimiento">Día de vencimiento</Label>
        <Input id="diaVencimiento" name="diaVencimiento" type="number" min={1} max={31} placeholder="Ej: 15" required />
      </div>

      <div className="space-y-1.5">
        <Label>Monto total estimado</Label>
        <Input
          placeholder="Ej: 120.000"
          value={montoRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setMontoRaw(v ? formatCOP(v) : e.target.value);
          }}
          required
        />
      </div>

      <div className="md:col-span-2 flex items-center gap-2">
        <input
          type="checkbox"
          id="compartida"
          checked={compartida}
          onChange={(e) => setCompartida(e.target.checked)}
          className="rounded"
        />
        <Label htmlFor="compartida">Es compartida (ej: ayudas a pagarla con tu hermano)</Label>
      </div>

      {compartida && (
        <div className="md:col-span-2 flex items-center gap-3 rounded-lg border border-[var(--border)] p-3">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="pctMiParte">Tu porcentaje del total</Label>
            <input
              id="pctMiParte"
              type="range"
              min={0}
              max={100}
              step={5}
              value={pctMiParte}
              onChange={(e) => setPctMiParte(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>
          <div className="text-right shrink-0">
            <p className="text-lg font-bold tabular-nums">{pctMiParte}%</p>
            <p className="text-xs text-[var(--muted-foreground)]">tu parte: {formatCOP(miParte)}</p>
          </div>
        </div>
      )}

      <div className="md:col-span-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Guardando..." : "Agregar recibo"}
        </Button>
      </div>
    </form>
  );
}
