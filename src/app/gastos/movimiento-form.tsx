"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { crearGastoRecurrente, crearMovimiento } from "@/server/gastos";
import { registrarPago } from "@/server/deudas";
import { parseCOP, formatCOP, hoyISO } from "@/lib/money";
import { Categoria, Deuda } from "@/db/schema";
import { useRouter } from "next/navigation";
import { PiggyBank, RotateCcw, X } from "lucide-react";

export function MovimientoForm({
  categorias,
  deudas,
  periodo,
}: {
  categorias: Categoria[];
  deudas: Deuda[];
  periodo: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [montoRaw, setMontoRaw] = useState("");
  const [tipo, setTipo] = useState<"gasto" | "ingreso" | "ahorro">("gasto");
  const [recurrenteOpen, setRecurrenteOpen] = useState(false);
  const [recurrenteLoading, setRecurrenteLoading] = useState(false);
  const [recurrenteMontoRaw, setRecurrenteMontoRaw] = useState("");
  const [aportesOpen, setAportesOpen] = useState(false);
  const [aportesLoading, setAportesLoading] = useState(false);
  const [aporteDeudaId, setAporteDeudaId] = useState("");
  const [aporteMontoRaw, setAporteMontoRaw] = useState("");
  const [aporteFecha, setAporteFecha] = useState(hoyISO());
  const [aporteNota, setAporteNota] = useState("");

  const padres = categorias.filter((c) => !c.padreId);
  const hijos = categorias.filter((c) => c.padreId);
  const categoriaDeudas = padres.find((c) => c.nombre === "Deudas");
  const deudaSeleccionada = deudas.find((deuda) => deuda.id === Number(aporteDeudaId));

  function abrirAportes() {
    const primeraDeuda = deudas[0];
    setAporteDeudaId(primeraDeuda ? String(primeraDeuda.id) : "");
    setAporteMontoRaw(primeraDeuda ? formatCOP(primeraDeuda.cuotaMinima) : "");
    setAporteFecha(hoyISO());
    setAporteNota("");
    setAportesOpen(true);
  }

  function seleccionarDeuda(id: string) {
    setAporteDeudaId(id);
    const deuda = deudas.find((item) => item.id === Number(id));
    setAporteMontoRaw(deuda ? formatCOP(deuda.cuotaMinima) : "");
  }

  async function registrarAporte(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!deudaSeleccionada) return;
    const monto = parseCOP(aporteMontoRaw);
    if (monto <= 0) return;
    setAportesLoading(true);
    try {
      await registrarPago({
        deudaId: deudaSeleccionada.id,
        monto,
        esAbonoExtra: monto > deudaSeleccionada.cuotaMinima,
        registrarGasto: true,
        categoriaId: categoriaDeudas?.id ?? null,
        fecha: aporteFecha || hoyISO(),
        periodoPresupuesto: periodo,
        nota: aporteNota || null,
      });
      setAportesOpen(false);
      router.refresh();
    } finally {
      setAportesLoading(false);
    }
  }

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
      <form onSubmit={aportesOpen ? registrarAporte : handleSubmit} className="space-y-4">
        {/* Tipo + monto: lo primero que se llena */}
        <div className="flex gap-3">
          <div className="flex rounded-md border border-[var(--border)] overflow-hidden shrink-0">
            {(["gasto", "ingreso", "ahorro"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => { setTipo(t); setAportesOpen(false); }}
                className={`px-3.5 py-2 text-sm font-medium transition-colors ${
                  tipo === t && !aportesOpen
                    ? t === "gasto"
                      ? "bg-red-500 text-white"
                      : t === "ingreso" ? "bg-green-600 text-white" : "bg-sky-600 text-white"
                    : "bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                }`}
              >
                {t === "gasto" ? "Gasto" : t === "ingreso" ? "Ingreso" : "Ahorro"}
              </button>
            ))}
            <button
              type="button"
              onClick={abrirAportes}
              className={`px-3.5 py-2 text-sm font-medium transition-colors ${
                aportesOpen
                  ? "bg-orange-500 text-white"
                  : "bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              }`}
            >
              Aportes
            </button>
          </div>
          {!aportesOpen && <Input
            placeholder="$ 0"
            className="text-lg font-semibold"
            value={montoRaw}
            onChange={(e) => {
              const v = parseCOP(e.target.value);
              setMontoRaw(v ? formatCOP(v) : e.target.value);
            }}
            required
            aria-label="Monto"
          />}
        </div>

        {aportesOpen ? (
          <div className="space-y-4">
            <div>
              <p className="text-base font-semibold">Enviar aporte a una deuda</p>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">Registra la cuota o un abono extra. Se reflejará también en tu presupuesto.</p>
            </div>

            {deudas.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[var(--border)] p-4 text-sm text-[var(--muted-foreground)]">No tienes deudas activas registradas.</p>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="aporteDeuda">Deuda</Label>
                  <Select id="aporteDeuda" value={aporteDeudaId} onChange={(e) => seleccionarDeuda(e.target.value)} required>
                    <option value="" disabled>Selecciona una deuda</option>
                    {deudas.map((deuda) => <option key={deuda.id} value={deuda.id}>{deuda.nombre} · cuota {formatCOP(deuda.cuotaMinima)}</option>)}
                  </Select>
                  {deudaSeleccionada && <p className="text-[11px] text-[var(--muted-foreground)]">Saldo pendiente: {formatCOP(deudaSeleccionada.saldoActual)}</p>}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="aporteMonto">Monto del aporte</Label>
                    <Input id="aporteMonto" value={aporteMontoRaw} onChange={(e) => { const valor = parseCOP(e.target.value); setAporteMontoRaw(valor ? formatCOP(valor) : e.target.value); }} placeholder="$ 0" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="aporteFecha">Fecha</Label>
                    <Input id="aporteFecha" type="date" value={aporteFecha} onChange={(e) => setAporteFecha(e.target.value)} required />
                  </div>
                </div>
                {deudaSeleccionada && parseCOP(aporteMontoRaw) > deudaSeleccionada.cuotaMinima && <p className="rounded-md bg-orange-50 px-3 py-2 text-xs text-orange-700 dark:bg-orange-950/30 dark:text-orange-300">Este monto supera la cuota mínima y quedará marcado como abono extra.</p>}
                <div className="space-y-1.5">
                  <Label htmlFor="aporteNota">Nota (opcional)</Label>
                  <Input id="aporteNota" value={aporteNota} onChange={(e) => setAporteNota(e.target.value)} placeholder="Ej: cuota de agosto" />
                </div>
              </>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setAportesOpen(false)}>Volver</Button>
              {deudas.length > 0 && <Button type="submit" disabled={aportesLoading || !deudaSeleccionada}>{aportesLoading ? "Registrando..." : "Registrar aporte"}</Button>}
            </div>
          </div>
        ) : (
          <>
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

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit" disabled={loading} className="w-full flex-1">
                {loading ? "Guardando..." : tipo === "gasto" ? "Registrar gasto" : tipo === "ingreso" ? "Registrar ingreso" : "Enviar a ahorro"}
              </Button>
              {tipo === "gasto" && <Button type="button" variant="outline" className="w-full flex-1" onClick={() => setRecurrenteOpen(true)}>
                <RotateCcw size={15} className="mr-1.5" /> Crear gasto recurrente
              </Button>}
            </div>
          </>
        )}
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
