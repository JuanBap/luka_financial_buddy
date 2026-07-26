import { getAportes, generarAporte } from "@/server/aportes";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { AporteAcciones } from "./aporte-acciones";
import { Shield, AlertCircle, CheckCircle2 } from "lucide-react";

export default async function AportesPage() {
  const periodo = periodoActual();

  let aporteActual;
  try {
    aporteActual = await generarAporte(periodo);
  } catch {
    aporteActual = null;
  }

  const todos = await getAportes();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Aportes</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">Planilla PILA mensual</p>
      </div>

      {/* Aporte del mes actual */}
      {aporteActual ? (
        <Card className={aporteActual.estado === "pendiente" ? "border-yellow-300" : "border-green-300"}>
          <CardHeader>
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  {aporteActual.estado === "pendiente" ? (
                    <AlertCircle size={18} className="text-yellow-600" />
                  ) : (
                    <CheckCircle2 size={18} className="text-green-600" />
                  )}
                  Planilla {periodoLabel(periodo)}
                </CardTitle>
                <CardDescription>
                  Fecha límite: {aporteActual.fechaLimite}
                  {aporteActual.fechaPago && ` · Pagado: ${aporteActual.fechaPago}`}
                </CardDescription>
              </div>
              <Badge variant={aporteActual.estado === "pagado" ? "success" : "warning"}>
                {aporteActual.estado === "pagado" ? "Pagado" : "Pendiente"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div>
                <p className="text-xs text-[var(--muted-foreground)]">IBC</p>
                <p className="font-semibold">{formatCOP(aporteActual.ibc)}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--muted-foreground)]">Salud (12.5%)</p>
                <p className="font-semibold">{formatCOP(aporteActual.valorSalud)}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--muted-foreground)]">Pensión (16%)</p>
                <p className="font-semibold">{formatCOP(aporteActual.valorPension)}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--muted-foreground)]">Total</p>
                <p className="text-lg font-bold">{formatCOP(aporteActual.total)}</p>
              </div>
            </div>
            {aporteActual.estado === "pendiente" && (
              <AporteAcciones aporteId={aporteActual.id} />
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-6">
            <p className="text-sm text-[var(--muted-foreground)] text-center">
              No se pudo calcular el aporte. Ve a <strong>Configuración</strong> para configurar tu perfil e ingresos.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Historial */}
      {todos.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Historial de aportes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-[var(--border)]">
              {todos.filter((a) => a.periodo !== periodo).map((aporte) => (
                <div key={aporte.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <Shield size={16} className="text-indigo-500" />
                    <div>
                      <p className="text-sm font-medium">{periodoLabel(aporte.periodo)}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        IBC: {formatCOP(aporte.ibc)}
                        {aporte.fechaPago && ` · Pagado: ${aporte.fechaPago}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-sm">{formatCOP(aporte.total)}</span>
                    <Badge variant={aporte.estado === "pagado" ? "success" : "warning"}>
                      {aporte.estado === "pagado" ? "Pagado" : "Pendiente"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
