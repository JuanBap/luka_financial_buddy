"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { crearMovimiento } from "@/server/gastos";
import { parseCOP, formatCOP, hoyISO } from "@/lib/money";
import { Wallet } from "lucide-react";
import { useRouter } from "next/navigation";

export function PagoRecibidoForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [netoRaw, setNetoRaw] = useState("");
  const [descontadoRaw, setDescontadoRaw] = useState("");

  const neto = parseCOP(netoRaw);
  const descontado = parseCOP(descontadoRaw);
  const bruto = neto + descontado;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (neto <= 0) return;
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const notaManual = (fd.get("nota") as string) || "";
    const partes = ["Pago recibido (neto)"];
    if (descontado > 0) partes.push(`descontado ${formatCOP(descontado)}`);
    if (notaManual) partes.push(notaManual);

    await crearMovimiento({
      fecha: fd.get("fecha") as string,
      tipo: "ingreso",
      monto: neto,
      nota: partes.join(" · "),
    });
    setNetoRaw("");
    setDescontadoRaw("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="neto">Monto neto que te llegó (libre)</Label>
          <Input
            id="neto"
            placeholder="Ej: 4.100.000"
            value={netoRaw}
            onChange={(e) => {
              const v = parseCOP(e.target.value);
              setNetoRaw(v ? formatCOP(v) : e.target.value);
            }}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fecha">Fecha en que te llegó</Label>
          <Input id="fecha" name="fecha" type="date" defaultValue={hoyISO()} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="descontado">Lo que ya te descontaron (opcional)</Label>
          <Input
            id="descontado"
            placeholder="Ej: 400.000 — salud y pensión"
            value={descontadoRaw}
            onChange={(e) => {
              const v = parseCOP(e.target.value);
              setDescontadoRaw(v ? formatCOP(v) : e.target.value);
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="nota">Nota (opcional)</Label>
          <Input id="nota" name="nota" placeholder="Ej: mes parcial, trabajé desde el 6" />
        </div>
      </div>

      {descontado > 0 && (
        <p className="text-xs text-[var(--muted-foreground)]">
          Bruto aproximado antes de descuentos: <strong>{formatCOP(bruto)}</strong> — solo se
          registra el neto (<strong>{formatCOP(neto)}</strong>) como tu ingreso disponible.
        </p>
      )}

      <Button type="submit" disabled={loading || neto <= 0}>
        <Wallet size={15} className="mr-1.5" />
        {loading ? "Guardando..." : "Registrar pago recibido"}
      </Button>
    </form>
  );
}
