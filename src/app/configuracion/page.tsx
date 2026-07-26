import { getConfigLegal, getPerfil } from "@/server/configuracion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PerfilForm } from "./perfil-form";
import { ConfigLegalForm } from "./config-legal-form";

export default async function ConfiguracionPage() {
  const [config, perfilData] = await Promise.all([getConfigLegal(), getPerfil()]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Configuración</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">Perfil y valores legales</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mi perfil</CardTitle>
          <CardDescription>
            El esquema de aportes determina cómo se calcula la planilla PILA.
            Independiente: pagas tu propia planilla (IBC = 40% del ingreso).
            Empleado: los descuentos son de nómina (informativo).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PerfilForm perfil={perfilData} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Valores legales {config?.anio ?? new Date().getFullYear()}</CardTitle>
          <CardDescription>
            Estos valores cambian cada año (decreto salarial). Actualízalos en enero.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ConfigLegalForm config={config} />
        </CardContent>
      </Card>
    </div>
  );
}
