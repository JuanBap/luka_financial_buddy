"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { crearCompraUsd } from "@/server/inversiones";
import { getTRMActual } from "@/server/cotizaciones";
import { hoyISO } from "@/lib/money";
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";

export function CompraUsdForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [buscandoTrm, setBuscandoTrm] = useState(false);
  const [trm, setTrm] = useState("");

  async function usarTrmDeHoy() {
    setBuscandoTrm(true);
    const valor = await getTRMActual();
    if (valor) setTrm(String(valor));
    setBuscandoTrm(false);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    await crearCompraUsd({
      fecha: fd.get("fecha") as string,
      cantidadUsd: parseFloat(fd.get("cantidadUsd") as string),
      trmCompra: parseFloat(trm),
      nota: (fd.get("nota") as string) || null,
    });
    setTrm("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="cantidadUsd">Cantidad de USD</Label>
        <Input id="cantidadUsd" name="cantidadUsd" type="number" step="0.01" min="0" placeholder="Ej: 500" required />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="fecha">Fecha de compra</Label>
        <Input id="fecha" name="fecha" type="date" defaultValue={hoyISO()} required />
      </div>

      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="trm">TRM a la que compraste (COP por USD)</Label>
        <div className="flex gap-2">
          <Input
            id="trm"
            value={trm}
            onChange={(e) => setTrm(e.target.value)}
            type="number"
            step="0.01"
            min="0"
            placeholder="Ej: 4050.50"
            required
          />
          <Button type="button" variant="outline" onClick={usarTrmDeHoy} disabled={buscandoTrm} className="shrink-0">
            <RefreshCw size={14} className={`mr-1.5 ${buscandoTrm ? "animate-spin" : ""}`} />
            TRM de hoy
          </Button>
        </div>
      </div>

      <div className="md:col-span-2 space-y-1.5">
        <Label htmlFor="nota">Nota (opcional)</Label>
        <Input id="nota" name="nota" placeholder="Ej: compra en Nu, transferencia desde banco" />
      </div>

      <div className="md:col-span-2">
        <Button type="submit" disabled={loading || !trm}>
          {loading ? "Guardando..." : "Registrar compra"}
        </Button>
      </div>
    </form>
  );
}
