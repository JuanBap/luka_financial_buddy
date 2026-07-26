"use client";
import { FuenteIngreso } from "@/db/schema";
import { formatCOP } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { eliminarFuente } from "@/server/ingresos";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

const TIPO_LABELS = {
  salarial: { label: "Salarial", variant: "success" as const },
  bono: { label: "Bono no salarial", variant: "outline" as const },
  otro: { label: "Otro", variant: "outline" as const },
};

export function FuenteRow({ fuente }: { fuente: FuenteIngreso }) {
  const router = useRouter();
  const { label, variant } = TIPO_LABELS[fuente.tipo];

  return (
    <div className="flex items-center justify-between py-3">
      <div className="flex items-center gap-3">
        <div>
          <p className="text-sm font-medium">{fuente.nombre}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <Badge variant={variant}>{label}</Badge>
            {fuente.tipo === "salarial" && (
              <span className="text-xs text-[var(--muted-foreground)]">genera prestaciones</span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <p className="font-semibold">{formatCOP(fuente.montoMensual)}</p>
        <Button
          variant="ghost"
          size="icon"
          onClick={async () => {
            await eliminarFuente(fuente.id);
            router.refresh();
          }}
          className="text-[var(--muted-foreground)] hover:text-red-500"
        >
          <Trash2 size={15} />
        </Button>
      </div>
    </div>
  );
}
