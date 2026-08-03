"use client";
import { useState } from "react";
import { CompraUsd } from "@/db/schema";
import { formatCOP, parseCOP } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { eliminarCompraUsd, actualizarCompraUsd } from "@/server/inversiones";
import { Trash2, Pencil, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";

export function CompraUsdRow({ compra, trmActual }: { compra: CompraUsd; trmActual: number | null }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fecha, setFecha] = useState(compra.fecha);
  const [cantidadRaw, setCantidadRaw] = useState(String(compra.cantidadUsd));
  const [trmRaw, setTrmRaw] = useState(String(compra.trmCompra));
  const [nota, setNota] = useState(compra.nota ?? "");

  const invertido = compra.cantidadUsd * compra.trmCompra;
  const actual = trmActual ? compra.cantidadUsd * trmActual : null;
  const ganancia = actual !== null ? actual - invertido : null;
  const gananciaPct = ganancia !== null && invertido > 0 ? (ganancia / invertido) * 100 : null;

  async function guardar() {
    setLoading(true);
    await actualizarCompraUsd(compra.id, {
      fecha,
      cantidadUsd: parseFloat(cantidadRaw) || 0,
      trmCompra: parseFloat(trmRaw) || 0,
      nota: nota || null,
    });
    router.refresh();
    setLoading(false);
    setEditando(false);
  }

  function cancelar() {
    setFecha(compra.fecha);
    setCantidadRaw(String(compra.cantidadUsd));
    setTrmRaw(String(compra.trmCompra));
    setNota(compra.nota ?? "");
    setEditando(false);
  }

  if (editando) {
    return (
      <div className="py-3 space-y-2.5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          <Input
            type="number"
            step="0.01"
            value={cantidadRaw}
            onChange={(e) => setCantidadRaw(e.target.value)}
            className="h-9 text-sm"
            aria-label="Cantidad USD"
          />
          <Input
            type="number"
            step="0.01"
            value={trmRaw}
            onChange={(e) => setTrmRaw(e.target.value)}
            className="h-9 text-sm"
            aria-label="TRM de compra"
          />
          <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="h-9 text-sm" />
          <Input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota" className="h-9 text-sm" />
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={guardar} disabled={loading}>
            <Check size={14} className="mr-1" /> Guardar
          </Button>
          <Button size="sm" variant="ghost" onClick={cancelar}>
            <X size={14} className="mr-1" /> Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between py-3 flex-wrap gap-2 group">
      <div className="min-w-0">
        <p className="text-sm font-medium">
          US$ {compra.cantidadUsd.toLocaleString("es-CO", { minimumFractionDigits: 2 })}
        </p>
        <p className="text-xs text-[var(--muted-foreground)]">
          {compra.fecha} · TRM compra ${compra.trmCompra.toLocaleString("es-CO")}
          {compra.movimientoId ? " · descontada del presupuesto" : " · ahorros existentes"}
          {compra.nota && ` · ${compra.nota}`}
        </p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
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
          onClick={() => setEditando(true)}
          className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Editar compra"
        >
          <Pencil size={14} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={async () => {
            await eliminarCompraUsd(compra.id);
            router.refresh();
          }}
          className="text-[var(--muted-foreground)] hover:text-red-500 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Eliminar compra"
        >
          <Trash2 size={14} />
        </Button>
      </div>
    </div>
  );
}
