import { CalendarDays } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function fechaUTC(fecha: string) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia));
}

function diasHasta(hoy: string, fechaPago: string) {
  return Math.ceil((fechaUTC(fechaPago).getTime() - fechaUTC(hoy).getTime()) / 86_400_000);
}

export function PagoCalendarCard({ hoy, fechaPago }: { hoy: string; fechaPago?: string }) {
  const referencia = fechaUTC(hoy);
  const anio = referencia.getUTCFullYear();
  const mes = referencia.getUTCMonth();
  const primerDia = new Date(Date.UTC(anio, mes, 1)).getUTCDay();
  const diasMes = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  const espacios = Array.from({ length: primerDia }, (_, index) => `vacio-${index}`);
  const dias = Array.from({ length: diasMes }, (_, index) => index + 1);
  const diaHoy = referencia.getUTCDate();
  const pago = fechaPago ? fechaUTC(fechaPago) : null;
  const diaPago = pago?.getUTCFullYear() === anio && pago.getUTCMonth() === mes ? pago.getUTCDate() : null;
  const faltan = fechaPago ? diasHasta(hoy, fechaPago) : null;
  const mesLabel = referencia.toLocaleDateString("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <Card className="border-sky-300 dark:border-sky-900">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2"><CalendarDays size={17} className="text-sky-500" /> Tu calendario de pago</CardTitle>
        <CardDescription className="capitalize">{mesLabel}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((dia, index) => <span key={`${dia}-${index}`} className="py-1 text-[var(--muted-foreground)]">{dia}</span>)}
          {espacios.map((espacio) => <span key={espacio} />)}
          {dias.map((dia) => {
            const esHoy = dia === diaHoy;
            const esPago = dia === diaPago;
            return <span key={dia} className={`flex h-7 items-center justify-center rounded-full font-medium ${esHoy ? "bg-sky-500 text-white" : esPago ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-100" : "text-[var(--foreground)]"}`}>{dia}</span>;
          })}
        </div>
        <div className="mt-4 border-t border-[var(--border)] pt-3 text-sm">
          {faltan === null ? <p className="text-[var(--muted-foreground)]">Agrega una nómina recurrente para ver tu próxima fecha de pago.</p> : faltan > 0 ? <p><strong>Faltan {faltan} día{faltan === 1 ? "" : "s"}</strong> para que te paguen.</p> : faltan === 0 ? <p><strong>Tu pago está previsto para hoy.</strong></p> : <p><strong>Tu pago está pendiente de confirmar.</strong></p>}
        </div>
      </CardContent>
    </Card>
  );
}
