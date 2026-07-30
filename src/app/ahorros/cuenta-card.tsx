"use client";
import { useState } from "react";
import { CuentaAhorro } from "@/db/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatCOP, parseCOP } from "@/lib/money";
import { registrarMovimientoAhorro, archivarCuenta, actualizarCuenta } from "@/server/ahorros";
import { ArrowDownToLine, ArrowUpFromLine, Trash2, Pencil, Landmark, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";

function tasaMensual(ea: number): number {
  return Math.pow(1 + ea / 100, 1 / 12) - 1;
}

export function CuentaCard({ cuenta }: { cuenta: CuentaAhorro }) {
  const router = useRouter();
  const [montoRaw, setMontoRaw] = useState("");
  const [loading, setLoading] = useState<"deposito" | "retiro" | null>(null);

  const [editando, setEditando] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [nombre, setNombre] = useState(cuenta.nombre);
  const [entidad, setEntidad] = useState(cuenta.entidad);
  const [tasaEa, setTasaEa] = useState(String(cuenta.tasaEa));
  const [saldoRaw, setSaldoRaw] = useState(formatCOP(cuenta.saldo));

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

  async function guardarEdicion() {
    setLoadingEdit(true);
    await actualizarCuenta(cuenta.id, {
      nombre,
      entidad,
      tasaEa: parseFloat(tasaEa) || 0,
      saldo: parseCOP(saldoRaw),
      color: cuenta.color,
    });
    router.refresh();
    setLoadingEdit(false);
    setEditando(false);
  }

  function cancelarEdicion() {
    setNombre(cuenta.nombre);
    setEntidad(cuenta.entidad);
    setTasaEa(String(cuenta.tasaEa));
    setSaldoRaw(formatCOP(cuenta.saldo));
    setEditando(false);
  }

  if (editando) {
    return (
      <Card className="overflow-hidden">
        <div className="h-1" style={{ backgroundColor: cuenta.color }} />
        <CardContent className="space-y-3 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1 md:col-span-2">
              <Label className="text-xs">Nombre</Label>
              <Input value={nombre} onChange={(e) => setNombre(e.target.value)} className="h-9 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Entidad</Label>
              <Input value={entidad} onChange={(e) => setEntidad(e.target.value)} className="h-9 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tasa E.A. (%)</Label>
              <Input type="number" step="0.01" value={tasaEa} onChange={(e) => setTasaEa(e.target.value)} className="h-9 text-sm" />
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label className="text-xs">Saldo actual</Label>
              <Input
                value={saldoRaw}
                onChange={(e) => {
                  const v = parseCOP(e.target.value);
                  setSaldoRaw(v ? formatCOP(v) : e.target.value);
                }}
                className="h-9 text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={guardarEdicion} disabled={loadingEdit}>
              <Check size={14} className="mr-1" /> Guardar
            </Button>
            <Button size="sm" variant="ghost" onClick={cancelarEdicion}>
              <X size={14} className="mr-1" /> Cancelar
            </Button>
          </div>
        </CardContent>
      </Card>
    );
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
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] h-8 w-8"
              aria-label="Editar cuenta"
              onClick={() => setEditando(true)}
            >
              <Pencil size={14} />
            </Button>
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
