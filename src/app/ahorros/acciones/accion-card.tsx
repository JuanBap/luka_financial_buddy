"use client";
import { useState } from "react";
import { Accion, CompraAccion } from "@/db/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { eliminarCompraAccion, archivarAccion } from "@/server/inversiones";
import { ChevronDown, ChevronUp, Trash2, TrendingUp, TrendingDown, LineChart } from "lucide-react";
import { useRouter } from "next/navigation";

export function AccionCard({
  accion,
  compras,
  precioActual,
  moneda,
}: {
  accion: Accion;
  compras: CompraAccion[];
  precioActual: number | null;
  moneda: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const totalAcciones = compras.reduce((s, c) => s + c.cantidad, 0);
  const invertido = compras.reduce((s, c) => s + c.cantidad * c.precioCompra, 0);
  const precioPromedio = totalAcciones > 0 ? invertido / totalAcciones : 0;
  const valorActual = precioActual !== null ? totalAcciones * precioActual : null;
  const ganancia = valorActual !== null ? valorActual - invertido : null;
  const gananciaPct = ganancia !== null && invertido > 0 ? (ganancia / invertido) * 100 : null;
  const simbolo = moneda === "USD" || !moneda ? "US$" : moneda;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-indigo-500/10">
              <LineChart size={17} className="text-indigo-500" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold truncate">{accion.ticker}</p>
              {accion.nombre && <p className="text-xs text-[var(--muted-foreground)] truncate">{accion.nombre}</p>}
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="text-[var(--muted-foreground)] hover:text-red-500 h-8 w-8 shrink-0"
            aria-label="Archivar acción"
            onClick={async () => {
              if (confirm(`¿Archivar ${accion.ticker}? Se ocultará de tu portafolio.`)) {
                await archivarAccion(accion.id);
                router.refresh();
              }
            }}
          >
            <Trash2 size={14} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-[var(--muted-foreground)]">Posición</p>
            <p className="font-semibold tabular-nums">{totalAcciones.toLocaleString("es-CO", { maximumFractionDigits: 4 })} acc.</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted-foreground)]">Costo promedio</p>
            <p className="font-semibold tabular-nums">{simbolo} {precioPromedio.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted-foreground)]">Precio actual</p>
            <p className="font-semibold tabular-nums">
              {precioActual !== null ? `${simbolo} ${precioActual.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--muted-foreground)]">Ganancia / pérdida</p>
            {ganancia !== null && gananciaPct !== null ? (
              <p className={`font-semibold tabular-nums flex items-center gap-1 ${ganancia >= 0 ? "text-green-600" : "text-red-500"}`}>
                {ganancia >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {gananciaPct >= 0 ? "+" : ""}
                {gananciaPct.toFixed(1)}%
              </p>
            ) : (
              <p className="font-semibold">—</p>
            )}
          </div>
        </div>

        {precioActual === null && (
          <Badge variant="warning">No se pudo obtener el precio actual</Badge>
        )}

        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
        >
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          {open ? "Ocultar" : "Ver"} {compras.length} compra{compras.length !== 1 ? "s" : ""}
        </button>

        {open && (
          <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] px-3">
            {compras.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="tabular-nums">
                    {c.cantidad} acc. a {simbolo} {c.precioCompra.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {c.fecha}
                    {c.nota && ` · ${c.nota}`}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-[var(--muted-foreground)] hover:text-red-500 shrink-0"
                  onClick={async () => {
                    await eliminarCompraAccion(c.id);
                    router.refresh();
                  }}
                >
                  <Trash2 size={13} />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
