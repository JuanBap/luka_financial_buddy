import { Landmark, PiggyBank, Plus, Sparkles, Wallet } from "lucide-react";
import { getCuentas, getMovimientosAhorro } from "@/server/ahorros";
import { getResumenPlan } from "@/server/presupuesto";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { formatCOP, periodoActual } from "@/lib/money";
import { DashboardPrivacidadButton, DashboardPrivacidadProvider, DashboardValor } from "@/app/dashboard-privacidad";
import { AhorrosTabs } from "../ahorros-tabs";
import { CuentaCard } from "../cuenta-card";
import { CuentaForm } from "../cuenta-form";

function tasaMensual(ea: number) {
  return Math.pow(1 + ea / 100, 1 / 12) - 1;
}

export default async function CuentasAhorroPage() {
  const [cuentas, movimientos, plan] = await Promise.all([getCuentas(), getMovimientosAhorro(), getResumenPlan(periodoActual())]);
  const categorias = plan.categoriasRaiz.filter((categoria) => categoria.grupoMacro === "ahorro").map(({ id, nombre }) => ({ id, nombre }));
  const total = cuentas.reduce((suma, cuenta) => suma + cuenta.saldo, 0);
  const liquidezHoy = cuentas.filter((cuenta) => cuenta.disponibilidadDias === 0).reduce((suma, cuenta) => suma + cuenta.saldo, 0);
  const rendimientoEstimado = cuentas.reduce((suma, cuenta) => suma + Math.round(cuenta.saldo * tasaMensual(cuenta.tasaEa)), 0);
  const ultimoPorCuenta = new Map<number, (typeof movimientos)[number]>();
  for (const movimiento of movimientos) if (!ultimoPorCuenta.has(movimiento.cuentaId)) ultimoPorCuenta.set(movimiento.cuentaId, movimiento);

  return (
    <DashboardPrivacidadProvider>
      <div className="space-y-6">
        <PageHeader icon={PiggyBank} tint="#10b981" title="Ahorros" subtitle="Administra dónde vive tu plata sin perder el rastro de ningún movimiento">
          <DashboardPrivacidadButton />
          <AhorrosTabs activo="cuentas" />
        </PageHeader>

        {cuentas.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><Landmark size={14} />Saldo en cuentas</CardTitle></CardHeader><CardContent><p className="text-xl font-bold tabular-nums"><DashboardValor>{formatCOP(total)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]">en {cuentas.length} cuenta{cuentas.length === 1 ? "" : "s"}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><Wallet size={14} />Disponible hoy</CardTitle></CardHeader><CardContent><p className="text-xl font-bold tabular-nums"><DashboardValor>{formatCOP(liquidezHoy)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]">sin esperar un retiro</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"><Sparkles size={14} />Rendimiento estimado</CardTitle></CardHeader><CardContent><p className="text-xl font-bold tabular-nums text-emerald-600"><DashboardValor>+{formatCOP(rendimientoEstimado)}</DashboardValor></p><p className="mt-1 text-xs text-[var(--muted-foreground)]">al mes según las tasas registradas</p></CardContent></Card>
          </div>
        )}

        {cuentas.length > 0 ? (
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            {cuentas.map((cuenta) => {
              const ultimo = ultimoPorCuenta.get(cuenta.id);
              return <CuentaCard key={cuenta.id} cuenta={cuenta} cuentas={cuentas} categorias={categorias} ultimoMovimiento={ultimo ? { fecha: ultimo.fecha, tipo: ultimo.tipo, monto: ultimo.monto, nota: ultimo.nota } : null} />;
            })}
          </div>
        ) : (
          <Card><CardContent className="py-12 text-center"><PiggyBank size={34} className="mx-auto text-[var(--muted-foreground)]" /><p className="mt-3 font-medium">Aún no registras dónde guardas tu plata</p><p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted-foreground)]">Crea una cuenta para conectar los aportes del presupuesto con el lugar donde realmente quedaron.</p></CardContent></Card>
        )}

        <Card>
          <details className="group" open={cuentas.length === 0}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-6"><div><h2 className="flex items-center gap-2 font-semibold"><Plus size={16} />Crear una cuenta</h2><p className="mt-1 text-sm text-[var(--muted-foreground)]">Define su propósito, disponibilidad y el sobre que la alimenta.</p></div><span className="text-sm font-medium text-emerald-600 group-open:hidden">Abrir</span><span className="hidden text-sm font-medium text-emerald-600 group-open:inline">Cerrar</span></summary>
            <CardContent className="border-t border-[var(--border)] pt-6"><CuentaForm categorias={categorias} /></CardContent>
          </details>
        </Card>
      </div>
    </DashboardPrivacidadProvider>
  );
}
