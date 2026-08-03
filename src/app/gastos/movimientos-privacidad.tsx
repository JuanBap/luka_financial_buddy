"use client";

import { formatCOP } from "@/lib/money";
import { useGastosPrivacidad } from "./gastos-privacidad";

export function MovimientosDescripcion({ cantidad, periodo }: { cantidad: number; periodo: string }) {
  const { ocultarValores } = useGastosPrivacidad();
  return <>{ocultarValores ? "•• movimientos en este periodo" : `${cantidad} movimiento${cantidad !== 1 ? "s" : ""} en ${periodo}`}</>;
}

export function TotalDiaProtegido({ total }: { total: number }) {
  const { ocultarValores } = useGastosPrivacidad();
  return <p className={`text-xs font-medium tabular-nums ${total < 0 ? "text-[var(--foreground)]" : "text-green-600"}`}>{ocultarValores ? "••••••" : `${total < 0 ? "-" : "+"}${formatCOP(Math.abs(total))}`}</p>;
}
