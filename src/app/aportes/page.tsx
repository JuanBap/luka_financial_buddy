import { getAportes, generarAporte, getPerfil } from "@/server/aportes";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { AporteAcciones } from "./aporte-acciones";
import { Shield, AlertCircle, CheckCircle2, Info } from "lucide-react";

export default async function AportesPage() {
  const periodo = periodoActual();
  const perfilData = await getPerfil();
  const esEmpleado = perfilData?.esquemaAportes === "empleado";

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
        <p className="text-sm text-[var(--muted-foreground)] mt-1">
          {esEmpleado ? "Descuentos de nómina (contrato dependiente)" : "Planilla PILA mensual (independiente)"}
        </p>
      </div>

      {/* Banner explicativo para empleados */}
      {esEmpleado && (
        <div className="flex gap-2.5 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg p-4 text-sm">
          <Info size={16} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-medium mb-0.5">Contrato dependiente — tu empleador paga la mayor parte</p>
            <p className="text-blue-700">
              A ti te descuentan <strong>4% salud + 4% pensión</strong> de tu salario.
              Tu empleador paga el resto (8.5% salud + 12% pensión). El valor de abajo es <strong>lo que te descuentan</strong> de tu nómina.
            </p>
          </div>
        </div>
      )}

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
                  {esEmpleado ? "Descuento de nómina" : "Planilla"} {periodoLabel(periodo)}
                </CardTitle>
                <CardDescription>
                  {esEmpleado
                    ? `Salario base: ${formatCOP(aporteActual.ibc)}`
                    : `IBC: ${formatCOP(aporteActual.ibc)}`}
                  {aporteActual.fechaPago && ` · Registrado: ${aporteActual.fechaPago}`}
                </CardDescription>
              </div>
              <Badge variant={aporteActual.estado === "pagado" ? "success" : "warning"}>
                {aporteActual.estado === "pagado" ? "Registrado" : "Pendiente"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Tu parte */}
            <div>
              <p className="text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide mb-2">
                {esEmpleado ? "Tu descuento (empleado)" : "Tu aporte"}
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Salud ({esEmpleado ? "4%" : "12.5%"})
                  </p>
                  <p className="font-semibold">{formatCOP(aporteActual.valorSalud)}</p>
                </div>
                <div>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Pensión ({esEmpleado ? "4%" : "16%"})
                  </p>
                  <p className="font-semibold">{formatCOP(aporteActual.valorPension)}</p>
                </div>
                {aporteActual.valorArl > 0 && (
                  <div>
                    <p className="text-xs text-[var(--muted-foreground)]">ARL</p>
                    <p className="font-semibold">{formatCOP(aporteActual.valorArl)}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-[var(--muted-foreground)]">Total descuento</p>
                  <p className="text-lg font-bold">{formatCOP(aporteActual.total)}</p>
                </div>
              </div>
            </div>

            {/* Lo que paga el empleador (solo para empleados, informativo) */}
            {esEmpleado && aporteActual.ibc > 0 && (
              <div className="border-t border-[var(--border)] pt-4">
                <p className="text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide mb-2">
                  Aporte empleador (informativo, no sale de tu bolsillo)
                </p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 opacity-60">
                  <div>
                    <p className="text-xs text-[var(--muted-foreground)]">Salud (8.5%)</p>
                    <p className="font-medium">{formatCOP(Math.round(aporteActual.ibc * 0.085))}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--muted-foreground)]">Pensión (12%)</p>
                    <p className="font-medium">{formatCOP(Math.round(aporteActual.ibc * 0.12))}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--muted-foreground)]">ARL (empleador)</p>
                    <p className="font-medium">según nivel riesgo</p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--muted-foreground)]">Total empleador</p>
                    <p className="font-medium">
                      {formatCOP(Math.round(aporteActual.ibc * 0.085) + Math.round(aporteActual.ibc * 0.12))}+
                    </p>
                  </div>
                </div>
              </div>
            )}

            {aporteActual.estado === "pendiente" && (
              <div className="pt-2">
                <AporteAcciones aporteId={aporteActual.id} esEmpleado={esEmpleado} />
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-6">
            <p className="text-sm text-[var(--muted-foreground)] text-center">
              No se pudo calcular el aporte. Ve a <strong>Ingresos</strong> para registrar tu salario y a <strong>Configuración</strong> para ajustar tu perfil.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Historial */}
      {todos.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Historial</CardTitle>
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
                        Base: {formatCOP(aporte.ibc)}
                        {aporte.fechaPago && ` · ${aporte.fechaPago}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-sm">{formatCOP(aporte.total)}</span>
                    <Badge variant={aporte.estado === "pagado" ? "success" : "warning"}>
                      {aporte.estado === "pagado" ? "Registrado" : "Pendiente"}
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
