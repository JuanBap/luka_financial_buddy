"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { crearMovimiento } from "@/server/gastos";
import { parseCOP, formatCOP, hoyISO } from "@/lib/money";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";

export function ExtraForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [montoRaw, setMontoRaw] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const monto = parseCOP(montoRaw);
    if (monto <= 0) return;
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    await crearMovimiento({
      fecha: (fd.get("fecha") as string) || hoyISO(),
      tipo: "ingreso",
      monto,
      nota: (fd.get("nota") as string) || "Ingreso extra",
    });
    setMontoRaw("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2.5">
      <div className="flex-1 min-w-[130px]">
        <Input
          placeholder="$ 0"
          className="tabular-nums font-medium"
          value={montoRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setMontoRaw(v ? formatCOP(v) : e.target.value);
          }}
          required
          aria-label="Monto del ingreso extra"
        />
      </div>
      <div className="flex-[2] min-w-[180px]">
        <Input name="nota" placeholder="¿De dónde salió? Ej: regalo de cumpleaños" aria-label="Descripción" />
      </div>
      <div className="w-[150px]">
        <Input name="fecha" type="date" defaultValue={hoyISO()} aria-label="Fecha" />
      </div>
      <Button type="submit" disabled={loading}>
        <Plus size={15} className="mr-1" />
        {loading ? "..." : "Agregar"}
      </Button>
    </form>
  );
}
