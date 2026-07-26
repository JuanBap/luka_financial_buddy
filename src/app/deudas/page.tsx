import { getDeudas } from "@/server/deudas";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCOP } from "@/lib/money";
import { DeudaForm } from "./deuda-form";
import { DeudaCard } from "./deuda-card";

export default async function DeudasPage() {
  const deudas = await getDeudas();
  const totalDeudas = deudas.reduce((s, d) => s + d.saldoActual, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Deudas</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">Saldos, pagos y simulador de amortización</p>
      </div>

      {deudas.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[var(--muted-foreground)]">Total adeudado</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-orange-500">{formatCOP(totalDeudas)}</p>
            <p className="text-sm text-[var(--muted-foreground)] mt-1">{deudas.length} deuda{deudas.length !== 1 ? "s" : ""} activa{deudas.length !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>
      )}

      {deudas.map((deuda) => (
        <DeudaCard key={deuda.id} deuda={deuda} />
      ))}

      {deudas.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-[var(--muted-foreground)] text-sm">No tienes deudas registradas. ¡Excelente!</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Registrar deuda</CardTitle>
          <CardDescription>Ingresa la información de la deuda para simular el plan de pago</CardDescription>
        </CardHeader>
        <CardContent>
          <DeudaForm />
        </CardContent>
      </Card>
    </div>
  );
}
