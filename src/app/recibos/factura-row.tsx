"use client";
import { Factura } from "@/db/schema";
import { formatCOP } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { archivarFactura } from "@/server/facturas";
import { labelFrecuencia } from "@/lib/facturas";
import { Trash2, Users } from "lucide-react";
import { useRouter } from "next/navigation";

export function FacturaRow({ factura }: { factura: Factura }) {
  const router = useRouter();

  return (
    <div className="flex items-center justify-between py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium">{factura.nombre}</p>
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <Badge variant="outline">{labelFrecuencia(factura.frecuenciaMeses)}</Badge>
          {factura.compartida && (
            <Badge variant="outline" className="flex items-center gap-1">
              <Users size={11} /> tu parte: {factura.pctMiParte}%
            </Badge>
          )}
          <span className="text-xs text-[var(--muted-foreground)]">vence día {factura.diaVencimiento}</span>
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <p className="text-sm font-semibold tabular-nums">{formatCOP(factura.montoEstimado)}</p>
        <Button
          variant="ghost"
          size="icon"
          onClick={async () => {
            if (confirm(`¿Archivar el recibo ${factura.nombre}?`)) {
              await archivarFactura(factura.id);
              router.refresh();
            }
          }}
          className="text-[var(--muted-foreground)] hover:text-red-500"
        >
          <Trash2 size={15} />
        </Button>
      </div>
    </div>
  );
}
