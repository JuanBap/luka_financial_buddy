import { getAcciones, getTodasComprasAccion } from "@/server/inversiones";
import { getPrecioAccion } from "@/server/cotizaciones";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { TabsVista } from "@/components/tabs-vista";
import { AccionForm } from "./accion-form";
import { AccionCard } from "./accion-card";
import { PiggyBank, LineChart, TrendingUp, TrendingDown } from "lucide-react";
import type { CompraAccion } from "@/db/schema";

function formatUsd(v: number): string {
  return `US$ ${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default async function AccionesPage() {
  const [acciones, todasCompras] = await Promise.all([getAcciones(), getTodasComprasAccion()]);

  const cotizaciones = await Promise.all(
    acciones.map((a) => getPrecioAccion(a.ticker))
  );

  const comprasPorAccion = new Map<number, CompraAccion[]>();
  for (const c of todasCompras) {
    const lista = comprasPorAccion.get(c.accionId) ?? [];
    lista.push(c);
    comprasPorAccion.set(c.accionId, lista);
  }

  let invertidoTotal = 0;
  let valorActualTotal = 0;
  let algunPrecioFaltante = false;

  const filas = acciones.map((accion, i) => {
    const compras = comprasPorAccion.get(accion.id) ?? [];
    const cotizacion = cotizaciones[i];
    const totalAcciones = compras.reduce((s, c) => s + c.cantidad, 0);
    const invertido = compras.reduce((s, c) => s + c.cantidad * c.precioCompra, 0);
    invertidoTotal += invertido;
    if (cotizacion) {
      valorActualTotal += totalAcciones * cotizacion.precio;
    } else {
      algunPrecioFaltante = true;
    }
    return { accion, compras, cotizacion };
  });

  const gananciaTotal = valorActualTotal - invertidoTotal;
  const gananciaPctTotal = invertidoTotal > 0 ? (gananciaTotal / invertidoTotal) * 100 : null;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={PiggyBank}
        tint="#10b981"
        title="Ahorros"
        subtitle="Tu portafolio de acciones con precios en vivo"
      >
        <TabsVista
          activo="acciones"
          opciones={[
            { value: "cuentas", label: "Cuentas", href: "/ahorros" },
            { value: "dolares", label: "Dólares", href: "/ahorros/dolares" },
            { value: "acciones", label: "Acciones", href: "/ahorros/acciones" },
          ]}
        />
      </PageHeader>

      {/* Stats */}
      {acciones.length > 0 && (
        <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[var(--muted-foreground)]">Invertido</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold tabular-nums">{formatUsd(invertidoTotal)}</p>
              <p className="text-xs text-[var(--muted-foreground)] mt-1">{acciones.length} ticker{acciones.length !== 1 ? "s" : ""}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
                <LineChart size={14} /> Valor actual
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold tabular-nums">{formatUsd(valorActualTotal)}</p>
              {algunPrecioFaltante && (
                <p className="text-xs text-amber-600 mt-1">algunos precios no disponibles</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
                {gananciaTotal >= 0 ? (
                  <TrendingUp size={14} className="text-green-600" />
                ) : (
                  <TrendingDown size={14} className="text-red-500" />
                )}
                Ganancia / pérdida
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className={`text-xl font-bold tabular-nums ${gananciaTotal >= 0 ? "text-green-600" : "text-red-500"}`}>
                {gananciaTotal >= 0 ? "+" : ""}
                {formatUsd(gananciaTotal)}
              </p>
              {gananciaPctTotal !== null && (
                <p className={`text-xs font-medium mt-1 ${gananciaTotal >= 0 ? "text-green-600" : "text-red-500"}`}>
                  {gananciaPctTotal >= 0 ? "+" : ""}
                  {gananciaPctTotal.toFixed(1)}%
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Portafolio */}
      {filas.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4 items-start">
          {filas.map(({ accion, compras, cotizacion }) => (
            <AccionCard
              key={accion.id}
              accion={accion}
              compras={compras}
              precioActual={cotizacion?.precio ?? null}
              moneda={cotizacion?.moneda ?? null}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <LineChart size={32} className="mx-auto text-[var(--muted-foreground)]" />
            <p className="font-medium">Aún no registras acciones</p>
            <p className="text-sm text-[var(--muted-foreground)] max-w-md mx-auto">
              Agrega tus compras con el ticker (ej: AAPL, MSFT) y Luka trae el precio actual
              de Yahoo Finance para calcular tu ganancia o pérdida.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Registrar compra de acciones</CardTitle>
          <CardDescription>Los precios se consultan en vivo, sin necesidad de llave de API</CardDescription>
        </CardHeader>
        <CardContent>
          <AccionForm />
        </CardContent>
      </Card>
    </div>
  );
}
