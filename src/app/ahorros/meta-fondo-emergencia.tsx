"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DashboardValor } from "@/app/dashboard-privacidad";
import { actualizarMetaFondoEmergencia } from "@/server/ahorros";
import { formatCOP, parseCOP } from "@/lib/money";
import { useRouter } from "next/navigation";

export function MetaFondoEmergencia({ cuentaId, metaMonto, mesesObjetivo }: { cuentaId: number | null; metaMonto: number; mesesObjetivo: number }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(formatCOP(metaMonto));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  if (!cuentaId) return <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">Crea una cuenta de emergencia para definir su meta.</p>;

  if (!editando) {
    return (
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--muted-foreground)]">
        <p>Meta: <DashboardValor>{formatCOP(metaMonto)}</DashboardValor> · {mesesObjetivo.toLocaleString("es-CO", { maximumFractionDigits: 1 })} meses</p>
        <button type="button" onClick={() => setEditando(true)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-amber-500/10 hover:text-amber-500" aria-label="Editar meta del fondo de emergencia" title="Editar meta"><Pencil size={13} /></button>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
      <p className="text-[11px] font-medium">Meta del fondo</p>
      <div className="flex gap-1.5">
        <Input value={valor} onChange={(e) => { const monto = parseCOP(e.target.value); setValor(monto ? formatCOP(monto) : e.target.value); }} className="h-8 text-xs" autoFocus />
        <Button size="icon" className="h-8 w-8 shrink-0" disabled={guardando} aria-label="Guardar meta" onClick={async () => {
          setGuardando(true);
          setError("");
          try {
            await actualizarMetaFondoEmergencia(cuentaId, parseCOP(valor));
            router.refresh();
            setEditando(false);
          } catch (err) {
            setError(err instanceof Error ? err.message : "No pudimos guardar la meta.");
          } finally {
            setGuardando(false);
          }
        }}><Check size={14} /></Button>
        <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label="Cancelar edición" onClick={() => { setValor(formatCOP(metaMonto)); setError(""); setEditando(false); }}><X size={14} /></Button>
      </div>
      {error && <p className="text-[11px] text-red-500">{error}</p>}
      <p className="text-[10px] text-[var(--muted-foreground)]">Esto cambia la meta, no el saldo actual. <Link href="/ahorros/cuentas" className="font-medium text-amber-600 hover:underline">Conciliar saldo en Cuentas</Link></p>
    </div>
  );
}
