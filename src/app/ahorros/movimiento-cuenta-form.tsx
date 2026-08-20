"use client";

import { useState } from "react";
import type { CuentaAhorro } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ajustarSaldoCuenta, registrarAporteCuenta, registrarRendimientoCuenta, retirarAhorroADisponible, transferirAhorro } from "@/server/ahorros";
import { formatCOP, hoyISO, parseCOP, periodoActual } from "@/lib/money";
import { useRouter } from "next/navigation";

type Operacion = "aporte" | "retiro" | "transferencia" | "rendimiento" | "ajuste";

export function MovimientoCuentaForm({ cuenta, cuentas, onClose }: { cuenta: CuentaAhorro; cuentas: CuentaAhorro[]; onClose: () => void }) {
  const router = useRouter();
  const [operacion, setOperacion] = useState<Operacion>("aporte");
  const [montoRaw, setMontoRaw] = useState("");
  const [fecha, setFecha] = useState(hoyISO());
  const [periodo, setPeriodo] = useState(periodoActual());
  const [destinoId, setDestinoId] = useState("");
  const [nota, setNota] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const otrasCuentas = cuentas.filter((item) => item.id !== cuenta.id);

  async function guardar() {
    const monto = parseCOP(montoRaw);
    setLoading(true);
    setError("");
    try {
      if (operacion === "aporte") await registrarAporteCuenta({ cuentaId: cuenta.id, monto, fecha, periodoPresupuesto: periodo, nota });
      if (operacion === "retiro") await retirarAhorroADisponible({ cuentaId: cuenta.id, monto, fecha, periodoPresupuesto: periodo, nota });
      if (operacion === "transferencia") await transferirAhorro({ cuentaOrigenId: cuenta.id, cuentaDestinoId: Number(destinoId), monto, fecha, nota });
      if (operacion === "rendimiento") await registrarRendimientoCuenta({ cuentaId: cuenta.id, monto, fecha, nota });
      if (operacion === "ajuste") await ajustarSaldoCuenta({ cuentaId: cuenta.id, saldoReal: monto, fecha, nota });
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar el movimiento.");
    } finally {
      setLoading(false);
    }
  }

  const ayuda = {
    aporte: "Sale de tu disponible y ocupa el sobre vinculado a esta cuenta.",
    retiro: "Vuelve a tu disponible del mes sin contarlo como un ingreso nuevo.",
    transferencia: "Mueve plata entre cuentas sin tocar tu presupuesto.",
    rendimiento: "Suma los intereses que realmente te abonó la entidad.",
    ajuste: "Concilia el saldo real y deja registrada la diferencia.",
  }[operacion];

  return (
    <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--muted)]/35 p-4">
      <div className="flex flex-wrap gap-1 rounded-lg bg-[var(--card)] p-1">
        {([
          ["aporte", "Aportar"], ["retiro", "Retirar"], ["transferencia", "Transferir"], ["rendimiento", "Rendimiento"], ["ajuste", "Conciliar"],
        ] as [Operacion, string][]).map(([value, label]) => (
          <button key={value} type="button" onClick={() => { setOperacion(value); setError(""); }} className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${operacion === value ? "bg-emerald-500 text-white" : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"}`}>{label}</button>
        ))}
      </div>
      <p className="text-xs text-[var(--muted-foreground)]">{ayuda}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>{operacion === "ajuste" ? "Saldo real de la cuenta" : "Monto"}</Label>
          <Input value={montoRaw} placeholder="$ 0" onChange={(e) => { const v = parseCOP(e.target.value); setMontoRaw(v ? formatCOP(v) : e.target.value); }} />
        </div>
        <div className="space-y-1.5">
          <Label>Fecha</Label>
          <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        {(operacion === "aporte" || operacion === "retiro") && (
          <div className="space-y-1.5">
            <Label>Presupuesto al que corresponde</Label>
            <Input type="month" value={periodo} onChange={(e) => setPeriodo(e.target.value)} />
          </div>
        )}
        {operacion === "transferencia" && (
          <div className="space-y-1.5">
            <Label>Cuenta destino</Label>
            <Select value={destinoId} onChange={(e) => setDestinoId(e.target.value)}>
              <option value="">Selecciona una cuenta</option>
              {otrasCuentas.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
            </Select>
          </div>
        )}
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Nota opcional</Label>
          <Input value={nota} onChange={(e) => setNota(e.target.value)} placeholder={operacion === "ajuste" ? "Ej: Conciliación con extracto" : "¿Qué quieres recordar?"} />
        </div>
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>Cancelar</Button>
        <Button size="sm" onClick={guardar} disabled={loading || !montoRaw || (operacion === "transferencia" && !destinoId)}>{loading ? "Guardando..." : "Confirmar movimiento"}</Button>
      </div>
    </div>
  );
}
