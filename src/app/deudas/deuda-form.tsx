"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { crearDeuda } from "@/server/deudas";
import { parseCOP, formatCOP } from "@/lib/money";
import { useRouter } from "next/navigation";

export function DeudaForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [saldoRaw, setSaldoRaw] = useState("");
  const [originalRaw, setOriginalRaw] = useState("");
  const [cuotaRaw, setCuotaRaw] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const saldo = parseCOP(saldoRaw);
    await crearDeuda({
      nombre: fd.get("nombre") as string,
      montoOriginal: parseCOP(originalRaw) || saldo,
      saldoActual: saldo,
      tasaValor: parseFloat(fd.get("tasaValor") as string),
      tasaTipo: fd.get("tasaTipo") as "EA" | "MV" | "NAMV",
      cuotaMinima: parseCOP(cuotaRaw),
      diaPago: parseInt(fd.get("diaPago") as string) || 1,
    });
    setSaldoRaw(""); setOriginalRaw(""); setCuotaRaw("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="nombre">Nombre de la deuda</Label>
        <Input id="nombre" name="nombre" placeholder="Ej: Tarjeta Visa, Crédito de consumo" required />
      </div>

      <div className="space-y-1.5">
        <Label>Saldo actual</Label>
        <Input
          placeholder="Ej: 5.000.000"
          value={saldoRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setSaldoRaw(v ? formatCOP(v) : e.target.value);
          }}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label>Monto original</Label>
        <Input
          placeholder="Igual al saldo si no hay pagos previos"
          value={originalRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setOriginalRaw(v ? formatCOP(v) : e.target.value);
          }}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tasaValor">Tasa de interés (%)</Label>
        <Input id="tasaValor" name="tasaValor" type="number" step="0.01" placeholder="Ej: 24 (si es 24% E.A.)" required />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tasaTipo">Tipo de tasa</Label>
        <Select id="tasaTipo" name="tasaTipo" defaultValue="EA">
          <option value="EA">E.A. (Efectiva anual)</option>
          <option value="MV">M.V. (Mensual vencida)</option>
          <option value="NAMV">N.A.M.V. (Nominal anual mes vencido)</option>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>Cuota mínima mensual</Label>
        <Input
          placeholder="Ej: 350.000"
          value={cuotaRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setCuotaRaw(v ? formatCOP(v) : e.target.value);
          }}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="diaPago">Día de pago del mes</Label>
        <Input id="diaPago" name="diaPago" type="number" min={1} max={31} placeholder="Ej: 5" />
      </div>

      <div className="md:col-span-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Guardando..." : "Registrar deuda"}
        </Button>
      </div>
    </form>
  );
}
