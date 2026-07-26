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
  const color = categoria?.color ?? "#64748b";

  return (
    <div className="flex items-center justify-between py-2.5 group">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${color}1f` }}
        >
          {movimiento.tipo === "ingreso" ? (
            <TrendingUp size={14} className="text-green-600" />
          ) : (
            <TrendingDown size={14} style={{ color }} />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">
            {movimiento.nota || categoria?.nombre || "Sin categoría"}
          </p>
          {categoria && (
            <span
              className="inline-flex items-center gap-1 text-[11px] rounded-full px-1.5 py-px mt-0.5"
              style={{ backgroundColor: `${color}1a`, color }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
              {categoria.nombre}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className={`font-semibold text-sm tabular-nums ${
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
          className="h-7 w-7 text-[var(--muted-foreground)] opacity-0 group-hover:opacity-100 hover:text-red-500 transition-opacity"
          aria-label="Eliminar movimiento"
        >
          <Trash2 size={13} />
        </Button>
      </div>
    </div>
  );
}
