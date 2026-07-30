import { getFacturas, getFacturaPagosPeriodo, getProximosVencimientos } from "@/server/facturas";
import { getCategorias } from "@/server/gastos";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { PageHeader } from "@/components/page-header";
import { FacturaForm } from "./factura-form";
import { FacturaRow } from "./factura-row";
import { FacturaPagoCard } from "./factura-pago-card";
import { Receipt, AlertCircle, CalendarClock } from "lucide-react";

function diasFaltantes(fechaISO: string): number {
  const hoy = new Date().toISOString().split("T")[0];
  const d1 = new Date(hoy + "T00:00:00");
  const d2 = new Date(fechaISO + "T00:00:00");
  return Math.ceil((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
}

function labelFechaCorta(fechaISO: string): string {
  const d = new Date(fechaISO + "T00:00:00");
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d.getDate()} ${meses[d.getMonth()]} ${d.getFullYear()}`;
}

export default async function RecibosPage() {
  const periodo = periodoActual();
  const [pagosMes, facturas, categorias, proximos] = await Promise.all([
    getFacturaPagosPeriodo(periodo),
    getFacturas(),
    getCategorias(),
    getProximosVencimientos(6),
  ]);

  const pendientes = pagosMes.filter((p) => p.pago.estado === "pendiente");
  const totalPendiente = pendientes.reduce((s, p) => s + p.pago.montoMiParte, 0);

  const proximosFuturos = proximos.filter((p) => p.periodo !== periodo);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Receipt}
        tint="#f59e0b"
        title="Recibos"
        subtitle="Servicios recurrentes y facturas compartidas"
      />

      {/* Stats */}
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <AlertCircle size={14} /> Pendiente este mes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums text-amber-500">{formatCOP(totalPendiente)}</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              {pendientes.length} recibo{pendientes.length !== 1 ? "s" : ""} sin pagar
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <Receipt size={14} /> Facturan en {periodoLabel(periodo)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tabular-nums">{pagosMes.length}</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">de {facturas.length} recibo{facturas.length !== 1 ? "s" : ""} registrado{facturas.length !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <CalendarClock size={14} /> Próximo vencimiento
            </CardTitle>
          </CardHeader>
          <CardContent>
            {proximosFuturos[0] ? (
              <>
                <p className="text-xl font-bold">{proximosFuturos[0].factura.nombre}</p>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">{labelFechaCorta(proximosFuturos[0].fechaVencimiento)}</p>
              </>
            ) : (
              <p className="text-xl font-bold">—</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recibos de este mes */}
      <Card>
        <CardHeader>
          <CardTitle>Recibos de {periodoLabel(periodo)}</CardTitle>
          <CardDescription>
            Solo aparecen los recibos cuyo ciclo de facturación cae este mes
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pagosMes.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-6">
              Ningún recibo factura este mes. Si tienes uno bimestral, revisa &quot;Próximos vencimientos&quot; para saber cuándo vuelve.
            </p>
          ) : (
            <div className="space-y-3">
              {pagosMes.map(({ factura, pago }) => (
                <FacturaPagoCard key={pago.id} factura={factura} pago={pago} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Próximos vencimientos */}
      {proximosFuturos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock size={16} className="text-[var(--muted-foreground)]" />
              Próximos vencimientos
            </CardTitle>
            <CardDescription>
              Útil para los recibos que no llegan todos los meses, como uno bimestral
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {proximosFuturos.slice(0, 6).map((p, i) => (
                <div
                  key={`${p.factura.id}-${p.periodo}-${i}`}
                  className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3"
                >
                  <div>
                    <p className="text-sm font-medium">{p.factura.nombre}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">{labelFechaCorta(p.fechaVencimiento)}</p>
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)] tabular-nums">
                    en {diasFaltantes(p.fechaVencimiento)} días
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Gestión de recibos registrados */}
      <Card>
        <CardHeader>
          <CardTitle>Tus recibos registrados</CardTitle>
          <CardDescription>Configura cada servicio con su frecuencia real de facturación</CardDescription>
        </CardHeader>
        <CardContent>
          {facturas.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-4">
              Aún no registras recibos.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {facturas.map((f) => (
                <FacturaRow key={f.id} factura={f} categorias={categorias} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Agregar recibo</CardTitle>
        </CardHeader>
        <CardContent>
          <FacturaForm categorias={categorias} />
        </CardContent>
      </Card>
    </div>
  );
}
