import { getMovimientos, getCategorias } from "@/server/gastos";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { MovimientoForm } from "./movimiento-form";
import { MovimientoRow } from "./movimiento-row";

export default async function GastosPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const params = await searchParams;
  const periodo = params.periodo ?? periodoActual();
  const [movimientos, categorias] = await Promise.all([
    getMovimientos(periodo),
    getCategorias(),
  ]);

  const gastos = movimientos.filter((m) => m.tipo === "gasto");
  const ingresos = movimientos.filter((m) => m.tipo === "ingreso");
  const totalGastos = gastos.reduce((s, m) => s + m.monto, 0);
  const totalIngresos = ingresos.reduce((s, m) => s + m.monto, 0);

  const catMap = Object.fromEntries(categorias.map((c) => [c.id, c]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Gastos</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">Movimientos de {periodoLabel(periodo)}</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)]">Gastos del mes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-red-500">{formatCOP(totalGastos)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)]">Ingresos registrados</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-green-600">{formatCOP(totalIngresos)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Registrar movimiento</CardTitle>
        </CardHeader>
        <CardContent>
          <MovimientoForm categorias={categorias} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Movimientos</CardTitle>
          <CardDescription>
            {movimientos.length} movimiento{movimientos.length !== 1 ? "s" : ""} en {periodoLabel(periodo)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {movimientos.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-4">
              No hay movimientos este mes. Registra tu primer gasto arriba.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {movimientos.map((m) => (
                <MovimientoRow key={m.id} movimiento={m} categoria={m.categoriaId ? catMap[m.categoriaId] : undefined} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
