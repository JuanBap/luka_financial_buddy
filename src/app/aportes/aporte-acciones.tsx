"use client";
import { Button } from "@/components/ui/button";
import { marcarAportePagado } from "@/server/aportes";
import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function AporteAcciones({
  aporteId,
  esEmpleado,
}: {
  aporteId: number;
  esEmpleado: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const msg = esEmpleado
    ? "¿Confirmar que este mes ya se realizó el descuento de nómina? Se registrará como gasto."
    : "¿Marcar esta planilla como pagada? Se registrará como gasto.";

  const label = esEmpleado ? "Confirmar descuento de nómina" : "Marcar como pagada";

  return (
    <Button
      onClick={async () => {
        if (!confirm(msg)) return;
        setLoading(true);
        await marcarAportePagado(aporteId);
        router.refresh();
        setLoading(false);
      }}
      disabled={loading}
      className="flex items-center gap-2"
    >
      <CheckCircle2 size={16} />
      {loading ? "Registrando..." : label}
    </Button>
  );
}
