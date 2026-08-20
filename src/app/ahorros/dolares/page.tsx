import { getComprasUsd } from "@/server/inversiones";
import { getTRMActual, getTRMHistorico } from "@/server/cotizaciones";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCOP } from "@/lib/money";
import { PageHeader } from "@/components/page-header";
import { TrmChart } from "@/components/charts/trm-chart";
import { CompraUsdForm } from "./compra-usd-form";
import { CompraUsdRow } from "./compra-usd-row";
import { PiggyBank, DollarSign, TrendingUp, TrendingDown, AlertCircle } from "lucide-react";
import { getResumenPlan } from "@/server/presupuesto";
import { periodoActual } from "@/lib/money";
import { AhorrosTabs } from "../ahorros-tabs";

export default async function DolaresPage() {
  const [compras, trmActual, historico, plan] = await Promise.all([
    getComprasUsd(),
    getTRMActual(),
    getTRMHistorico(90),
    getResumenPlan(periodoActual()),
  ]);

  const totalUsd = compras.reduce((s, c) => s + c.cantidadUsd, 0);
  const invertidoCOP = compras.reduce((s, c) => s + c.cantidadUsd * c.trmCompra, 0);
  const trmPromedioCompra = totalUsd > 0 ? invertidoCOP / totalUsd : null;
  const valorActualCOP = trmActual !== null ? totalUsd * trmActual : null;
  const gananciaCOP = valorActualCOP !== null ? valorActualCOP - invertidoCOP : null;
  const gananciaPct = gananciaCOP !== null && invertidoCOP > 0 ? (gananciaCOP / invertidoCOP) * 100 : null;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={PiggyBank}
        tint="#10b981"
        title="Ahorros"
        subtitle="Tus dólares vs. la TRM oficial"
      >
        <AhorrosTabs activo="dolares" />
      </PageHeader>

      {!trmActual && (
        <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3 text-sm">
          <AlertCircle size={16} className="shrink-0" />
          <span>No se pudo obtener la TRM oficial en este momento. Los valores actuales no se muestran, pero tus compras siguen registradas.</span>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <DollarSign size={14} /> Total en USD
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums">
              US$ {totalUsd.toLocaleString("es-CO", { minimumFractionDigits: 2 })}
            </p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">{compras.length} compra{compras.length !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)]">Tu TRM promedio</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums">
              {trmPromedioCompra ? `$${trmPromedioCompra.toLocaleString("es-CO", { maximumFractionDigits: 0 })}` : "—"}
            </p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">ponderado por monto</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)]">TRM hoy</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums">
              {trmActual ? `$${trmActual.toLocaleString("es-CO", { maximumFractionDigits: 2 })}` : "—"}
            </p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">oficial, datos.gov.co</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              {gananciaCOP !== null && gananciaCOP >= 0 ? (
                <TrendingUp size={14} className="text-green-600" />
              ) : (
                <TrendingDown size={14} className="text-red-500" />
              )}
              Ganancia / pérdida
            </CardTitle>
          </CardHeader>
          <CardContent>
            {gananciaCOP !== null && gananciaPct !== null ? (
              <>
                <p className={`text-xl font-bold tabular-nums ${gananciaCOP >= 0 ? "text-green-600" : "text-red-500"}`}>
                  {gananciaCOP >= 0 ? "+" : ""}
                  {formatCOP(gananciaCOP)}
                </p>
                <p className={`text-xs font-medium mt-1 ${gananciaCOP >= 0 ? "text-green-600" : "text-red-500"}`}>
                  {gananciaPct >= 0 ? "+" : ""}
                  {gananciaPct.toFixed(1)}%
                </p>
              </>
            ) : (
              <p className="text-xl font-bold">—</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>La TRM y el momento en que compraste</CardTitle>
          <CardDescription>
            La línea azul muestra el mercado; cada punto naranja marca una compra tuya. Pasa sobre el punto para recordar la fecha, la tasa y cuánto recibiste.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TrmChart
            data={historico}
            trmPromedioCompra={trmPromedioCompra}
            compras={compras.map((compra) => ({
              id: compra.id,
              fecha: compra.fecha,
              cantidadUsd: compra.cantidadUsd,
              trmCompra: compra.trmCompra,
              nota: compra.nota,
            }))}
          />
        </CardContent>
      </Card>

      {/* Compras */}
      <Card>
        <CardHeader>
          <CardTitle>Tus compras de dólares</CardTitle>
          <CardDescription>Cada compra se valora hoy con la TRM oficial más reciente</CardDescription>
        </CardHeader>
        <CardContent>
          {compras.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-6">
              Aún no registras compras de dólares.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {compras.map((c) => (
                <CompraUsdRow key={c.id} compra={c} trmActual={trmActual} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Registrar compra de dólares</CardTitle>
        </CardHeader>
        <CardContent>
          <CompraUsdForm categorias={plan.categoriasRaiz} gruposMacro={plan.gruposMacro} />
        </CardContent>
      </Card>
    </div>
  );
}
