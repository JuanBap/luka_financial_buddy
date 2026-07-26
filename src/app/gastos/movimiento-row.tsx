"use client";
import { Movimiento, Categoria } from "@/db/schema";
import { formatCOP } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { eliminarMovimiento } from "@/server/gastos";
import { Trash2, TrendingUp, TrendingDown } from "lucide-react";
import { useRouter } from "next/navigation";

export function MovimientoRow({
  movimiento,
  categoria,
}: {
  movimiento: Movimiento;
  categoria?: Categoria;
}) {
  const router = useRouter();

  return (
    <div className="flex items-center justify-between py-3">
      <div className="flex items-center gap-3">
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: categoria ? `${categoria.color}20` : "#64748b20" }}
        >
          {movimiento.tipo === "ingreso" ? (
            <TrendingUp size={14} className="text-green-600" />
          ) : (
            <TrendingDown size={14} className="text-red-500" />
          )}
        </div>
        <div>
          <p className="text-sm font-medium">{movimiento.nota ?? (categoria?.nombre ?? "Sin categoría")}</p>
          <p className="text-xs text-[var(--muted-foreground)]">
            {movimiento.fecha} {categoria && !movimiento.nota && ""}
            {movimiento.nota && categoria && ` · ${categoria.nombre}`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span
          className={`font-semibold text-sm ${
            movimiento.tipo === "ingreso" ? "text-green-600" : "text-red-500"
          }`}
        >
          {movimiento.tipo === "ingreso" ? "+" : "-"}{formatCOP(movimiento.monto)}
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={async () => {
            await eliminarMovimiento(movimiento.id);
            router.refresh();
          }}
          className="text-[var(--muted-foreground)] hover:text-red-500"
        >
          <Trash2 size={14} />
        </Button>
      </div>
    </div>
  );
}
