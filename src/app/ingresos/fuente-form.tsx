"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { crearFuente } from "@/server/ingresos";
import { parseCOP, formatCOP, hoyISO } from "@/lib/money";
import { useRouter } from "next/navigation";

export function FuenteForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [montoRaw, setMontoRaw] = useState("");
  const [tipo, setTipo] = useState<"salarial" | "bono" | "otro">("salarial");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    await crearFuente({
      nombre: fd.get("nombre") as string,
      tipo,
      montoMensual: parseCOP(montoRaw),
      incluyeEnIbc: fd.get("incluyeEnIbc") === "on",
      fechaInicio: fd.get("fechaInicio") as string,
    });
    setMontoRaw("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="nombre">Nombre</Label>
        <Input id="nombre" name="nombre" placeholder="Ej: Salario base" required />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tipo">Tipo</Label>
        <Select
          id="tipo"
          name="tipo"
          value={tipo}
          onChange={(e) => setTipo(e.target.value as typeof tipo)}
        >
          <option value="salarial">Salarial (genera prestaciones)</option>
          <option value="bono">Bono no salarial</option>
          <option value="otro">Otro ingreso</option>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="monto">Monto mensual</Label>
        <Input
          id="monto"
          name="monto"
          placeholder="Ej: 3.000.000"
          value={montoRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setMontoRaw(v ? formatCOP(v) : e.target.value);
          }}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="fechaInicio">Fecha de inicio</Label>
        <Input
          id="fechaInicio"
          name="fechaInicio"
          type="date"
          defaultValue={hoyISO()}
          required
        />
      </div>

      {tipo === "bono" && (
        <div className="md:col-span-2 flex items-center gap-2">
          <input type="checkbox" id="incluyeEnIbc" name="incluyeEnIbc" className="rounded" />
          <Label htmlFor="incluyeEnIbc">Incluir en base IBC para planilla (poco común en bonos)</Label>
        </div>
      )}

      <div className="md:col-span-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Guardando..." : "Agregar fuente"}
        </Button>
      </div>
    </form>
  );
}
