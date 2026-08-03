"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { crearGastoRecurrente, crearMovimiento } from "@/server/gastos";
import { parseCOP, formatCOP, hoyISO } from "@/lib/money";
import { Categoria } from "@/db/schema";
import { useRouter } from "next/navigation";
import { PiggyBank, RotateCcw, X } from "lucide-react";

export function MovimientoForm({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [montoRaw, setMontoRaw] = useState("");
  const [tipo, setTipo] = useState<"gasto" | "ingreso" | "ahorro">("gasto");
  const [recurrenteOpen, setRecurrenteOpen] = useState(false);
  const [recurrenteLoading, setRecurrenteLoading] = useState(false);
  const [recurrenteMontoRaw, setRecurrenteMontoRaw] = useState("");

  const padres = categorias.filter((c) => !c.padreId);
  const hijos = categorias.filter((c) => c.padreId);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const catVal = fd.get("categoriaId") as string;
    await crearMovimiento({
      fecha: fd.get("fecha") as string,
      tipo: tipo === "ingreso" ? "ingreso" : "gasto",
      monto: parseCOP(montoRaw),
      categoriaId: tipo === "ahorro" ? null : catVal ? parseInt(catVal) : null,
      titulo: (fd.get("titulo") as string) || null,
      esAhorro: tipo === "ahorro",
      nota: (fd.get("nota") as string) || null,
    });
    setMontoRaw("");
    (e.target as HTMLFormElement).reset();
    router.refresh();
    setLoading(false);
  }

  async function crearReglaRecurrente(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const categoriaId = fd.get("categoriaId") as string;
    setRecurrenteLoading(true);
    await crearGastoRecurrente({
      titulo: String(fd.get("titulo") || ""),
      monto: parseCOP(recurrenteMontoRaw),
      categoriaId: categoriaId ? Number(categoriaId) : null,
      frecuenciaMeses: Number(fd.get("frecuenciaMeses")) || 1,
      diaCobro: Number(fd.get("diaCobro")) || 1,
      fechaInicio: String(fd.get("fechaInicio") || hoyISO()),
      nota: String(fd.get("nota") || "") || null,
    });
    setRecurrenteLoading(false);
    setRecurrenteMontoRaw("");
    setRecurrenteOpen(false);
    router.refresh();
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
      {/* Tipo + monto: lo primero que se llena */}
      <div className="flex gap-3">
        <div className="flex rounded-md border border-[var(--border)] overflow-hidden shrink-0">
          {(["gasto", "ingreso", "ahorro"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTipo(t)}
              className={`px-3.5 py-2 text-sm font-medium transition-colors ${
                tipo === t
                  ? t === "gasto"
                    ? "bg-red-500 text-white"
                  : t === "ingreso" ? "bg-green-600 text-white" : "bg-sky-600 text-white"
                  : "bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              }`}
            >
              {t === "gasto" ? "Gasto" : t === "ingreso" ? "Ingreso" : "Ahorro"}
            </button>
          ))}
        </div>
        <Input
          placeholder="$ 0"
          className="text-lg font-semibold"
          value={montoRaw}
          onChange={(e) => {
            const v = parseCOP(e.target.value);
            setMontoRaw(v ? formatCOP(v) : e.target.value);
          }}
          required
          aria-label="Monto"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="titulo">Título</Label>
        <Input id="titulo" name="titulo" placeholder={tipo === "ahorro" ? "Ej: dinero para invertir" : tipo === "gasto" ? "Ej: mercado de la semana" : "Ej: venta de segunda mano"} required />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {tipo !== "ahorro" ? <div className="space-y-1.5">
          <Label htmlFor="categoriaId">Categoría</Label>
          <Select id="categoriaId" name="categoriaId">
            <option value="">Sin categoría</option>
            {padres.map((p) => (
              <optgroup key={p.id} label={p.nombre}>
                <option value={p.id}>{p.nombre}</option>
                {hijos.filter((h) => h.padreId === p.id).map((h) => (
                  <option key={h.id} value={h.id}>
                    &nbsp;&nbsp;{h.nombre}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div> : <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100"><div className="flex items-center gap-1.5 font-medium"><PiggyBank size={14} /> Ahorro pendiente</div><p className="mt-1">Lo clasificarás después desde Ahorros.</p></div>}
        <div className="space-y-1.5">
          <Label htmlFor="fecha">Fecha</Label>
          <Input id="fecha" name="fecha" type="date" defaultValue={hoyISO()} required />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="nota">Nota (opcional)</Label>
        <Input id="nota" name="nota" placeholder="Ej: incluye productos de aseo" />
      </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Guardando..." : tipo === "gasto" ? "Registrar gasto" : tipo === "ingreso" ? "Registrar ingreso" : "Enviar a ahorro"}
          </Button>
          {tipo === "gasto" && <Button type="button" variant="outline" className="w-full" onClick={() => setRecurrenteOpen(true)}>
            <RotateCcw size={15} className="mr-1.5" /> Crear gasto recurrente
          </Button>}
        </div>
      </form>

      {recurrenteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="gasto-recurrente-title">
          <form onSubmit={crearReglaRecurrente} className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl">
            <div className="flex items-start justify-between gap-4"><div><h2 id="gasto-recurrente-title" className="text-lg font-semibold">Crear gasto recurrente</h2><p className="mt-1 text-sm text-[var(--muted-foreground)]">Guarda una regla mensual; no registrará un cobro hasta que lo confirmes.</p></div><Button type="button" variant="ghost" size="icon" onClick={() => setRecurrenteOpen(false)} aria-label="Cerrar"><X size={17} /></Button></div>
            <div className="mt-5 space-y-4">
              <div className="space-y-1.5"><Label htmlFor="tituloRecurrente">Título</Label><Input id="tituloRecurrente" name="titulo" placeholder="Ej: Apple Music" required /></div>
              <div className="space-y-1.5"><Label htmlFor="montoRecurrente">Monto esperado</Label><Input id="montoRecurrente" value={recurrenteMontoRaw} onChange={(e) => { const valor = parseCOP(e.target.value); setRecurrenteMontoRaw(valor ? formatCOP(valor) : e.target.value); }} placeholder="$ 0" required /></div>
              <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="categoriaRecurrente">Categoría</Label><Select id="categoriaRecurrente" name="categoriaId"><option value="">Sin categoría</option>{padres.map((p) => <optgroup key={p.id} label={p.nombre}><option value={p.id}>{p.nombre}</option>{hijos.filter((h) => h.padreId === p.id).map((h) => <option key={h.id} value={h.id}>&nbsp;&nbsp;{h.nombre}</option>)}</optgroup>)}</Select></div><div className="space-y-1.5"><Label htmlFor="diaCobro">Día de cobro</Label><Input id="diaCobro" name="diaCobro" type="number" min={1} max={31} defaultValue={1} required /></div></div>
              <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="frecuenciaMeses">Se repite cada</Label><Select id="frecuenciaMeses" name="frecuenciaMeses"><option value="1">Mes</option><option value="2">2 meses</option><option value="3">3 meses</option><option value="12">Año</option></Select></div><div className="space-y-1.5"><Label htmlFor="fechaInicio">Empieza</Label><Input id="fechaInicio" name="fechaInicio" type="date" defaultValue={hoyISO()} required /></div></div>
              <div className="space-y-1.5"><Label htmlFor="notaRecurrente">Nota (opcional)</Label><Input id="notaRecurrente" name="nota" placeholder="Ej: plan individual" /></div>
            </div>
            <div className="mt-6 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setRecurrenteOpen(false)}>Cancelar</Button><Button type="submit" disabled={recurrenteLoading}>{recurrenteLoading ? "Guardando..." : "Guardar regla"}</Button></div>
          </form>
        </div>
      )}
    </>
  );
}
