"use client";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { actualizarGrupoPresupuesto, crearGrupoPresupuesto, eliminarGrupoPresupuesto, guardarPresupuestos } from "@/server/presupuesto";
import { parseCOP, formatCOP, periodoLabel } from "@/lib/money";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { DonutPresupuesto } from "@/components/charts/donut-presupuesto";
import { crearCategoria, actualizarCategoria, eliminarCategoria } from "@/server/gastos";
import { Select } from "@/components/ui/select";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PeriodoNav } from "@/components/periodo-nav";

export interface CategoriaPlan {
  id: number;
  nombre: string;
  color: string;
  grupo: string;
  gastado: number;
  promedio3m: number;
  presupuesto: number;
}

interface Props {
  items: CategoriaPlan[];
  gruposMacro: GrupoMacroPlan[];
  disponible: number;
  periodo: string;
}

interface GrupoMacroPlan {
  id: number;
  clave: string;
  nombre: string;
  color: string;
  orden: number;
}

export function PresupuestoEditor({
  items,
  gruposMacro,
  disponible,
  periodo,
}: Props) {
  const router = useRouter();
  const [valores, setValores] = useState<Record<number, number>>(
    Object.fromEntries(items.map((c) => [c.id, c.presupuesto]))
  );
  const [loading, setLoading] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [categoriaModal, setCategoriaModal] = useState<CategoriaPlan | "nueva" | null>(null);
  const [nombreCategoria, setNombreCategoria] = useState("");
  const [grupoCategoria, setGrupoCategoria] = useState(gruposMacro[0]?.clave ?? "gusto");
  const [guardandoCategoria, setGuardandoCategoria] = useState(false);
  const [eliminandoCategoria, setEliminandoCategoria] = useState<CategoriaPlan | null>(null);
  const [errorCategoria, setErrorCategoria] = useState("");
  const [macroSeleccionado, setMacroSeleccionado] = useState(gruposMacro[0]?.clave ?? "gusto");
  const [categoriasExpandidas, setCategoriasExpandidas] = useState(true);
  const [grupoModal, setGrupoModal] = useState<GrupoMacroPlan | "nuevo" | null>(null);
  const [nombreGrupo, setNombreGrupo] = useState("");
  const [colorGrupo, setColorGrupo] = useState("#38bdf8");
  const [guardandoGrupo, setGuardandoGrupo] = useState(false);
  const [eliminandoGrupo, setEliminandoGrupo] = useState<GrupoMacroPlan | null>(null);
  const [errorGrupo, setErrorGrupo] = useState("");

  const asignado = useMemo(
    () => Object.values(valores).reduce((s, v) => s + v, 0),
    [valores]
  );
  const sinAsignar = disponible - asignado;
  const distribucionMacro = gruposMacro.map((grupo) => ({
    nombre: grupo.nombre,
    color: grupo.color,
    presupuestado: items
      .filter((categoria) => categoria.grupo === grupo.clave)
      .reduce((total, categoria) => total + (valores[categoria.id] ?? 0), 0),
    gastado: items
      .filter((categoria) => categoria.grupo === grupo.clave)
      .reduce((total, categoria) => total + categoria.gastado, 0),
  }));

  useEffect(() => {
    setValores(Object.fromEntries(items.map((categoria) => [categoria.id, categoria.presupuesto])));
    setGuardado(false);
  }, [items, periodo]);
  useEffect(() => {
    if (!gruposMacro.some((grupo) => grupo.clave === macroSeleccionado) && gruposMacro[0]) setMacroSeleccionado(gruposMacro[0].clave);
  }, [gruposMacro, macroSeleccionado]);

  function setValor(id: number, monto: number) {
    setGuardado(false);
    setValores((prev) => ({ ...prev, [id]: monto }));
  }

  async function guardar() {
    setLoading(true);
    await guardarPresupuestos(
      periodo,
      items.map((c) => ({ categoriaId: c.id, monto: valores[c.id] ?? 0 }))
    );
    router.refresh();
    setLoading(false);
    setGuardado(true);
  }

  function abrirCategoria(categoria: CategoriaPlan | "nueva") {
    setErrorCategoria("");
    setCategoriaModal(categoria);
    setNombreCategoria(categoria === "nueva" ? "" : categoria.nombre);
    setGrupoCategoria(categoria === "nueva" ? macroSeleccionado : categoria.grupo);
  }

  async function guardarCategoria() {
    if (!nombreCategoria.trim()) return;
    setGuardandoCategoria(true);
    setErrorCategoria("");
    try {
      if (categoriaModal === "nueva") {
        const grupo = gruposMacro.find((item) => item.clave === grupoCategoria)!;
        await crearCategoria({ nombre: nombreCategoria, color: grupo.color, icono: "circle", grupoMacro: grupoCategoria });
      } else if (categoriaModal) {
        await actualizarCategoria(categoriaModal.id, { nombre: nombreCategoria, grupoMacro: grupoCategoria });
      }
      setCategoriaModal(null);
      router.refresh();
    } catch (error) {
      setErrorCategoria(error instanceof Error ? error.message : "No pudimos guardar la categoría.");
    } finally {
      setGuardandoCategoria(false);
    }
  }

  function abrirGrupo(grupo: GrupoMacroPlan | "nuevo") {
    setErrorGrupo("");
    setGrupoModal(grupo);
    setNombreGrupo(grupo === "nuevo" ? "" : grupo.nombre);
    setColorGrupo(grupo === "nuevo" ? "#38bdf8" : grupo.color);
  }

  async function guardarGrupo() {
    if (!nombreGrupo.trim()) return;
    setGuardandoGrupo(true);
    setErrorGrupo("");
    try {
      if (grupoModal === "nuevo") await crearGrupoPresupuesto({ nombre: nombreGrupo, color: colorGrupo });
      else if (grupoModal) await actualizarGrupoPresupuesto(grupoModal.id, { nombre: nombreGrupo, color: colorGrupo });
      setGrupoModal(null);
      router.refresh();
    } catch (error) {
      setErrorGrupo(error instanceof Error ? error.message : "No pudimos guardar el grupo macro.");
    } finally {
      setGuardandoGrupo(false);
    }
  }

  const grupoActivo = (gruposMacro.find((grupo) => grupo.clave === macroSeleccionado) ?? gruposMacro[0])!;
  const categoriasActivas = items.filter((categoria) => categoria.grupo === macroSeleccionado);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(380px,0.85fr)]">
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div><CardTitle>Sobres por categoría</CardTitle><p className="mt-1 text-xs text-[var(--muted-foreground)]">Presupuesto de {periodoLabel(periodo)}</p></div>
          <PeriodoNav periodo={periodo} basePath="/presupuesto" permitirFuturo />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-center">
          <DonutPresupuesto
            data={distribucionMacro}
            total={asignado}
            posible={disponible}
            size={528}
          />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
            {distribucionMacro.map((grupo) => {
              const restante = grupo.presupuestado - grupo.gastado;
              return <div key={grupo.nombre} className="rounded-lg border border-[var(--border)] p-3"><p className="flex items-center gap-2 text-xs font-medium"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: grupo.color }} />{grupo.nombre}</p><div className="mt-2 flex items-end justify-between gap-2"><div><p className="text-[11px] text-[var(--muted-foreground)]">Gastado</p><p className="text-sm font-semibold tabular-nums">{formatCOP(grupo.gastado)}</p></div><div className="text-right"><p className="text-[11px] text-[var(--muted-foreground)]">{restante >= 0 ? "Disponible" : "Sin presupuestar"}</p><p className={`text-sm font-semibold tabular-nums ${restante < 0 ? "text-amber-500" : ""}`}>{formatCOP(Math.abs(restante))}</p></div></div></div>;
            })}
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>{sinAsignar < 0 && <span className="text-xs text-red-500">Asignaste {formatCOP(Math.abs(sinAsignar))} más de lo disponible</span>}</div>
            <div className="flex items-center gap-3"><Button onClick={guardar} disabled={loading}>{loading ? "Guardando..." : "Guardar presupuesto"}</Button>{guardado && <span className="flex items-center gap-1 text-sm text-green-600"><Check size={15} /> Guardado</span>}</div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Categorías</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5"><label htmlFor="macroPresupuesto" className="text-sm font-medium">Categoría macro</label><div className="flex gap-2"><Select id="macroPresupuesto" value={macroSeleccionado} onChange={(event) => setMacroSeleccionado(event.target.value)}>{gruposMacro.map((grupo) => <option key={grupo.id} value={grupo.clave}>{grupo.nombre}</option>)}</Select><Button type="button" variant="outline" size="icon" onClick={() => abrirGrupo("nuevo")} aria-label="Añadir categoría macro"><Plus size={15} /></Button><Button type="button" variant="outline" size="icon" onClick={() => abrirGrupo(grupoActivo)} aria-label={`Editar ${grupoActivo.nombre}`}><Pencil size={15} /></Button><Button type="button" variant="outline" size="icon" onClick={() => setEliminandoGrupo(grupoActivo)} aria-label={`Eliminar ${grupoActivo.nombre}`}><Trash2 size={15} /></Button></div></div>
          <div className="flex items-center justify-between"><p className="flex items-center gap-2 text-sm font-medium"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: grupoActivo.color }} /> Categorías micro</p><Button type="button" variant="ghost" size="sm" onClick={() => setCategoriasExpandidas((actual) => !actual)}>{categoriasExpandidas ? "Colapsar" : "Expandir"}</Button></div>
          {categoriasExpandidas && <div className="space-y-1.5">
            {categoriasActivas.map((c) => {
              const monto = valores[c.id] ?? 0;
              const porcentaje = asignado > 0 ? Math.round((monto / asignado) * 100) : 0;
              const escala = Math.max(monto, c.gastado, 1);
              return <div key={c.id} className="rounded-lg px-2 py-2 hover:bg-[var(--muted)]/50"><div className="flex items-center gap-3"><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-medium">{c.nombre}</p><span className="text-xs text-[var(--muted-foreground)] tabular-nums">{porcentaje}%</span></div><div className="relative mt-1.5 h-1 overflow-hidden rounded-full"><div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(monto / escala) * 100}%`, backgroundColor: `${grupoActivo.color}33` }} /><div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(c.gastado / escala) * 100}%`, backgroundColor: grupoActivo.color }} /></div><p className={`mt-1 text-[11px] ${c.gastado > monto ? "text-amber-500" : "text-[var(--muted-foreground)]"}`}>{formatCOP(c.gastado)} gastado{monto <= 0 && c.gastado > 0 ? " · sin presupuesto asignado" : ` de ${formatCOP(monto)}`}</p></div><Input aria-label={`Presupuesto para ${c.nombre}`} className="w-28 text-right font-semibold tabular-nums" placeholder="$ 0" value={monto > 0 ? formatCOP(monto) : ""} onChange={(e) => setValor(c.id, parseCOP(e.target.value))} /><button type="button" onClick={() => abrirCategoria(c)} className="rounded p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]" aria-label={`Editar ${c.nombre}`}><Pencil size={14} /></button><button type="button" onClick={() => setEliminandoCategoria(c)} className="rounded p-1 text-[var(--muted-foreground)] hover:bg-red-500/10 hover:text-red-500" aria-label={`Eliminar ${c.nombre}`}><Trash2 size={14} /></button></div></div>;
            })}
          </div>}
          <Button type="button" variant="outline" className="w-full" onClick={() => abrirCategoria("nueva")}><Plus size={15} className="mr-1.5" /> Añadir categoría micro</Button>
        </CardContent>
      </Card>

      {categoriaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="categoria-title">
          <form onSubmit={(event) => { event.preventDefault(); guardarCategoria(); }} className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div><h2 id="categoria-title" className="text-lg font-semibold">{categoriaModal === "nueva" ? "Añadir categoría" : "Editar categoría"}</h2><p className="mt-1 text-sm text-[var(--muted-foreground)]">Elige el grupo macro que verá reflejado en la torta.</p></div>
              <Button type="button" variant="ghost" size="icon" onClick={() => setCategoriaModal(null)} aria-label="Cerrar"><X size={17} /></Button>
            </div>
            <div className="mt-5 space-y-4">
              <div className="space-y-1.5"><label htmlFor="nombreCategoria" className="text-sm font-medium">Nombre</label><Input id="nombreCategoria" value={nombreCategoria} onChange={(event) => setNombreCategoria(event.target.value)} placeholder="Ej. Aseo" autoFocus required /></div>
              <div className="space-y-1.5"><label htmlFor="grupoCategoria" className="text-sm font-medium">Categoría padre</label><Select id="grupoCategoria" value={grupoCategoria} onChange={(event) => setGrupoCategoria(event.target.value)}>{gruposMacro.map((grupo) => <option key={grupo.id} value={grupo.clave}>{grupo.nombre}</option>)}</Select></div>
              {errorCategoria && <p className="text-sm text-red-500">{errorCategoria}</p>}
            </div>
            <div className="mt-6 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setCategoriaModal(null)}>Cancelar</Button><Button type="submit" disabled={guardandoCategoria}>{guardandoCategoria ? "Guardando..." : "Guardar categoría"}</Button></div>
          </form>
        </div>
      )}
      <ConfirmDeleteDialog open={!!eliminandoCategoria} title="¿Eliminar esta categoría?" description={eliminandoCategoria ? `“${eliminandoCategoria.nombre}” se eliminará si no tiene movimientos ni subcategorías.` : undefined} onClose={() => setEliminandoCategoria(null)} onConfirm={async () => { if (!eliminandoCategoria) return; try { await eliminarCategoria(eliminandoCategoria.id); setEliminandoCategoria(null); router.refresh(); } catch (error) { setErrorCategoria(error instanceof Error ? error.message : "No pudimos eliminar la categoría."); setCategoriaModal(eliminandoCategoria); setEliminandoCategoria(null); } }} />
      {grupoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="grupo-title">
          <form onSubmit={(event) => { event.preventDefault(); guardarGrupo(); }} className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-xl">
            <div className="flex items-start justify-between gap-4"><div><h2 id="grupo-title" className="text-lg font-semibold">{grupoModal === "nuevo" ? "Añadir categoría macro" : "Editar categoría macro"}</h2><p className="mt-1 text-sm text-[var(--muted-foreground)]">Su color identificará el grupo en la torta y sus categorías micro.</p></div><Button type="button" variant="ghost" size="icon" onClick={() => setGrupoModal(null)} aria-label="Cerrar"><X size={17} /></Button></div>
            <div className="mt-5 space-y-4"><div className="space-y-1.5"><label htmlFor="nombreGrupo" className="text-sm font-medium">Nombre</label><Input id="nombreGrupo" value={nombreGrupo} onChange={(event) => setNombreGrupo(event.target.value)} placeholder="Ej. Inversión" autoFocus required /></div><div className="space-y-1.5"><label htmlFor="colorGrupo" className="text-sm font-medium">Color</label><div className="flex gap-2"><Input id="colorGrupo" type="color" className="w-14 cursor-pointer p-1" value={colorGrupo} onChange={(event) => setColorGrupo(event.target.value)} /><Input value={colorGrupo} onChange={(event) => setColorGrupo(event.target.value)} maxLength={7} /></div></div>{errorGrupo && <p className="text-sm text-red-500">{errorGrupo}</p>}</div>
            <div className="mt-6 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setGrupoModal(null)}>Cancelar</Button><Button type="submit" disabled={guardandoGrupo}>{guardandoGrupo ? "Guardando..." : "Guardar grupo"}</Button></div>
          </form>
        </div>
      )}
      <ConfirmDeleteDialog open={!!eliminandoGrupo} title="¿Eliminar esta categoría macro?" description={eliminandoGrupo ? `“${eliminandoGrupo.nombre}” solo puede eliminarse cuando no tenga categorías micro asociadas.` : undefined} onClose={() => setEliminandoGrupo(null)} onConfirm={async () => { if (!eliminandoGrupo) return; try { await eliminarGrupoPresupuesto(eliminandoGrupo.id); setEliminandoGrupo(null); router.refresh(); } catch (error) { setErrorGrupo(error instanceof Error ? error.message : "No pudimos eliminar el grupo macro."); setGrupoModal(eliminandoGrupo); setEliminandoGrupo(null); } }} />
    </div>
  );
}
