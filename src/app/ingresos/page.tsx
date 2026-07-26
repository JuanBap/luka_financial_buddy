import { getFuentes } from "@/server/ingresos";
import { getConfigLegal } from "@/server/configuracion";
import { formatCOP } from "@/lib/money";
import { calcularPrestaciones } from "@/lib/engine/prestaciones";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FuenteForm } from "./fuente-form";
import { FuenteRow } from "./fuente-row";
import { TrendingUp, Gift, PiggyBank, Calendar } from "lucide-react";

export default async function IngresosPage() {
  const [fuentes, config] = await Promise.all([getFuentes(), getConfigLegal()]);

  const activas = fuentes.filter((f) => f.activa);
  const totalMensual = activas.reduce((s, f) => s + f.montoMensual, 0);
  const salarial = activas.find((f) => f.tipo === "salarial");
  const prestaciones = salarial
    ? calcularPrestaciones(salarial.montoMensual, salarial.fechaInicio)
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Ingresos</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">Fuentes de ingreso y prestaciones sociales</p>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <TrendingUp size={14} /> Total mensual
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{formatCOP(totalMensual)}</p>
          </CardContent>
        </Card>
        {prestaciones && (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
                  <Gift size={14} /> Prima causada
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-bold text-blue-600">{formatCOP(prestaciones.primaCausada)}</p>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">Pago jun / dic</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
                  <PiggyBank size={14} /> Cesantías causadas
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-bold text-purple-600">{formatCOP(prestaciones.cesantiasCausadas)}</p>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">Consignación feb {new Date().getFullYear() + 1}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
                  <Calendar size={14} /> Int. cesantías
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-bold text-indigo-600">{formatCOP(prestaciones.interesesCesantias)}</p>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">Pago ene {new Date().getFullYear() + 1}</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Tabla de fuentes */}
      <Card>
        <CardHeader>
          <CardTitle>Fuentes de ingreso</CardTitle>
          <CardDescription>
            Las fuentes salariales generan prima, cesantías y base para aportes.
            Los bonos no salariales (movilidad, alimentación) no generan prestaciones.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activas.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-4">
              No hay fuentes registradas aún.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {activas.map((f) => (
                <FuenteRow key={f.id} fuente={f} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Formulario nueva fuente */}
      <Card>
        <CardHeader>
          <CardTitle>Agregar fuente de ingreso</CardTitle>
        </CardHeader>
        <CardContent>
          <FuenteForm />
        </CardContent>
      </Card>

      {/* Detalle prestaciones */}
      {prestaciones && salarial && (
        <Card>
          <CardHeader>
            <CardTitle>Proyección de prestaciones</CardTitle>
            <CardDescription>Calculado sobre {formatCOP(salarial.montoMensual)} · {prestaciones.diasTrabajados} días trabajados</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-[var(--muted-foreground)]">Prima semestre 1</p>
                <p className="font-semibold">{formatCOP(prestaciones.primaCausada)}</p>
                <p className="text-xs text-[var(--muted-foreground)]">Pago: {prestaciones.fechaPrimaSemestre1}</p>
              </div>
              <div>
                <p className="text-[var(--muted-foreground)]">Prima semestre 2</p>
                <p className="font-semibold">{formatCOP(prestaciones.primaAnticipada)}</p>
                <p className="text-xs text-[var(--muted-foreground)]">Pago: {prestaciones.fechaPrimaSemestre2}</p>
              </div>
              <div>
                <p className="text-[var(--muted-foreground)]">Cesantías acumuladas</p>
                <p className="font-semibold">{formatCOP(prestaciones.cesantiasCausadas)}</p>
                <p className="text-xs text-[var(--muted-foreground)]">Consignación: {prestaciones.fechaCesantiasConsignacion}</p>
              </div>
              <div>
                <p className="text-[var(--muted-foreground)]">Intereses cesantías</p>
                <p className="font-semibold">{formatCOP(prestaciones.interesesCesantias)}</p>
                <p className="text-xs text-[var(--muted-foreground)]">Tasa: 12% anual</p>
              </div>
              <div>
                <p className="text-[var(--muted-foreground)]">Vacaciones (provisión)</p>
                <p className="font-semibold">{formatCOP(prestaciones.vacacionesCausadas)}</p>
                <p className="text-xs text-[var(--muted-foreground)]">15 días hábiles/año</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
