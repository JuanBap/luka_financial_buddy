"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { crearCuenta } from "@/server/ahorros";
import { parseCOP, formatCOP } from "@/lib/money";
import { useRouter } from "next/navigation";

const COLORES = ["#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#ec4899", "#ef4444", "#14b8a6", "#f97316"];

export function CuentaForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [saldoRaw, setSaldoRaw] = useState("");
  const [color, setColor] = useState(COLORES[0]);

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
    });
    setSaldoRaw("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="nombre">Nombre</Label>
        <Input id="nombre" name="nombre" placeholder="Ej: Nu, Bolsillo emergencias" required />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="entidad">Entidad (opcional)</Label>
        <Input id="entidad" name="entidad" placeholder="Ej: Nu Colombia, Bancolombia" />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tasaEa">Tasa de rendimiento (% E.A.)</Label>
        <Input id="tasaEa" name="tasaEa" type="number" step="0.01" min="0" placeholder="Ej: 13" />
      </div>

      <div className="space-y-1.5">
        <Label>Saldo actual</Label>
        <Input
          placeholder="Ej: 1.500.000"
          value={saldoRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setSaldoRaw(v ? formatCOP(v) : e.target.value);
          }}
        />
      </div>

      <div className="md:col-span-2 space-y-1.5">
        <Label>Color</Label>
        <div className="flex gap-2">
          {COLORES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Color ${c}`}
              onClick={() => setColor(c)}
              className={`w-7 h-7 rounded-full transition-transform ${
                color === c ? "scale-110 ring-2 ring-offset-2 ring-[var(--ring)] ring-offset-[var(--card)]" : ""
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>

      <div className="md:col-span-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Guardando..." : "Agregar cuenta"}
        </Button>
      </div>
    </form>
  );
}
