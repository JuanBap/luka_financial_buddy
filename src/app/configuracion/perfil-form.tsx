"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { actualizarPerfil } from "@/server/configuracion";
import { Perfil } from "@/db/schema";
import { useRouter } from "next/navigation";

export function PerfilForm({ perfil }: { perfil: Perfil | null }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    await actualizarPerfil({
      nombre: fd.get("nombre") as string,
      esquemaAportes: fd.get("esquemaAportes") as "empleado" | "independiente",
      diaLimitePlanilla: parseInt(fd.get("diaLimitePlanilla") as string),
      nivelRiesgoArl: parseInt(fd.get("nivelRiesgoArl") as string),
    });
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="nombre">Nombre</Label>
        <Input id="nombre" name="nombre" defaultValue={perfil?.nombre ?? ""} placeholder="Tu nombre" />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="esquemaAportes">Esquema de aportes</Label>
        <Select id="esquemaAportes" name="esquemaAportes" defaultValue={perfil?.esquemaAportes ?? "independiente"}>
          <option value="independiente">Independiente (pago mi propia planilla)</option>
          <option value="empleado">Empleado (descuentos de nómina)</option>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="diaLimitePlanilla">Día límite de planilla</Label>
        <Input
          id="diaLimitePlanilla"
          name="diaLimitePlanilla"
          type="number"
          min={1}
          max={31}
          defaultValue={perfil?.diaLimitePlanilla ?? 10}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="nivelRiesgoArl">Nivel de riesgo ARL</Label>
        <Select id="nivelRiesgoArl" name="nivelRiesgoArl" defaultValue={String(perfil?.nivelRiesgoArl ?? 1)}>
          <option value="0">Sin ARL (empleado ya tiene)</option>
          <option value="1">Nivel I — 0.522%</option>
          <option value="2">Nivel II — 1.044%</option>
          <option value="3">Nivel III — 2.436%</option>
          <option value="4">Nivel IV — 4.350%</option>
          <option value="5">Nivel V — 6.960%</option>
        </Select>
      </div>

      <div className="md:col-span-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Guardando..." : "Guardar perfil"}
        </Button>
      </div>
    </form>
  );
}
