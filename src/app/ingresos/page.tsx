import { getFuentes } from "@/server/ingresos";
import { getMovimientos, getCategorias } from "@/server/gastos";
import { formatCOP, periodoActual, periodoLabel } from "@/lib/money";
import { calcularPrestaciones } from "@/lib/engine/prestaciones";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FuenteForm } from "./fuente-form";
import { FuenteRow } from "./fuente-row";
import { ExtraForm } from "./extra-form";
import { PagoRecibidoForm } from "./pago-recibido-form";
import { MovimientoRow } from "../gastos/movimiento-row";
import { TrendingUp, Gift, PiggyBank, Percent, CalendarClock, Sparkles, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";

const PALETA = ["#10b981", "#3b82f6", "#8b5cf6", "#f59e0b", "#ec4899", "#14b8a6"];

function proximaFecha(mes: number, dia: number, hoy: Date): Date {
  const anio = hoy.getFullYear();
  const fecha = new Date(anio, mes - 1, dia);
  if (fecha < hoy) return new Date(anio + 1, mes - 1, dia);
  return fecha;
}

function labelFecha(d: Date): string {
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d.getDate()} ${meses[d.getMonth()]} ${d.getFullYear()}`;
}

function diasFaltantes(d: Date, hoy: Date): number {
  return Math.ceil((d.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

export default async function IngresosPage() {
  const periodo = periodoActual();
  const [fuentes, movsMes, categorias] = await Promise.all([getFuentes(), getMovimientos(periodo), getCategorias()]);
  const extras = movsMes.filter((m) => m.tipo === "ingreso");
  const totalExtras = extras.reduce((s, m) => s + m.monto, 0);
  const activas = fuentes.filter((f) => f.activa);
  const totalMensual = activas.reduce((s, f) => s + f.montoMensual, 0);
  const salarial = activas.find((f) => f.tipo === "salarial");
  const prestaciones = salarial
    ? calcularPrestaciones(salarial.montoMensual, salarial.fechaInicio)
    : null;

  const hoy = new Date();
  const calendario = salarial
    ? [
        {
          nombre: "Prima de servicios",
          detalle: "primer semestre",
          fecha: proximaFecha(6, 30, hoy),
          monto: Math.round(salarial.montoMensual / 2),
          icono: Gift,
          color: "#3b82f6",
        },
        {
          nombre: "Prima de servicios",
          detalle: "segundo semestre",
          fecha: proximaFecha(12, 20, hoy),
          monto: Math.round(salarial.montoMensual / 2),
          icono: Gift,
          color: "#3b82f6",
        },
        {
          nombre: "Intereses de cesantías",
          detalle: "te los pagan directo",
          fecha: proximaFecha(1, 31, hoy),
          monto: Math.round(salarial.montoMensual * 0.12),
          icono: Percent,
          color: "#8b5cf6",
        },
        {
          nombre: "Cesantías",
          detalle: "consignadas a tu fondo",
          fecha: proximaFecha(2, 14, hoy),
          monto: salarial.montoMensual,
          icono: PiggyBank,
          color: "#10b981",
        },
      ].sort((a, b) => a.fecha.getTime() - b.fecha.getTime())
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={TrendingUp}
        tint="#22c55e"
        title="Ingresos"
        subtitle="Fuentes de ingreso y prestaciones sociales"
      />

      {/* Registrar pago neto recibido */}
      <Card className="border-emerald-300 dark:border-emerald-800">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet size={16} className="text-emerald-500" />
            ¿Cuánto te llegó este mes?
          </CardTitle>
          <CardDescription>
            Si tu pago no coincide con el cálculo automático (mes parcial, horas extra, un
            descuento distinto), registra aquí directamente el neto que te llegó a la cuenta.
            Esto queda como tu ingreso real de {periodoLabel(periodo)}, sin depender del bruto.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PagoRecibidoForm />
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
              <TrendingUp size={14} /> Total mensual
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold">{formatCOP(totalMensual)}</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              {activas.length} fuente{activas.length !== 1 ? "s" : ""}
            </p>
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
                <p className="text-xl font-bold text-blue-500">{formatCOP(prestaciones.primaCausada)}</p>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">acumulada del semestre</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
                  <PiggyBank size={14} /> Cesantías causadas
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-bold text-emerald-500">{formatCOP(prestaciones.cesantiasCausadas)}</p>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">acumuladas del año</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-[var(--muted-foreground)] flex items-center gap-1.5">
                  <Percent size={14} /> Int. cesantías
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-bold text-violet-500">{formatCOP(prestaciones.interesesCesantias)}</p>
                <p className="text-xs text-[var(--muted-foreground)] mt-1">12% anual</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Composición del ingreso */}
      <Card>
        <CardHeader>
          <CardTitle>Composición del ingreso</CardTitle>
          <CardDescription>
            Solo la parte salarial genera prima, cesantías y aportes. Los bonos no salariales no cuentan para prestaciones.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activas.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)] text-center py-6">
              No hay fuentes registradas aún. Agrega tu salario abajo para empezar.
            </p>
          ) : (
            <div className="space-y-5">
              {/* Barra apilada */}
              <div>
                <div className="flex w-full h-4 rounded-full overflow-hidden gap-px">
                  {activas.map((f, i) => (
                    <div
                      key={f.id}
                      className="h-full transition-all"
                      style={{
                        width: `${(f.montoMensual / totalMensual) * 100}%`,
                        backgroundColor: PALETA[i % PALETA.length],
                      }}
                      title={`${f.nombre}: ${formatCOP(f.montoMensual)}`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3">
                  {activas.map((f, i) => (
                    <div key={f.id} className="flex items-center gap-1.5 text-xs">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: PALETA[i % PALETA.length] }}
                      />
                      <span className="text-[var(--muted-foreground)]">{f.nombre}</span>
                      <span className="font-semibold tabular-nums">
                        {Math.round((f.montoMensual / totalMensual) * 100)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Lista de fuentes */}
              <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                {activas.map((f) => (
                  <FuenteRow key={f.id} fuente={f} />
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ingresos registrados del mes */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles size={16} className="text-amber-400" />
                Ingresos registrados de {periodoLabel(periodo)}
              </CardTitle>
              <CardDescription className="mt-1.5">
                Todo lo que llegó este mes: el pago neto de arriba, regalos, ventas, trabajos puntuales
              </CardDescription>
            </div>
            {totalExtras > 0 && (
              <span className="text-lg font-bold text-green-600 tabular-nums">
                +{formatCOP(totalExtras)}
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <ExtraForm />
          {extras.length > 0 && (
            <div className="divide-y divide-[var(--border)] border-t border-[var(--border)] pt-1">
              {extras.map((m) => (
                <MovimientoRow key={m.id} movimiento={m} categorias={categorias} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Calendario de prestaciones */}
      {calendario.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock size={16} className="text-[var(--muted-foreground)]" />
              Próximos pagos de prestaciones
            </CardTitle>
            <CardDescription>
              Dinero extra que recibirás además de tu salario, ordenado por fecha
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-3">
              {calendario.map((item, i) => {
                const Icono = item.icono;
                const dias = diasFaltantes(item.fecha, hoy);
                return (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-lg border border-[var(--border)] p-3.5"
                  >
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${item.color}1f` }}
                    >
                      <Icono size={17} style={{ color: item.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.nombre}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {labelFecha(item.fecha)} · {item.detalle}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold tabular-nums">{formatCOP(item.monto)}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">en {dias} días</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Formulario */}
      <Card>
        <CardHeader>
          <CardTitle>Agregar fuente de ingreso</CardTitle>
        </CardHeader>
        <CardContent>
          <FuenteForm />
        </CardContent>
      </Card>
    </div>
  );
}
