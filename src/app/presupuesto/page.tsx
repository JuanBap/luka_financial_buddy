import { getResumenPlan } from "@/server/presupuesto";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { PresupuestoEditor, type CategoriaPlan } from "./presupuesto-editor";
import { SankeyFlujo, type FlujoNodo, type FlujoLink } from "@/components/charts/sankey-flujo";
import { PeriodoNav } from "@/components/periodo-nav";
import { PageHeader } from "@/components/page-header";
import { Wallet, Shield, CreditCard, PiggyBank, Target } from "lucide-react";

const NECESIDADES = new Set(["Vivienda", "Alimentación", "Transporte", "Salud", "Educación"]);

export default async function PresupuestoPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const params = await searchParams;
  const periodo = params.periodo ?? periodoActual();
  const esMesActual = periodo === periodoActual();
  const plan = await getResumenPlan(periodo);

  const hoy = new Date();
  const [anio, mes] = periodo.split("-").map(Number);
  const diasMes = new Date(anio, mes, 0).getDate();
  const diasTranscurridos = esMesActual ? hoy.getDate() : diasMes;

  const items: CategoriaPlan[] = plan.categoriasRaiz.map((c) => ({
    ...c,
    grupo: NECESIDADES.has(c.nombre) ? "necesidad" : "gusto",
  }));

  // Sankey: Ingreso → obligaciones + sobres + libre
  const nodes: FlujoNodo[] = [{ name: "Ingreso", color: "#22c55e" }];
  const links: FlujoLink[] = [];

  if (plan.ingresoFijo > 0) {
    const agregar = (name: string, color: string, value: number) => {
      if (value <= 0) return;
      nodes.push({ name, color });
      links.push({ source: 0, target: nodes.length - 1, value });
    };

    if (!plan.ingresoEsManual) {
      agregar("Aportes", "#6366f1", plan.aporteTotal);
    }
    agregar("Deudas (cuotas)", "#f97316", plan.cuotasDeudas);

    let asignadoTotal = 0;
    for (const c of items) {
      if (c.presupuesto > 0) {
        agregar(c.nombre, c.color, c.presupuesto);
        asignadoTotal += c.presupuesto;
      }
    }

    const libre = plan.disponible - asignadoTotal;
    agregar("Libre / ahorro", "#10b981", libre);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Target}
        tint="#0ea5e9"
        title="Presupuesto"
        subtitle={`Diseña el plan de ${periodoLabel(periodo)} con sobres por categoría`}
      >
        <PeriodoNav periodo={periodo} basePath="/presupuesto" />
      </PageHeader>

      {/* Desglose del disponible */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <Wallet size={14} /> {plan.ingresoEsManual ? "Ingreso neto" : "Ingreso fijo"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums">{formatCOP(plan.ingresoFijo)}</p>
            {plan.ingresoEsRegistrado ? (
              <p className="text-xs text-[var(--muted-foreground)] mt-1">lo que registraste este mes</p>
            ) : plan.ingresoEsManual ? (
              <p className="text-xs text-[var(--muted-foreground)] mt-1">definido manualmente</p>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <Shield size={14} /> Aportes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {plan.ingresoEsManual ? (
              <>
                <p className="text-xl font-bold tabular-nums text-[var(--muted-foreground)]">—</p>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">ya incluido en tu neto</p>
              </>
            ) : (
              <p className="text-xl font-bold tabular-nums text-indigo-400">−{formatCOP(plan.aporteTotal)}</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <CreditCard size={14} /> Cuotas de deudas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums text-orange-400">−{formatCOP(plan.cuotasDeudas)}</p>
          </CardContent>
        </Card>
        <Card className="border-green-300 dark:border-green-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <PiggyBank size={14} /> Disponible real
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums text-green-600">{formatCOP(plan.disponible)}</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">para presupuestar</p>
          </CardContent>
        </Card>
      </div>

      {/* Sankey */}
      <Card>
        <CardHeader>
          <CardTitle>Flujo de tu plata</CardTitle>
          <CardDescription>
            De tu ingreso salen primero las obligaciones (aportes y cuotas); el resto se reparte en tus sobres
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SankeyFlujo nodes={nodes} links={links} />
        </CardContent>
      </Card>

      {/* Editor de sobres */}
      <Card>
        <CardHeader>
          <CardTitle>Sobres por categoría</CardTitle>
          <CardDescription>
            Asigna un monto a cada categoría. Luka te muestra en vivo cuánto queda libre y cómo se compara con la regla 50/30/20.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PresupuestoEditor
            items={items}
            disponible={plan.disponible}
            periodo={periodo}
            esMesActual={esMesActual}
            diasTranscurridos={diasTranscurridos}
            diasMes={diasMes}
          />
        </CardContent>
      </Card>
    </div>
  );
}
