"use client";

import { useState } from "react";
import type { CuentaAhorro, Movimiento } from "@/db/schema";
import { clasificarAhorroPendiente } from "@/server/ahorros";
import { clasificarAhorroPendienteEnDolares } from "@/server/inversiones";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { formatCOP } from "@/lib/money";
import { useRouter } from "next/navigation";

type Destino = "cuenta" | "dolares";

export function AhorrosPendientes({ pendientes, cuentas }: { pendientes: Movimiento[]; cuentas: CuentaAhorro[] }) {
  const router = useRouter();
  const [destinos, setDestinos] = useState<Record<number, Destino>>({});
  const [cuentasElegidas, setCuentasElegidas] = useState<Record<number, string>>({});
  const [cantidadesUsd, setCantidadesUsd] = useState<Record<number, string>>({});
  const [periodos, setPeriodos] = useState<Record<number, string>>({});
  const [cargando, setCargando] = useState<number | null>(null);
  const [errores, setErrores] = useState<Record<number, string>>({});
  if (pendientes.length === 0) return null;

  return (
    <div className="space-y-3">
      {pendientes.map((item) => {
        const destino = destinos[item.id] ?? "cuenta";
        const periodo = periodos[item.id] ?? item.periodoPresupuesto ?? item.fecha.slice(0, 7);
        return (
          <div key={item.id} className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-900 dark:bg-sky-950/25">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="font-medium">{item.titulo || item.nota || "Ahorro por clasificar"}</p><p className="mt-0.5 text-xs text-[var(--muted-foreground)]">Salió el {item.fecha}</p></div>
              <p className="font-bold tabular-nums">{formatCOP(item.monto)}</p>
            </div>
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--card)] p-1">
              <button type="button" onClick={() => setDestinos((actual) => ({ ...actual, [item.id]: "cuenta" }))} className={`rounded-md px-3 py-1.5 text-xs font-medium ${destino === "cuenta" ? "bg-emerald-500 text-white" : "text-[var(--muted-foreground)]"}`}>Lo guardé en una cuenta</button>
              <button type="button" onClick={() => setDestinos((actual) => ({ ...actual, [item.id]: "dolares" }))} className={`rounded-md px-3 py-1.5 text-xs font-medium ${destino === "dolares" ? "bg-emerald-500 text-white" : "text-[var(--muted-foreground)]"}`}>Compré dólares</button>
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">{destino === "cuenta" ? "Elige dónde quedó la plata. Usaremos automáticamente el sobre vinculado a esa cuenta." : "Dinos cuántos dólares recibiste; Luka calculará la tasa efectiva con el monto que ya salió."}</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_170px_auto]">
              {destino === "cuenta" ? (
                <Select value={cuentasElegidas[item.id] ?? ""} onChange={(e) => setCuentasElegidas((actual) => ({ ...actual, [item.id]: e.target.value }))}>
                  <option value="">Cuenta destino…</option>
                  {cuentas.map((cuenta) => <option key={cuenta.id} value={cuenta.id}>{cuenta.nombre}</option>)}
                </Select>
              ) : (
                <Input type="number" min="0" step="0.01" value={cantidadesUsd[item.id] ?? ""} onChange={(e) => setCantidadesUsd((actual) => ({ ...actual, [item.id]: e.target.value }))} placeholder="USD recibidos" />
              )}
              <Input type="month" value={periodo} onChange={(e) => setPeriodos((actual) => ({ ...actual, [item.id]: e.target.value }))} />
              <Button disabled={cargando === item.id || (destino === "cuenta" ? !cuentasElegidas[item.id] : !cantidadesUsd[item.id])} onClick={async () => {
                setCargando(item.id);
                setErrores((actual) => ({ ...actual, [item.id]: "" }));
                try {
                  if (destino === "cuenta") await clasificarAhorroPendiente(item.id, Number(cuentasElegidas[item.id]), periodo);
                  else await clasificarAhorroPendienteEnDolares({ movimientoId: item.id, cantidadUsd: Number(cantidadesUsd[item.id]), periodoPresupuesto: periodo });
                  router.refresh();
                } catch (err) {
                  setErrores((actual) => ({ ...actual, [item.id]: err instanceof Error ? err.message : "No pudimos clasificarlo." }));
                } finally {
                  setCargando(null);
                }
              }}>{cargando === item.id ? "Guardando..." : "Confirmar destino"}</Button>
            </div>
            {errores[item.id] && <p className="text-sm text-red-500">{errores[item.id]}</p>}
          </div>
        );
      })}
    </div>
  );
}
