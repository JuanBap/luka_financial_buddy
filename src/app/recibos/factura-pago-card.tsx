"use client";
import { useState } from "react";
import { Factura, FacturaPago } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCOP, parseCOP } from "@/lib/money";
import { labelFrecuencia } from "@/lib/facturas";
import { marcarFacturaPagada } from "@/server/facturas";
import { CheckCircle2, Users, Zap, Droplets, Receipt } from "lucide-react";
import { useRouter } from "next/navigation";

const ICONOS: Record<string, typeof Zap> = {
  luz: Zap,
  agua: Droplets,
};

function elegirIcono(nombre: string) {
  const key = nombre.trim().toLowerCase();
  return ICONOS[key] ?? Receipt;
}

export function FacturaPagoCard({ factura, pago }: { factura: Factura; pago: FacturaPago }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [totalRaw, setTotalRaw] = useState(formatCOP(pago.montoTotal));
  const [miParteRaw, setMiParteRaw] = useState(formatCOP(pago.montoMiParte));
  const [loading, setLoading] = useState(false);
  const icono = elegirIcono(factura.nombre);

  async function confirmar() {
    setLoading(true);
    await marcarFacturaPagada({
      pagoId: pago.id,
      montoTotal: parseCOP(totalRaw),
      montoMiParte: parseCOP(miParteRaw),
      categoriaId: factura.categoriaId,
    });
    router.refresh();
    setLoading(false);
  }

  return (
    <div className={`rounded-lg border p-4 ${pago.estado === "pendiente" ? "border-amber-300" : "border-green-300"}`}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-amber-500/10">
            {icono === Zap ? <Zap size={17} className="text-amber-500" /> :
              icono === Droplets ? <Droplets size={17} className="text-amber-500" /> :
                <Receipt size={17} className="text-amber-500" />}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium">{factura.nombre}</p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <Badge variant="outline">{labelFrecuencia(factura.frecuenciaMeses)}</Badge>
              {factura.compartida && (
                <Badge variant="outline" className="flex items-center gap-1">
                  <Users size={11} /> {factura.pctMiParte}% te corresponde
                </Badge>
              )}
              <span className="text-xs text-[var(--muted-foreground)]">vence {pago.fechaVencimiento}</span>
            </div>
          </div>
        </div>
        <Badge variant={pago.estado === "pagado" ? "success" : "warning"}>
          {pago.estado === "pagado" ? "Pagado" : "Pendiente"}
        </Badge>
      </div>

      {pago.estado === "pendiente" ? (
        editando ? (
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--muted-foreground)]">Total de la factura</label>
              <Input
                className="max-w-[150px] tabular-nums"
                value={totalRaw}
                onChange={(e) => {
                  const v = parseCOP(e.target.value);
                  setTotalRaw(v ? formatCOP(v) : e.target.value);
                }}
              />
            </div>
            {factura.compartida && (
              <div className="space-y-1">
                <label className="text-xs text-[var(--muted-foreground)]">Tu parte</label>
                <Input
                  className="max-w-[150px] tabular-nums"
                  value={miParteRaw}
                  onChange={(e) => {
                    const v = parseCOP(e.target.value);
                    setMiParteRaw(v ? formatCOP(v) : e.target.value);
                  }}
                />
              </div>
            )}
            <Button size="sm" onClick={confirmar} disabled={loading}>
              <CheckCircle2 size={14} className="mr-1.5" />
              {loading ? "Guardando..." : "Confirmar pago"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditando(false)}>
              Cancelar
            </Button>
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between">
            <p className="text-sm tabular-nums">
              {factura.compartida ? (
                <>
                  Total <strong>{formatCOP(pago.montoTotal)}</strong> · tu parte{" "}
                  <strong>{formatCOP(pago.montoMiParte)}</strong>
                </>
              ) : (
                <strong>{formatCOP(pago.montoMiParte)}</strong>
              )}
            </p>
            <Button size="sm" onClick={() => setEditando(true)}>
              <CheckCircle2 size={14} className="mr-1.5" />
              Marcar pagado
            </Button>
          </div>
        )
      ) : (
        <p className="mt-3 text-sm text-[var(--muted-foreground)] tabular-nums">
          {factura.compartida ? (
            <>Total {formatCOP(pago.montoTotal)} · tu parte {formatCOP(pago.montoMiParte)}</>
          ) : (
            <>{formatCOP(pago.montoMiParte)}</>
          )}{" "}
          · pagado el {pago.fechaPago}
        </p>
      )}
    </div>
  );
}
