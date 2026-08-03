"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { crearCompraUsd } from "@/server/inversiones";
import { getTRMActual } from "@/server/cotizaciones";
import { hoyISO } from "@/lib/money";
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/select";
import { formatCOP, periodoActual } from "@/lib/money";

type CategoriaPresupuesto = { id: number; nombre: string; grupoMacro: string };
type GrupoMacro = { id: number; clave: string; nombre: string };

export function CompraUsdForm({ categorias, gruposMacro }: { categorias: CategoriaPresupuesto[]; gruposMacro: GrupoMacro[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [buscandoTrm, setBuscandoTrm] = useState(false);
  const [trm, setTrm] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [origen, setOrigen] = useState<"presupuesto" | "ahorros">("presupuesto");
  const macroAhorro = gruposMacro.find((grupo) => grupo.clave === "ahorro")?.clave ?? gruposMacro[0]?.clave ?? "";
  const [macro, setMacro] = useState(macroAhorro);
  const [categoriaId, setCategoriaId] = useState("");
  const [periodo, setPeriodo] = useState(periodoActual());
  const categoriasMacro = categorias.filter((categoria) => categoria.grupoMacro === macro);
  const totalCop = (parseFloat(cantidad) || 0) * (parseFloat(trm) || 0);

  async function usarTrmDeHoy() {
    setBuscandoTrm(true);
    const valor = await getTRMActual();
    if (valor) setTrm(String(valor));
    setBuscandoTrm(false);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    await crearCompraUsd({
      fecha: fd.get("fecha") as string,
      cantidadUsd: parseFloat(cantidad),
      trmCompra: parseFloat(trm),
      nota: (fd.get("nota") as string) || null,
      usarPresupuesto: origen === "presupuesto",
      categoriaId: categoriaId ? Number(categoriaId) : null,
      periodoPresupuesto: origen === "presupuesto" ? periodo : null,
    });
    setTrm("");
    setCantidad("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="cantidadUsd">Cantidad de USD</Label>
        <Input id="cantidadUsd" name="cantidadUsd" type="number" step="0.01" min="0" placeholder="Ej: 500" value={cantidad} onChange={(event) => setCantidad(event.target.value)} required />
      </div>

      <div className="space-y-2 md:col-span-2"><Label>¿De dónde sale el dinero?</Label><div className="grid grid-cols-2 gap-2"><Button type="button" variant={origen === "presupuesto" ? "default" : "outline"} onClick={() => setOrigen("presupuesto")}>Presupuesto del mes</Button><Button type="button" variant={origen === "ahorros" ? "default" : "outline"} onClick={() => setOrigen("ahorros")}>Ahorros existentes</Button></div></div>
      {origen === "presupuesto" && <div className="grid gap-3 md:col-span-2 md:grid-cols-3"><div className="space-y-1.5"><Label htmlFor="macroUsd">Categoría macro</Label><Select id="macroUsd" value={macro} onChange={(event) => { setMacro(event.target.value); setCategoriaId(""); }}>{gruposMacro.map((grupo) => <option key={grupo.id} value={grupo.clave}>{grupo.nombre}</option>)}</Select></div><div className="space-y-1.5"><Label htmlFor="sobreUsd">Sobre</Label><Select id="sobreUsd" value={categoriaId} onChange={(event) => setCategoriaId(event.target.value)} required><option value="">Selecciona…</option>{categoriasMacro.map((categoria) => <option key={categoria.id} value={categoria.id}>{categoria.nombre}</option>)}</Select></div><div className="space-y-1.5"><Label htmlFor="periodoUsd">Mes presupuestal</Label><Input id="periodoUsd" type="month" value={periodo} onChange={(event) => setPeriodo(event.target.value)} required /></div></div>}
      {totalCop > 0 && <div className="md:col-span-2 rounded-lg border border-[var(--border)] bg-[var(--muted)]/40 p-3"><p className="text-xs text-[var(--muted-foreground)]">Total de la operación</p><p className="text-lg font-bold tabular-nums">{formatCOP(totalCop)}</p><p className="mt-1 text-xs text-[var(--muted-foreground)]">{origen === "presupuesto" ? "Se descontará una sola vez del sobre seleccionado." : "No afectará nuevamente tu presupuesto mensual."}</p></div>}

      <div className="space-y-1.5">
        <Label htmlFor="fecha">Fecha de compra</Label>
        <Input id="fecha" name="fecha" type="date" defaultValue={hoyISO()} required />
      </div>

      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="trm">TRM a la que compraste (COP por USD)</Label>
        <div className="flex gap-2">
          <Input
            id="trm"
            value={trm}
            onChange={(e) => setTrm(e.target.value)}
            type="number"
            step="0.01"
            min="0"
            placeholder="Ej: 4050.50"
            required
          />
          <Button type="button" variant="outline" onClick={usarTrmDeHoy} disabled={buscandoTrm} className="shrink-0">
            <RefreshCw size={14} className={`mr-1.5 ${buscandoTrm ? "animate-spin" : ""}`} />
            TRM de hoy
          </Button>
        </div>
      </div>

      <div className="md:col-span-2 space-y-1.5">
        <Label htmlFor="nota">Nota (opcional)</Label>
        <Input id="nota" name="nota" placeholder="Ej: compra en Nu, transferencia desde banco" />
      </div>

      <div className="md:col-span-2">
        <Button type="submit" disabled={loading || !trm || !cantidad || (origen === "presupuesto" && !categoriaId)}>
          {loading ? "Guardando..." : "Registrar compra"}
        </Button>
      </div>
    </form>
  );
}
