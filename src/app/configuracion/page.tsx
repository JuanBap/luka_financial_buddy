import { getConfigLegal, getPerfil } from "@/server/configuracion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PerfilForm } from "./perfil-form";
import { ConfigLegalForm } from "./config-legal-form";
import { PageHeader } from "@/components/page-header";
import { Settings } from "lucide-react";

export default async function ConfiguracionPage() {
  const [config, perfilData] = await Promise.all([getConfigLegal(), getPerfil()]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Settings}
        tint="#64748b"
        title="Configuración"
        subtitle="Perfil y valores legales"
      />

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
