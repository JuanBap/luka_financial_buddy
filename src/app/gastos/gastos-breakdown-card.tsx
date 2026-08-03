"use client";

import { Eye, EyeOff } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DonutGastos, type DonutSlice } from "@/components/charts/donut-gastos";
import { useGastosPrivacidad } from "./gastos-privacidad";

export function GastosBreakdownCard({
  data,
  total,
  disponible,
  periodo,
}: {
  data: DonutSlice[];
  total: number;
  disponible: number;
  periodo: string;
}) {
  const { ocultarValores, alternarValores } = useGastosPrivacidad();

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>¿En qué se fue la plata?</CardTitle>
            <CardDescription>Gasto por categoría en {periodo}</CardDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={alternarValores}
            aria-label={ocultarValores ? "Mostrar valores" : "Ocultar valores"}
          >
            {ocultarValores ? <EyeOff size={17} /> : <Eye size={17} />}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex-1">
        <DonutGastos data={data} total={total} disponible={disponible} ocultarValores={ocultarValores} />
      </CardContent>
    </Card>
  );
}
