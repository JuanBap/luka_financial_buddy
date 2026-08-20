"use client";
import { useState } from "react";
import { Movimiento, Categoria, FuenteIngreso, ComponenteIngreso } from "@/db/schema";
import { formatCOP, parseCOP } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { eliminarMovimiento, actualizarMovimiento } from "@/server/gastos";
import { actualizarPagoNomina } from "@/server/ingresos";
import { Trash2, Pencil, TrendingUp, TrendingDown, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useGastosPrivacidad } from "./gastos-privacidad";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";

export function MovimientoRow({
  movimiento,
  categoria,
  categorias,
  fuenteIngreso,
  componentesIngreso,
}: {
  movimiento: Movimiento;
  categoria?: Categoria;
  categorias?: Categoria[];
  fuenteIngreso?: FuenteIngreso;
  componentesIngreso?: ComponenteIngreso[];
}) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [loading, setLoading] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [fecha, setFecha] = useState(movimiento.fecha);
  const [tipo, setTipo] = useState(movimiento.tipo);
  const [montoRaw, setMontoRaw] = useState(formatCOP(movimiento.monto));
  const [categoriaId, setCategoriaId] = useState(movimiento.categoriaId ? String(movimiento.categoriaId) : "");
  const [titulo, setTitulo] = useState(movimiento.titulo ?? "");
  const [nota, setNota] = useState(movimiento.nota ?? "");
  const [periodoIngreso, setPeriodoIngreso] = useState(movimiento.periodoIngreso ?? movimiento.fecha.slice(0, 7));
  const [periodoPresupuesto, setPeriodoPresupuesto] = useState(movimiento.periodoPresupuesto ?? movimiento.fecha.slice(0, 7));
  const [componentesRaw, setComponentesRaw] = useState(() =>
    Object.fromEntries((componentesIngreso ?? []).map((item) => [item.id, formatCOP(item.monto)]))
  );
  const color = categoria?.color ?? "#64748b";
  const { ocultarValores } = useGastosPrivacidad();
  const fechaLabel = new Date(`${movimiento.fecha}T00:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });

  const padres = (categorias ?? []).filter((c) => !c.padreId);
  const hijos = (categorias ?? []).filter((c) => c.padreId);

  async function guardar() {
    setLoading(true);
    if (componentesIngreso?.length) {
      await actualizarPagoNomina(movimiento.id, {
        fecha,
        periodoIngreso,
        periodoPresupuesto,
        nota: nota || null,
        componentes: componentesIngreso.map((item) => ({
          tipo: item.tipo,
          nombre: item.nombre,
          monto: parseCOP(componentesRaw[item.id] ?? ""),
          generaPrestaciones: item.generaPrestaciones,
        })),
      });
    } else {
      await actualizarMovimiento(movimiento.id, {
        fecha,
        tipo,
      monto: parseCOP(montoRaw),
      categoriaId: categoriaId ? parseInt(categoriaId) : null,
      titulo: titulo || null,
      nota: nota || null,
      });
    }
    router.refresh();
    setLoading(false);
    setEditando(false);
  }

  function cancelar() {
    setFecha(movimiento.fecha);
    setTipo(movimiento.tipo);
    setMontoRaw(formatCOP(movimiento.monto));
    setCategoriaId(movimiento.categoriaId ? String(movimiento.categoriaId) : "");
    setTitulo(movimiento.titulo ?? "");
    setNota(movimiento.nota ?? "");
    setPeriodoIngreso(movimiento.periodoIngreso ?? movimiento.fecha.slice(0, 7));
    setPeriodoPresupuesto(movimiento.periodoPresupuesto ?? movimiento.fecha.slice(0, 7));
    setComponentesRaw(Object.fromEntries((componentesIngreso ?? []).map((item) => [item.id, formatCOP(item.monto)])));
    setEditando(false);
  }

  if (editando) {
    if (componentesIngreso?.length) {
      return (
        <div className="py-3 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {componentesIngreso.map((item) => (
              <label key={item.id} className="space-y-1 text-xs text-[var(--muted-foreground)]">
                <span>{item.nombre}</span>
                <Input value={componentesRaw[item.id] ?? ""} onChange={(event) => { const value = parseCOP(event.target.value); setComponentesRaw((actual) => ({ ...actual, [item.id]: value ? formatCOP(value) : event.target.value })); }} className="h-9 text-sm text-[var(--foreground)]" />
              </label>
            ))}
            <label className="space-y-1 text-xs text-[var(--muted-foreground)]"><span>Fecha real de llegada</span><Input type="date" value={fecha} onChange={(event) => setFecha(event.target.value)} className="h-9 text-sm text-[var(--foreground)]" /></label>
            <label className="space-y-1 text-xs text-[var(--muted-foreground)]"><span>Mes de nómina</span><Input type="month" value={periodoIngreso} onChange={(event) => setPeriodoIngreso(event.target.value)} className="h-9 text-sm text-[var(--foreground)]" /></label>
            <label className="space-y-1 text-xs text-[var(--muted-foreground)]"><span>Presupuesto que financia</span><Input type="month" value={periodoPresupuesto} onChange={(event) => setPeriodoPresupuesto(event.target.value)} className="h-9 text-sm text-[var(--foreground)]" /></label>
            <label className="space-y-1 text-xs text-[var(--muted-foreground)]"><span>Nota</span><Input value={nota} onChange={(event) => setNota(event.target.value)} className="h-9 text-sm text-[var(--foreground)]" /></label>
          </div>
          <div className="flex gap-2"><Button size="sm" onClick={guardar} disabled={loading}><Check size={14} className="mr-1" /> Guardar</Button><Button size="sm" variant="ghost" onClick={cancelar}><X size={14} className="mr-1" /> Cancelar</Button></div>
        </div>
      );
    }
    return (
      <div className="py-3 space-y-2.5">
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-md border border-[var(--border)] overflow-hidden shrink-0">
            {(["gasto", "ingreso"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                className={`px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  tipo === t
                    ? t === "gasto"
                      ? "bg-red-500 text-white"
                      : "bg-green-600 text-white"
                    : "bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                }`}
              >
                {t === "gasto" ? "Gasto" : "Ingreso"}
              </button>
            ))}
          </div>
          <Input
            className="max-w-[130px] h-9 text-sm tabular-nums"
            value={montoRaw}
            onChange={(e) => {
              const v = parseCOP(e.target.value);
              setMontoRaw(v ? formatCOP(v) : e.target.value);
            }}
            aria-label="Monto"
          />
          <Input
            type="date"
            className="max-w-[150px] h-9 text-sm"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            aria-label="Fecha"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Select
            className="h-9 text-sm max-w-[220px]"
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            aria-label="Categoría"
          >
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
          <Input
            className="h-9 text-sm flex-1 min-w-[160px]"
            placeholder="Título"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
          <Input
            className="h-9 text-sm flex-1 min-w-[160px]"
            placeholder="Nota opcional"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
          <Button size="icon" className="h-9 w-9 shrink-0" onClick={guardar} disabled={loading} aria-label="Guardar">
            <Check size={15} />
          </Button>
          <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0" onClick={cancelar} aria-label="Cancelar">
            <X size={15} />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between py-2.5 group">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${color}1f` }}
        >
          {movimiento.tipo === "ingreso" ? (
            <TrendingUp size={14} className="text-green-600" />
          ) : (
            <TrendingDown size={14} style={{ color }} />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">
            {movimiento.titulo || movimiento.nota || categoria?.nombre || "Sin categoría"}
          </p>
          {movimiento.titulo && movimiento.nota && <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">{movimiento.nota}</p>}
          {fuenteIngreso ? (
            <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
              <p>{fechaLabel} · {fuenteIngreso.nombre}{movimiento.periodoPresupuesto ? ` · presupuesto ${movimiento.periodoPresupuesto}` : ""}</p>
              {!!componentesIngreso?.length && <p className="mt-0.5">{ocultarValores ? "Componentes: ••••••" : componentesIngreso.map((item) => `${item.nombre}: ${formatCOP(item.monto)}`).join(" · ")}</p>}
            </div>
          ) : categoria ? (
            <span
              className="inline-flex items-center gap-1 text-[11px] rounded-full px-1.5 py-px mt-0.5"
              style={{ backgroundColor: `${color}1a`, color }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
              {categoria.nombre}
            </span>
          ) : <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">{fechaLabel}</p>}
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <span
          className={`font-semibold text-sm tabular-nums mr-1 ${
            movimiento.tipo === "ingreso" ? "text-green-600" : "text-[var(--foreground)]"
          }`}
        >
          {ocultarValores ? "••••••" : `${movimiento.tipo === "ingreso" ? "+" : "-"}${formatCOP(movimiento.monto)}`}
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setEditando(true)}
          className="h-7 w-7 text-[var(--muted-foreground)] opacity-0 group-hover:opacity-100 hover:text-[var(--foreground)] transition-opacity"
          aria-label="Editar movimiento"
        >
          <Pencil size={13} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setConfirmarEliminar(true)}
          className="h-7 w-7 text-[var(--muted-foreground)] opacity-0 group-hover:opacity-100 hover:text-red-500 transition-opacity"
          aria-label="Eliminar movimiento"
        >
          <Trash2 size={13} />
        </Button>
      <ConfirmDeleteDialog open={confirmarEliminar} loading={eliminando} title="¿Eliminar este movimiento?" description="Se quitará de tus registros y de los totales del periodo." onClose={() => setConfirmarEliminar(false)} onConfirm={async () => { setEliminando(true); await eliminarMovimiento(movimiento.id); router.refresh(); setConfirmarEliminar(false); setEliminando(false); }} />
      </div>
    </div>
  );
}
