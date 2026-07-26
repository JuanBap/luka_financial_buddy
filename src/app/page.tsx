import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, ShoppingCart, CreditCard, Shield, AlertCircle, ArrowRight } from "lucide-react";
import { getMovimientos, getCategorias } from "@/server/gastos";
import { getFuentes } from "@/server/ingresos";
import { getDeudas } from "@/server/deudas";
import { getAporteActual } from "@/server/aportes";
import { getTendenciaMensual } from "@/server/dashboard";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { TendenciaChart, type TendenciaPunto } from "@/components/charts/tendencia-chart";
import { DonutGastos, type DonutSlice } from "@/components/charts/donut-gastos";

const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

export default async function DashboardPage() {
  const periodo = periodoActual();
  const [movs, fuentes, deudas, aporte, tendenciaRaw, categorias] = await Promise.all([
    getMovimientos(periodo),
    getFuentes(),
    getDeudas(),
    getAporteActual(),
    getTendenciaMensual(),
    getCategorias(),
  ]);

  const ingresosMes = movs.filter((m) => m.tipo === "ingreso").reduce((s, m) => s + m.monto, 0);
  const gastosMes = movs.filter((m) => m.tipo === "gasto").reduce((s, m) => s + m.monto, 0);
  const saldo = ingresosMes - gastosMes;
  const totalDeudas = deudas.reduce((s, d) => s + d.saldoActual, 0);
  const ingresoFijo = fuentes.filter((f) => f.activa).reduce((s, f) => s + f.montoMensual, 0);
  const aportePendiente = aporte?.estado === "pendiente";

  // Tendencia: últimos 6 meses (incluye meses en cero)
  const hoy = new Date();
  const tendencia: TendenciaPunto[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const p = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const ingresos = tendenciaRaw.find((r) => r.periodo === p && r.tipo === "ingreso")?.total ?? 0;
    const gastos = tendenciaRaw.find((r) => r.periodo === p && r.tipo === "gasto")?.total ?? 0;
    tendencia.push({ mes: MESES_CORTOS[d.getMonth()], ingresos, gastos });
  }

  // Dona del mes actual (rollup a categoría raíz)
  const catMap = Object.fromEntries(categorias.map((c) => [c.id, c]));
  const porCategoria = new Map<string, DonutSlice>();
  for (const g of movs.filter((m) => m.tipo === "gasto")) {
    const cat = g.categoriaId ? catMap[g.categoriaId] : undefined;
    const raiz = cat?.padreId ? catMap[cat.padreId] : cat;
    const nombre = raiz?.nombre ?? "Sin categoría";
    const color = raiz?.color ?? "#64748b";
    const prev = porCategoria.get(nombre);
    porCategoria.set(nombre, { name: nombre, value: (prev?.value ?? 0) + g.monto, color });
  }
  const donutData = [...porCategoria.values()].sort((a, b) => b.value - a.value);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--foreground)]">Dashboard</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">{periodoLabel(periodo)}</p>
        </div>
        {aportePendiente && (
          <Link
            href="/aportes"
            className="flex items-center gap-2 bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg px-3 py-2 text-sm hover:bg-yellow-100 transition-colors"
          >
            <AlertCircle size={15} />
            <span>Aporte pendiente · <strong>{formatCOP(aporte!.total)}</strong></span>
            <ArrowRight size={14} />
          </Link>
        )}
      </div>

      {/* Stats */}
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
            {saldo !== 0 && (
              <p className={`text-xs mt-1 font-medium ${saldo >= 0 ? "text-green-600" : "text-red-500"}`}>
                Saldo: {saldo >= 0 ? "+" : ""}{formatCOP(saldo)}
              </p>
            )}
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
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              {deudas.length} activa{deudas.length !== 1 ? "s" : ""}
            </p>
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
                {aporte.estado === "pagado" ? "Registrado" : "Pendiente"}
              </Badge>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Gráficas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <Card>
          <CardHeader>
            <CardTitle>Ingresos vs gastos</CardTitle>
            <CardDescription>Últimos 6 meses</CardDescription>
          </CardHeader>
          <CardContent>
            <TendenciaChart data={tendencia} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Gasto por categoría</CardTitle>
            <CardDescription>{periodoLabel(periodo)}</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutGastos data={donutData} total={gastosMes} />
          </CardContent>
        </Card>
      </div>

      {fuentes.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Empieza registrando tus ingresos</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--muted-foreground)] text-sm">
              Ve a <strong>Ingresos</strong> para registrar tu salario y bonos. Luka calculará automáticamente tus prestaciones sociales, el valor de tus aportes y tu saldo mensual disponible.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
