import { getResumenPlan } from "@/server/presupuesto";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { PresupuestoEditor, type CategoriaPlan } from "./presupuesto-editor";
import { GastoPresupuestoChart } from "@/components/charts/gasto-presupuesto-chart";
import { PageHeader } from "@/components/page-header";
import { Wallet, CreditCard, PiggyBank, Target } from "lucide-react";

export default async function PresupuestoPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const params = await searchParams;
  const periodo = params.periodo ?? periodoActual();
  const plan = await getResumenPlan(periodo);

  const items: CategoriaPlan[] = plan.categoriasRaiz.map((c) => ({
    ...c,
    grupo: c.grupoMacro,
  }));

  const categoriasConSobre = items
    .filter((item) => item.presupuesto > 0 || item.gastado > 0)
    .map((item) => ({
      nombre: item.nombre,
      gastado: item.gastado,
      presupuesto: item.presupuesto,
      visual: Math.max(item.presupuesto, item.gastado),
      color: item.color,
    }));
  const gastadoTotal = plan.gastoTotalPeriodo;
  const disponibleParaGastar = plan.disponible - gastadoTotal;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Target}
        tint="#0ea5e9"
        title="Presupuesto"
        subtitle={`Diseña el plan de ${periodoLabel(periodo)} con sobres por categoría`}
      />

      {/* Resumen del presupuesto */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <Wallet size={14} /> Disponible real
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums">{formatCOP(plan.disponible)}</p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">máximo para presupuestar</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <CreditCard size={14} /> Ya gastaste
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums">{formatCOP(gastadoTotal)}</p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">movimientos registrados</p>
            {plan.gastoSinCategoria > 0 && <p className="mt-1 text-[11px] text-amber-500">{formatCOP(plan.gastoSinCategoria)} pendientes de clasificar</p>}
          </CardContent>
        </Card>
        <Card className={disponibleParaGastar < 0 ? "border-red-300 dark:border-red-800" : "border-green-300 dark:border-green-800"}>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <PiggyBank size={14} /> {disponibleParaGastar >= 0 ? "Disponible para gastar" : "Gastaste de más"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-xl font-bold tabular-nums ${disponibleParaGastar < 0 ? "text-red-500" : "text-green-600"}`}>{formatCOP(Math.abs(disponibleParaGastar))}</p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">después de tus gastos</p>
          </CardContent>
        </Card>
      </div>

      {/* Gasto por categoría */}
      <Card>
        <CardHeader>
          <CardTitle>Flujo de tu plata</CardTitle>
          <CardDescription>
            La parte tenue es tu tope; el color sólido es lo que llevas gastado
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GastoPresupuestoChart data={categoriasConSobre} />
        </CardContent>
      </Card>

      <PresupuestoEditor
        key={periodo}
        items={items}
        gruposMacro={plan.gruposMacro}
        disponible={plan.disponible}
        periodo={periodo}
      />
    </div>
  );
}
