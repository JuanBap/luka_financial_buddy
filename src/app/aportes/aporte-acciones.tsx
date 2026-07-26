"use client";
import { Button } from "@/components/ui/button";
import { marcarAportePagado } from "@/server/aportes";
import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function AporteAcciones({ aporteId }: { aporteId: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  return (
    <Button
      onClick={async () => {
        if (!confirm("¿Marcar esta planilla como pagada? Se registrará como gasto.")) return;
        setLoading(true);
        await marcarAportePagado(aporteId);
        router.refresh();
        setLoading(false);
      }}
      disabled={loading}
      className="flex items-center gap-2"
    >
      <CheckCircle2 size={16} />
      {loading ? "Registrando..." : "Marcar como pagada"}
    </Button>
  );
}
