"use client";
import { useState } from "react";
import { CuentaAhorro } from "@/db/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCOP, parseCOP } from "@/lib/money";
import { registrarMovimientoAhorro, archivarCuenta } from "@/server/ahorros";
import { ArrowDownToLine, ArrowUpFromLine, Trash2, Landmark } from "lucide-react";
import { useRouter } from "next/navigation";

function tasaMensual(ea: number): number {
  return Math.pow(1 + ea / 100, 1 / 12) - 1;
}

export function CuentaCard({ cuenta }: { cuenta: CuentaAhorro }) {
  const router = useRouter();
  const [montoRaw, setMontoRaw] = useState("");
  const [loading, setLoading] = useState<"deposito" | "retiro" | null>(null);

  const rendMes = Math.round(cuenta.saldo * tasaMensual(cuenta.tasaEa));

  async function mover(tipo: "deposito" | "retiro") {
    const monto = parseCOP(montoRaw);
    if (monto <= 0) return;
    setLoading(tipo);
    await registrarMovimientoAhorro({ cuentaId: cuenta.id, tipo, monto });
    setMontoRaw("");
    router.refresh();
    setLoading(null);
  }

  return (
    <Card className="overflow-hidden">
      <div className="h-1" style={{ backgroundColor: cuenta.color }} />
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${cuenta.color}1f` }}
            >
              <Landmark size={17} style={{ color: cuenta.color }} />
            </div>
            <div className="min-w-0">
              <p className="font-semibold truncate">{cuenta.nombre}</p>
              {cuenta.entidad && (
                <p className="text-xs text-[var(--muted-foreground)] truncate">{cuenta.entidad}</p>
              )}
            </div>
          </div>
          <Badge variant="outline" className="shrink-0">{cuenta.tasaEa}% E.A.</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-2xl font-bold tabular-nums">{formatCOP(cuenta.saldo)}</p>
            {rendMes > 0 && (
              <p className="text-xs text-emerald-500 font-medium mt-0.5">
                +{formatCOP(rendMes)}/mes en rendimientos
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="text-[var(--muted-foreground)] hover:text-red-500 h-8 w-8"
            aria-label="Archivar cuenta"
            onClick={async () => {
              if (confirm(`¿Archivar la cuenta ${cuenta.nombre}?`)) {
                await archivarCuenta(cuenta.id);
                router.refresh();
              }
            }}
          >
            <Trash2 size={14} />
          </Button>
        </div>

        <div className="flex gap-2">
          <Input
            className="flex-1 tabular-nums"
            placeholder="$ 0"
            value={montoRaw}
            onChange={(e) => {
              const v = parseCOP(e.target.value);
              setMontoRaw(v ? formatCOP(v) : e.target.value);
            }}
          />
          <Button
            variant="outline"
            size="sm"
            className="h-10"
            disabled={loading !== null}
            onClick={() => mover("deposito")}
          >
            <ArrowDownToLine size={14} className="mr-1" />
            {loading === "deposito" ? "..." : "Guardar"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-10"
            disabled={loading !== null}
            onClick={() => mover("retiro")}
          >
            <ArrowUpFromLine size={14} className="mr-1" />
            {loading === "retiro" ? "..." : "Retirar"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
