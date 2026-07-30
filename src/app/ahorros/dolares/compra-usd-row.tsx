"use client";
import { CompraUsd } from "@/db/schema";
import { formatCOP } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { eliminarCompraUsd } from "@/server/inversiones";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

export function CompraUsdRow({ compra, trmActual }: { compra: CompraUsd; trmActual: number | null }) {
  const router = useRouter();
  const invertido = compra.cantidadUsd * compra.trmCompra;
  const actual = trmActual ? compra.cantidadUsd * trmActual : null;
  const ganancia = actual !== null ? actual - invertido : null;
  const gananciaPct = ganancia !== null && invertido > 0 ? (ganancia / invertido) * 100 : null;

  return (
    <div className="flex items-center justify-between py-3 flex-wrap gap-2">
      <div className="min-w-0">
        <p className="text-sm font-medium">
          US$ {compra.cantidadUsd.toLocaleString("es-CO", { minimumFractionDigits: 2 })}
        </p>
        <p className="text-xs text-[var(--muted-foreground)]">
          {compra.fecha} · TRM compra ${compra.trmCompra.toLocaleString("es-CO")}
          {compra.nota && ` · ${compra.nota}`}
        </p>
      </div>
      <div className="flex items-center gap-4 shrink-0">
        <div className="text-right">
          <p className="text-sm font-semibold tabular-nums">{formatCOP(invertido)}</p>
          {ganancia !== null && gananciaPct !== null && (
            <p className={`text-xs font-medium tabular-nums ${ganancia >= 0 ? "text-green-600" : "text-red-500"}`}>
              {ganancia >= 0 ? "+" : ""}
              {formatCOP(ganancia)} ({gananciaPct >= 0 ? "+" : ""}
              {gananciaPct.toFixed(1)}%)
            </p>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={async () => {
            await eliminarCompraUsd(compra.id);
            router.refresh();
          }}
          className="text-[var(--muted-foreground)] hover:text-red-500 h-8 w-8"
        >
          <Trash2 size={14} />
        </Button>
      </div>
    </div>
  );
}
