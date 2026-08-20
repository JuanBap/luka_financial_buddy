"use client";

import { ShoppingCart, TrendingUp, Receipt } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCOP } from "@/lib/money";
import { useGastosPrivacidad } from "./gastos-privacidad";

export function GastosSummaryCards({ totalSalidas, totalFijosPendientes, totalIngresos, movimientos, periodo }: { totalSalidas: number; totalFijosPendientes: number; totalIngresos: number; movimientos: number; periodo: string }) {
  const { ocultarValores } = useGastosPrivacidad();
  const valor = (monto: number) => ocultarValores ? "••••••" : formatCOP(monto);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Card><CardHeader className="pb-2"><CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5"><ShoppingCart size={14} /> Gastado</CardTitle></CardHeader><CardContent><p className="text-xl font-bold text-[var(--foreground)]">{valor(totalSalidas)}</p>{totalFijosPendientes > 0 && <p className="mt-1 text-xs text-[var(--muted-foreground)]">Incluye {valor(totalFijosPendientes)} en gastos fijos</p>}</CardContent></Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5"><TrendingUp size={14} /> Ingresos registrados</CardTitle></CardHeader><CardContent><p className="text-xl font-bold text-green-600">{valor(totalIngresos)}</p><p className="text-xs text-[var(--muted-foreground)] mt-1">Disponibles para {periodo}</p></CardContent></Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5"><Receipt size={14} /> Movimientos</CardTitle></CardHeader><CardContent><p className="text-xl font-bold">{ocultarValores ? "••" : movimientos}</p></CardContent></Card>
    </div>
  );
}
