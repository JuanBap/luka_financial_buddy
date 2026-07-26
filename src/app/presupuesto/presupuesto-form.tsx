"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { upsertPresupuesto } from "@/server/presupuesto";
import { parseCOP, formatCOP } from "@/lib/money";
import { Categoria, Presupuesto } from "@/db/schema";
import { useRouter } from "next/navigation";

export function PresupuestoForm({
  categorias,
  presupuestos,
  periodo,
}: {
  categorias: Categoria[];
  presupuestos: Presupuesto[];
  periodo: string;
}) {
  const router = useRouter();
  const presMap = Object.fromEntries(presupuestos.map((p) => [p.categoriaId, p.monto]));
  const [valores, setValores] = useState<Record<number, string>>(
    Object.fromEntries(categorias.map((c) => [c.id, presMap[c.id] ? formatCOP(presMap[c.id]) : ""]))
  );
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    setLoading(true);
    for (const cat of categorias) {
      const monto = parseCOP(valores[cat.id] ?? "");
      if (monto > 0) {
        await upsertPresupuesto({ categoriaId: cat.id, periodo, monto });
      }
    }
    router.refresh();
    setLoading(false);
  }

  return (
    <div className="space-y-3">
      {categorias.map((cat) => (
        <div key={cat.id} className="flex items-center gap-3">
          <div className="flex items-center gap-2 w-40 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full inline-block shrink-0" style={{ backgroundColor: cat.color }} />
            <span className="text-sm truncate">{cat.nombre}</span>
          </div>
          <Input
            className="max-w-[160px]"
            placeholder="Sin límite"
            value={valores[cat.id] ?? ""}
            onChange={(e) => {
              const v = parseCOP(e.target.value);
              setValores((prev) => ({ ...prev, [cat.id]: v ? formatCOP(v) : e.target.value }));
            }}
          />
        </div>
      ))}
      <Button onClick={handleSave} disabled={loading} className="mt-2">
        {loading ? "Guardando..." : "Guardar presupuestos"}
      </Button>
    </div>
  );
}
