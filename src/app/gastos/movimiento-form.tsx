"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { crearMovimiento } from "@/server/gastos";
import { parseCOP, formatCOP, hoyISO } from "@/lib/money";
import { Categoria } from "@/db/schema";
import { useRouter } from "next/navigation";

export function MovimientoForm({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [montoRaw, setMontoRaw] = useState("");
  const [tipo, setTipo] = useState<"gasto" | "ingreso">("gasto");

  const padres = categorias.filter((c) => !c.padreId);
  const hijos = categorias.filter((c) => c.padreId);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const catVal = fd.get("categoriaId") as string;
    await crearMovimiento({
      fecha: fd.get("fecha") as string,
      tipo,
      monto: parseCOP(montoRaw),
      categoriaId: catVal ? parseInt(catVal) : null,
      nota: (fd.get("nota") as string) || null,
    });
    setMontoRaw("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Tipo + monto: lo primero que se llena */}
      <div className="flex gap-3">
        <div className="flex rounded-md border border-[var(--border)] overflow-hidden shrink-0">
          {(["gasto", "ingreso"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTipo(t)}
              className={`px-3.5 py-2 text-sm font-medium transition-colors ${
                tipo === t
                  ? t === "gasto"
                    ? "bg-red-500 text-white"
                    : "bg-green-600 text-white"
                  : "bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              }`}
            >
              {t === "gasto" ? "Gasto" : "Ingreso"}
            </button>
          ))}
        </div>
        <Input
          placeholder="$ 0"
          className="text-lg font-semibold"
          value={montoRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setMontoRaw(v ? formatCOP(v) : e.target.value);
          }}
          required
          aria-label="Monto"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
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
          <Label htmlFor="fecha">Fecha</Label>
          <Input id="fecha" name="fecha" type="date" defaultValue={hoyISO()} required />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="nota">Nota (opcional)</Label>
        <Input id="nota" name="nota" placeholder="Ej: mercado de la semana" />
      </div>

      <Button type="submit" disabled={loading} className="w-full">
        {loading ? "Guardando..." : tipo === "gasto" ? "Registrar gasto" : "Registrar ingreso"}
      </Button>
    </form>
  );
}
