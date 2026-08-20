"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { actualizarConfigLegal } from "@/server/configuracion";
import { ConfigLegal } from "@/db/schema";
import { parseCOP, formatCOP } from "@/lib/money";
import { useRouter } from "next/navigation";

export function ConfigLegalForm({ config }: { config: ConfigLegal | null }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [smmlvRaw, setSmmlvRaw] = useState(config ? formatCOP(config.smmlv) : "");
  const [auxRaw, setAuxRaw] = useState(config ? formatCOP(config.auxTransporte) : "");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    await actualizarConfigLegal({
      anio: parseInt(fd.get("anio") as string),
      smmlv: parseCOP(smmlvRaw),
      auxTransporte: parseCOP(auxRaw),
      pctSaludInd: parseFloat(fd.get("pctSaludInd") as string) / 100,
      pctPensionInd: parseFloat(fd.get("pctPensionInd") as string) / 100,
      pctIbc: parseFloat(fd.get("pctIbc") as string) / 100,
      pctArl: parseFloat(fd.get("pctArl") as string) / 100,
    });
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="anio">Año</Label>
        <Input id="anio" name="anio" type="number" defaultValue={config?.anio ?? new Date().getFullYear()} required />
      </div>

      <div className="space-y-1.5">
        <Label>SMMLV</Label>
        <Input
          placeholder="Ej: 1.423.500"
          value={smmlvRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setSmmlvRaw(v ? formatCOP(v) : e.target.value);
          }}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label>Auxilio de transporte</Label>
        <Input
          placeholder="Ej: 200.000"
          value={auxRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setAuxRaw(v ? formatCOP(v) : e.target.value);
          }}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pctIbc">% IBC sobre ingreso</Label>
        <Input id="pctIbc" name="pctIbc" type="number" step="0.01" defaultValue={config ? config.pctIbc * 100 : 40} />
        <p className="text-xs text-[var(--muted-foreground)]">Independientes: 40% del ingreso mensual</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pctSaludInd">% Salud independiente</Label>
        <Input id="pctSaludInd" name="pctSaludInd" type="number" step="0.01" defaultValue={config ? config.pctSaludInd * 100 : 12.5} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pctPensionInd">% Pensión independiente</Label>
        <Input id="pctPensionInd" name="pctPensionInd" type="number" step="0.01" defaultValue={config ? config.pctPensionInd * 100 : 16} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pctArl">% ARL nivel I</Label>
        <Input id="pctArl" name="pctArl" type="number" step="0.001" defaultValue={config ? config.pctArl * 100 : 0.522} />
      </div>

      <div className="md:col-span-2">
        <Button type="submit" disabled={loading}>
          {loading ? "Guardando..." : "Actualizar valores legales"}
        </Button>
      </div>
    </form>
  );
}
