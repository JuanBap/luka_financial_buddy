import { getPresupuestos, getGastoPorCategoria } from "@/server/presupuesto";
import { getCategorias } from "@/server/gastos";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { PresupuestoForm } from "./presupuesto-form";

export default async function PresupuestoPage() {
  const periodo = periodoActual();
  const [presupuestos, gastosCat, categorias] = await Promise.all([
    getPresupuestos(periodo),
    getGastoPorCategoria(periodo),
    getCategorias(),
  ]);

  const catMap = Object.fromEntries(categorias.map((c) => [c.id, c]));
  const presMap = Object.fromEntries(presupuestos.map((p) => [p.categoriaId, p.monto]));
  const gastoMap = Object.fromEntries(gastosCat.map((g) => [g.categoriaId, g.total]));

  const padres = categorias.filter((c) => !c.padreId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Presupuesto</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">{periodoLabel(periodo)}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ejecutado por categoría</CardTitle>
          <CardDescription>Gasto real vs presupuesto asignado</CardDescription>
        </CardHeader>
        <CardContent>
          {padres.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-4">No hay categorías.</p>
          ) : (
            <div className="space-y-4">
              {padres.map((cat) => {
                const presupuesto = presMap[cat.id] ?? 0;
                const gasto = gastoMap[cat.id] ?? 0;
                const pct = presupuesto > 0 ? Math.min((gasto / presupuesto) * 100, 100) : 0;
                const sobrepasa = presupuesto > 0 && gasto > presupuesto;
                const cercano = presupuesto > 0 && pct >= 80 && !sobrepasa;

                return (
                  <div key={cat.id}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="text-sm font-medium">{cat.nombre}</span>
                      </div>
                      <div className="text-right">
                        <span className={`text-sm font-semibold ${sobrepasa ? "text-red-500" : ""}`}>
                          {formatCOP(gasto)}
                        </span>
                        {presupuesto > 0 && (
                          <span className="text-xs text-[var(--muted-foreground)]"> / {formatCOP(presupuesto)}</span>
                        )}
                      </div>
                    </div>
                    {presupuesto > 0 && (
                      <div className="w-full bg-[var(--muted)] rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-all ${
                            sobrepasa ? "bg-red-500" : cercano ? "bg-yellow-500" : "bg-green-500"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Asignar presupuesto</CardTitle>
          <CardDescription>Define cuánto quieres gastar por categoría este mes</CardDescription>
        </CardHeader>
        <CardContent>
          <PresupuestoForm categorias={padres} presupuestos={presupuestos} periodo={periodo} />
        </CardContent>
      </Card>
    </div>
  );
}
