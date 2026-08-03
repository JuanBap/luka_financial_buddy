import { getAhorrosPendientes, getCuentas } from "@/server/ahorros";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCOP } from "@/lib/money";
import { CuentaCard } from "./cuenta-card";
import { CuentaForm } from "./cuenta-form";
import { ProyeccionAhorros } from "@/components/charts/proyeccion-ahorros";
import { PiggyBank, TrendingUp, Award } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { TabsVista } from "@/components/tabs-vista";
import { AhorrosPendientes } from "./ahorros-pendientes";
import { getResumenPlan } from "@/server/presupuesto";
import { periodoActual } from "@/lib/money";

function tasaMensual(ea: number): number {
  return Math.pow(1 + ea / 100, 1 / 12) - 1;
}

export default async function AhorrosPage() {
  const [cuentas, pendientes, plan] = await Promise.all([getCuentas(), getAhorrosPendientes(), getResumenPlan(periodoActual())]);

  const total = cuentas.reduce((s, c) => s + c.saldo, 0);
  const rendimientoMes = cuentas.reduce((s, c) => s + Math.round(c.saldo * tasaMensual(c.tasaEa)), 0);
  const mejor = cuentas.length > 0
    ? cuentas.reduce((a, b) => (b.tasaEa > a.tasaEa ? b : a))
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={PiggyBank}
        tint="#10b981"
        title="Ahorros"
        subtitle="Dónde vive tu plata guardada y cuánto te rinde"
      >
        <TabsVista
          activo="cuentas"
          opciones={[
            { value: "cuentas", label: "Cuentas", href: "/ahorros" },
            { value: "dolares", label: "Dólares", href: "/ahorros/dolares" },
            { value: "acciones", label: "Acciones", href: "/ahorros/acciones" },
          ]}
        />
      </PageHeader>

      {/* Stats */}
      {cuentas.length > 0 && (
        <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
                <PiggyBank size={14} /> Total ahorrado
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold tabular-nums">{formatCOP(total)}</p>
              <p className="text-xs text-[var(--muted-foreground)] mt-1">
                en {cuentas.length} cuenta{cuentas.length !== 1 ? "s" : ""}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
                <TrendingUp size={14} /> Rendimiento estimado
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold tabular-nums text-emerald-500">
                +{formatCOP(rendimientoMes)}
              </p>
              <p className="text-xs text-[var(--muted-foreground)] mt-1">al mes, sin mover un dedo</p>
            </CardContent>
          </Card>
          {mejor && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
                  <Award size={14} /> Tu mejor tasa
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-bold tabular-nums">{mejor.tasaEa}% E.A.</p>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">{mejor.nombre}</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Proyección */}
      {cuentas.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Tu plata en 12 meses</CardTitle>
            <CardDescription>
              Proyección con interés compuesto según la tasa de cada cuenta. Mueve el slider para simular un ahorro mensual.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProyeccionAhorros
              cuentas={cuentas.map((c) => ({
                nombre: c.nombre,
                color: c.color,
                saldo: c.saldo,
                tasaEa: c.tasaEa,
              }))}
            />
          </CardContent>
        </Card>
      )}

      {pendientes.length > 0 && (
        <Card className="border-sky-200 dark:border-sky-900">
          <CardHeader><CardTitle>Dinero por clasificar</CardTitle><CardDescription>Ya salió de tu presupuesto; elige ahora en qué cuenta de ahorro o inversión lo vas a guardar.</CardDescription></CardHeader>
          <CardContent><AhorrosPendientes pendientes={pendientes} cuentas={cuentas} categorias={plan.categoriasRaiz} gruposMacro={plan.gruposMacro} /></CardContent>
        </Card>
      )}

      {/* Cuentas */}
      {cuentas.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
          {cuentas.map((c) => (
            <CuentaCard key={c.id} cuenta={c} />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <PiggyBank size={32} className="mx-auto text-[var(--muted-foreground)]" />
            <p className="font-medium">Aún no registras dónde guardas tu plata</p>
            <p className="text-sm text-[var(--muted-foreground)] max-w-md mx-auto">
              Agrega tus cuentas — Nu, bolsillos de Bancolombia, CDTs, fondos — con su tasa de
              rendimiento, y Luka te mostrará cuánto ganas cada mes y cuánto tendrás en un año.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Nueva cuenta */}
      <Card>
        <CardHeader>
          <CardTitle>Agregar cuenta de ahorro</CardTitle>
          <CardDescription>
            La tasa E.A. aparece en la app de tu banco (ej: Nu ~13%, cuenta tradicional ~0.2%)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CuentaForm />
        </CardContent>
      </Card>
    </div>
  );
}
