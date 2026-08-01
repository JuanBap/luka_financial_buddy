import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp,
  ShoppingCart,
  CreditCard,
  Shield,
  AlertCircle,
  ArrowRight,
  PiggyBank,
  Receipt,
} from "lucide-react";
import { getMovimientos, getCategorias } from "@/server/gastos";
import { getFuentes } from "@/server/ingresos";
import { getDeudas } from "@/server/deudas";
import { getAportes } from "@/server/aportes";
import { getCuentas } from "@/server/ahorros";
import { getFacturaPagosPeriodo } from "@/server/facturas";
import { getPerfil } from "@/server/configuracion";
import { getTendenciaMensual } from "@/server/dashboard";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { TendenciaChart, type TendenciaPunto } from "@/components/charts/tendencia-chart";
import { DonutGastos, type DonutSlice } from "@/components/charts/donut-gastos";
import { AcumuladoChart, type PuntoAcumulado } from "@/components/charts/acumulado-chart";
import { Sparkline } from "@/components/charts/sparkline";
import { PeriodoNav } from "@/components/periodo-nav";
import { PageHeader } from "@/components/page-header";
import { LayoutDashboard } from "lucide-react";

const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

function tasaMensualAhorro(ea: number): number {
  return Math.pow(1 + ea / 100, 1 / 12) - 1;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const params = await searchParams;
  const periodo = params.periodo ?? periodoActual();
  const esMesActual = periodo === periodoActual();

  const [movs, fuentes, deudas, aportesTodos, cuentas, tendenciaRaw, categorias, recibosMes, perfilData] =
    await Promise.all([
      getMovimientos(periodo),
      getFuentes(),
      getDeudas(),
      getAportes(),
      getCuentas(),
      getTendenciaMensual(),
      getCategorias(),
      esMesActual ? getFacturaPagosPeriodo(periodo) : Promise.resolve([]),
      getPerfil(),
    ]);

  const recibosPendientes = recibosMes.filter((r) => r.pago.estado === "pendiente");
  const totalRecibosPendientes = recibosPendientes.reduce((s, r) => s + r.pago.montoMiParte, 0);

  const ingresosMes = movs.filter((m) => m.tipo === "ingreso").reduce((s, m) => s + m.monto, 0);
  const gastosMes = movs.filter((m) => m.tipo === "gasto").reduce((s, m) => s + m.monto, 0);
  const saldo = ingresosMes - gastosMes;
  const totalDeudas = deudas.reduce((s, d) => s + d.saldoActual, 0);
  const ingresoManual = perfilData?.ingresoNetoManual ?? 0;
  const ingresoFijo =
    ingresoManual > 0 ? ingresoManual : fuentes.filter((f) => f.activa).reduce((s, f) => s + f.montoMensual, 0);

  const aporte = aportesTodos.find((a) => a.periodo === periodo) ?? null;
  const aportePendiente = esMesActual && aporte?.estado === "pendiente";

  const totalAhorros = cuentas.reduce((s, c) => s + c.saldo, 0);
  const rendimientoMes = cuentas.reduce(
    (s, c) => s + Math.round(c.saldo * tasaMensualAhorro(c.tasaEa)),
    0
  );

  // Tendencia: 6 meses terminando en el periodo seleccionado
  const [anioSel, mesSel] = periodo.split("-").map(Number);
  const tendencia: TendenciaPunto[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(anioSel, mesSel - 1 - i, 1);
    const p = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const ingresos = tendenciaRaw.find((r) => r.periodo === p && r.tipo === "ingreso")?.total ?? 0;
    const gastos = tendenciaRaw.find((r) => r.periodo === p && r.tipo === "gasto")?.total ?? 0;
    tendencia.push({ mes: MESES_CORTOS[d.getMonth()], ingresos, gastos });
  }

  // Acumulado día a día del periodo
  const diasMes = new Date(anioSel, mesSel, 0).getDate();
  const ultimoDia = esMesActual ? Math.min(new Date().getDate(), diasMes) : diasMes;
  const netoPorDia = new Map<number, number>();
  for (const m of movs) {
    const dia = parseInt(m.fecha.split("-")[2]);
    const neto = m.tipo === "ingreso" ? m.monto : -m.monto;
    netoPorDia.set(dia, (netoPorDia.get(dia) ?? 0) + neto);
  }
  const acumulado: PuntoAcumulado[] = [];
  let running = 0;
  for (let d = 1; d <= ultimoDia; d++) {
    running += netoPorDia.get(d) ?? 0;
    acumulado.push({ dia: d, saldo: running });
  }

  // Dona por categoría raíz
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

  // Series para sparklines
  const sparkIngresos = tendencia.map((t) => t.ingresos);
  const sparkGastos = tendencia.map((t) => t.gastos);
  const sparkAhorros = Array.from({ length: 13 }, (_, k) =>
    cuentas.reduce((s, c) => s + Math.round(c.saldo * Math.pow(1 + tasaMensualAhorro(c.tasaEa), k)), 0)
  );
  const totalOriginalDeudas = deudas.reduce((s, d) => s + d.montoOriginal, 0);
  const pctPagadoDeudas =
    totalOriginalDeudas > 0
      ? Math.round(((totalOriginalDeudas - totalDeudas) / totalOriginalDeudas) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={LayoutDashboard}
        tint="#8b5cf6"
        title="Dashboard"
        subtitle="Tu panorama financiero"
      >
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
        {recibosPendientes.length > 0 && (
          <Link
            href="/recibos"
            className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-3 py-2 text-sm hover:bg-amber-100 transition-colors"
          >
            <Receipt size={15} />
            <span>
              {recibosPendientes.length} recibo{recibosPendientes.length !== 1 ? "s" : ""} pendiente
              {recibosPendientes.length !== 1 ? "s" : ""} · <strong>{formatCOP(totalRecibosPendientes)}</strong>
            </span>
            <ArrowRight size={14} />
          </Link>
        )}
        <PeriodoNav periodo={periodo} basePath="/" />
      </PageHeader>

      {/* Stats con mini-tendencias */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-md flex items-center justify-center bg-green-500/10 shrink-0">
                    <TrendingUp size={15} className="text-green-500" />
                  </div>
                  <span className="text-xs font-medium text-[var(--muted-foreground)] truncate">
                    Ingresos · {periodoLabel(periodo)}
                  </span>
                </div>
                <p className="text-xl font-bold text-green-600 tabular-nums">{formatCOP(ingresosMes)}</p>
                {ingresoFijo > 0 && ingresosMes === 0 && (
                  <p className="text-xs text-[var(--muted-foreground)] mt-1">
                    {ingresoManual > 0 ? "Neto" : "Fijo"}: {formatCOP(ingresoFijo)}
                  </p>
                )}
              </div>
              <Sparkline data={sparkIngresos} color="#22c55e" width={84} height={38} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-md flex items-center justify-center bg-red-500/10 shrink-0">
                    <ShoppingCart size={15} className="text-red-500" />
                  </div>
                  <span className="text-xs font-medium text-[var(--muted-foreground)] truncate">
                    Gastos · {periodoLabel(periodo)}
                  </span>
                </div>
                <p className="text-xl font-bold text-red-500 tabular-nums">{formatCOP(gastosMes)}</p>
                {saldo !== 0 && (
                  <p className={`text-xs mt-1 font-medium tabular-nums ${saldo >= 0 ? "text-green-600" : "text-red-500"}`}>
                    Saldo: {saldo >= 0 ? "+" : ""}{formatCOP(saldo)}
                  </p>
                )}
              </div>
              <Sparkline data={sparkGastos} color="#ef4444" width={84} height={38} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-md flex items-center justify-center bg-emerald-500/10 shrink-0">
                    <PiggyBank size={15} className="text-emerald-500" />
                  </div>
                  <span className="text-xs font-medium text-[var(--muted-foreground)] truncate">Ahorros</span>
                </div>
                <p className="text-xl font-bold tabular-nums">{formatCOP(totalAhorros)}</p>
                {rendimientoMes > 0 ? (
                  <p className="text-xs text-emerald-500 font-medium mt-1">+{formatCOP(rendimientoMes)}/mes</p>
                ) : (
                  <Link href="/ahorros" className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] mt-1 inline-block">
                    Registra tus cuentas →
                  </Link>
                )}
              </div>
              <Sparkline data={sparkAhorros} color="#10b981" width={84} height={38} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-md flex items-center justify-center bg-orange-500/10 shrink-0">
                <CreditCard size={15} className="text-orange-500" />
              </div>
              <span className="text-xs font-medium text-[var(--muted-foreground)] truncate">
                Deudas · {deudas.length} activa{deudas.length !== 1 ? "s" : ""}
              </span>
            </div>
            <p className="text-xl font-bold tabular-nums">{formatCOP(totalDeudas)}</p>
            {totalOriginalDeudas > 0 && (
              <div className="mt-2">
                <div className="w-full bg-[var(--muted)] rounded-full h-1.5">
                  <div
                    className="h-1.5 rounded-full bg-orange-400 transition-all"
                    style={{ width: `${pctPagadoDeudas}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--muted-foreground)] mt-1">{pctPagadoDeudas}% pagado</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Gráficas over time */}
      <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4 items-start">
        <Card>
          <CardHeader>
            <CardTitle>Ingresos vs gastos</CardTitle>
            <CardDescription>6 meses hasta {periodoLabel(periodo)}</CardDescription>
          </CardHeader>
          <CardContent>
            <TendenciaChart data={tendencia} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cómo va el mes, día a día</CardTitle>
            <CardDescription>Saldo acumulado (ingresos − gastos) de {periodoLabel(periodo)}</CardDescription>
          </CardHeader>
          <CardContent>
            <AcumuladoChart data={movs.length > 0 ? acumulado : []} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 2xl:col-span-1">
          <CardHeader>
            <CardTitle>Gasto por categoría</CardTitle>
            <CardDescription>{periodoLabel(periodo)}</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutGastos data={donutData} total={gastosMes} />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 items-start">
        {/* Estado del aporte del periodo */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield size={16} className="text-indigo-400" /> Aporte de {periodoLabel(periodo)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {aporte ? (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-2xl font-bold tabular-nums">{formatCOP(aporte.total)}</p>
                  <p className="text-xs text-[var(--muted-foreground)] mt-1">
                    Salud {formatCOP(aporte.valorSalud)} · Pensión {formatCOP(aporte.valorPension)}
                  </p>
                </div>
                <Badge variant={aporte.estado === "pagado" ? "success" : "warning"}>
                  {aporte.estado === "pagado" ? "Registrado" : "Pendiente"}
                </Badge>
              </div>
            ) : (
              <p className="text-sm text-[var(--muted-foreground)]">
                Sin aporte registrado para este mes.
              </p>
            )}
            {fuentes.length === 0 && (
              <p className="text-sm text-[var(--muted-foreground)] mt-4 border-t border-[var(--border)] pt-4">
                Empieza en <Link href="/ingresos" className="underline font-medium">Ingresos</Link>:
                registra tu salario y Luka calcula prestaciones, aportes y tu saldo disponible.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
