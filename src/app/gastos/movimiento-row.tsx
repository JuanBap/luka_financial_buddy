"use client";
import { useState } from "react";
import { Movimiento, Categoria } from "@/db/schema";
import { formatCOP, parseCOP } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { eliminarMovimiento, actualizarMovimiento } from "@/server/gastos";
import { Trash2, Pencil, TrendingUp, TrendingDown, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";

export function MovimientoRow({
  movimiento,
  categoria,
  categorias,
}: {
  movimiento: Movimiento;
  categoria?: Categoria;
  categorias?: Categoria[];
}) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fecha, setFecha] = useState(movimiento.fecha);
  const [tipo, setTipo] = useState(movimiento.tipo);
  const [montoRaw, setMontoRaw] = useState(formatCOP(movimiento.monto));
  const [categoriaId, setCategoriaId] = useState(movimiento.categoriaId ? String(movimiento.categoriaId) : "");
  const [nota, setNota] = useState(movimiento.nota ?? "");
  const color = categoria?.color ?? "#64748b";

  const padres = (categorias ?? []).filter((c) => !c.padreId);
  const hijos = (categorias ?? []).filter((c) => c.padreId);

  async function guardar() {
    setLoading(true);
    await actualizarMovimiento(movimiento.id, {
      fecha,
      tipo,
      monto: parseCOP(montoRaw),
      categoriaId: categoriaId ? parseInt(categoriaId) : null,
      nota: nota || null,
    });
    router.refresh();
    setLoading(false);
    setEditando(false);
  }

  function cancelar() {
    setFecha(movimiento.fecha);
    setTipo(movimiento.tipo);
    setMontoRaw(formatCOP(movimiento.monto));
    setCategoriaId(movimiento.categoriaId ? String(movimiento.categoriaId) : "");
    setNota(movimiento.nota ?? "");
    setEditando(false);
  }

  if (editando) {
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
            placeholder="Nota"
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
            {movimiento.nota || categoria?.nombre || "Sin categoría"}
          </p>
          {categoria && (
            <span
              className="inline-flex items-center gap-1 text-[11px] rounded-full px-1.5 py-px mt-0.5"
              style={{ backgroundColor: `${color}1a`, color }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
              {categoria.nombre}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <span
          className={`font-semibold text-sm tabular-nums mr-1 ${
            movimiento.tipo === "ingreso" ? "text-green-600" : "text-red-500"
          }`}
        >
          {movimiento.tipo === "ingreso" ? "+" : "-"}{formatCOP(movimiento.monto)}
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
          onClick={async () => {
            await eliminarMovimiento(movimiento.id);
            router.refresh();
          }}
          className="h-7 w-7 text-[var(--muted-foreground)] opacity-0 group-hover:opacity-100 hover:text-red-500 transition-opacity"
          aria-label="Eliminar movimiento"
        >
          <Trash2 size={13} />
        </Button>
      </div>
    </div>
  );
}
