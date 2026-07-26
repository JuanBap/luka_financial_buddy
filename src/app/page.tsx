import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, ShoppingCart, CreditCard, Shield, AlertCircle } from "lucide-react";
import { getMovimientos } from "@/server/gastos";
import { getFuentes } from "@/server/ingresos";
import { getDeudas } from "@/server/deudas";
import { getAporteActual } from "@/server/aportes";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";

export default async function DashboardPage() {
  const periodo = periodoActual();
  const [movs, fuentes, deudas, aporte] = await Promise.all([
    getMovimientos(periodo),
    getFuentes(),
    getDeudas(),
    getAporteActual(),
  ]);

  const ingresosMes = movs.filter((m) => m.tipo === "ingreso").reduce((s, m) => s + m.monto, 0);
  const gastosMes = movs.filter((m) => m.tipo === "gasto").reduce((s, m) => s + m.monto, 0);
  const saldo = ingresosMes - gastosMes;
  const totalDeudas = deudas.reduce((s, d) => s + d.saldoActual, 0);

  const ingresoFijo = fuentes.filter((f) => f.activa).reduce((s, f) => s + f.montoMensual, 0);
  const aportePendiente = aporte?.estado === "pendiente";

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--foreground)]">Dashboard</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">{periodoLabel(periodo)}</p>
        </div>
        {aportePendiente && (
          <div className="flex items-center gap-2 bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg px-3 py-2 text-sm">
            <AlertCircle size={15} />
            <span>Planilla pendiente · <strong>{formatCOP(aporte!.total)}</strong></span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <TrendingUp size={14} /> Ingresos del mes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-green-600">{formatCOP(ingresosMes)}</p>
            {ingresoFijo > 0 && ingresosMes === 0 && (
              <p className="text-xs text-[var(--muted-foreground)] mt-1">Fijo: {formatCOP(ingresoFijo)}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <ShoppingCart size={14} /> Gastos del mes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-red-500">{formatCOP(gastosMes)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <CreditCard size={14} /> Total deudas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{formatCOP(totalDeudas)}</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">{deudas.length} activa{deudas.length !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <Shield size={14} /> Aporte del mes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{aporte ? formatCOP(aporte.total) : "—"}</p>
            {aporte && (
              <Badge variant={aporte.estado === "pagado" ? "success" : "warning"} className="mt-1">
                {aporte.estado === "pagado" ? "Pagado" : "Pendiente"}
              </Badge>
            )}
          </CardContent>
        </Card>
      </div>

      {saldo !== 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--muted-foreground)]">Saldo del mes</span>
              <span className={`text-lg font-bold ${saldo >= 0 ? "text-green-600" : "text-red-500"}`}>
                {saldo >= 0 ? "+" : ""}{formatCOP(saldo)}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {fuentes.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Empieza registrando tus ingresos</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--muted-foreground)] text-sm">
              Ve a <strong>Ingresos</strong> para registrar tu salario y bonos. Luka calculará automáticamente tus prestaciones sociales, el valor de la planilla PILA y tu saldo mensual disponible.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
