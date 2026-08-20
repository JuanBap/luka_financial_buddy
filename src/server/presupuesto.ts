"use server";
import { db } from "@/db";
import { presupuestos, movimientos, categorias, fuentesIngreso, deudas, aportes, perfil, gruposPresupuesto } from "@/db/schema";
import { eq, and, gte, lte, sql, asc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { generarAporte } from "./aportes";
import { periodoActual } from "@/lib/money";

export async function getPresupuestos(periodo: string) {
  ensureDb();
  return db.select().from(presupuestos).where(eq(presupuestos.periodo, periodo)).all();
}

export async function getGastoPorCategoria(periodo: string) {
  ensureDb();
  return db
    .select({
      categoriaId: movimientos.categoriaId,
      total: sql<number>`sum(${movimientos.monto})`,
    })
    .from(movimientos)
    .where(
      and(
        eq(movimientos.tipo, "gasto"),
        sql`coalesce(${movimientos.periodoPresupuesto}, substr(${movimientos.fecha}, 1, 7)) = ${periodo}`
      )
    )
    .groupBy(movimientos.categoriaId)
    .all();
}

export interface ResumenPlan {
  ingresoFijo: number;
  ingresoEsManual: boolean;
  ingresoEsRegistrado: boolean;
  aporteTotal: number;
  cuotasDeudas: number;
  disponible: number;
  gastoTotalPeriodo: number;
  gastoSinCategoria: number;
  gruposMacro: {
    id: number;
    clave: string;
    nombre: string;
    color: string;
    orden: number;
  }[];
  categoriasRaiz: {
    id: number;
    nombre: string;
    color: string;
    grupoMacro: string;
    gastado: number;
    promedio3m: number;
    presupuesto: number;
  }[];
}

export async function getResumenPlan(periodo: string): Promise<ResumenPlan> {
  ensureDb();

  // Prioridad para el ingreso del mes:
  // 1) ingresos reales ya registrados en el periodo (lo que de verdad llegó)
  // 2) ingreso neto manual definido en el perfil
  // 3) suma de fuentes de ingreso activas (bruto, estimado)
  const ingresosRegistradosRow = db
    .select({ total: sql<number>`sum(${movimientos.monto})` })
    .from(movimientos)
    .where(and(
      eq(movimientos.tipo, "ingreso"),
      sql`coalesce(${movimientos.periodoPresupuesto}, substr(${movimientos.fecha}, 1, 7)) = ${periodo}`
    ))
    .get();
  const ingresoRegistrado = ingresosRegistradosRow?.total ?? 0;
  const ingresoEsRegistrado = ingresoRegistrado > 0;

  const perfilData = db.select().from(perfil).get();
  const ingresoManual = perfilData?.ingresoNetoManual ?? 0;
  const ingresoEsManual = !ingresoEsRegistrado && ingresoManual > 0;
  const ingresoEsNeto = ingresoEsRegistrado || ingresoEsManual;

  const fuentes = db.select().from(fuentesIngreso).where(eq(fuentesIngreso.activa, true)).all();
  const ingresoFijo = ingresoEsRegistrado
    ? ingresoRegistrado
    : ingresoEsManual
      ? ingresoManual
      : fuentes.reduce((s, f) => s + f.montoMensual, 0);

  // Si el ingreso ya es neto (registrado o manual), los aportes ya están
  // descontados y no se vuelven a restar del disponible.
  let aporteTotal = 0;
  if (!ingresoEsNeto) {
    let aporte = db.select().from(aportes).where(eq(aportes.periodo, periodo)).get() ?? null;
    if (!aporte && ingresoFijo > 0 && periodo === periodoActual()) {
      try {
        aporte = await generarAporte(periodo);
      } catch {
        aporte = null;
      }
    }
    aporteTotal = aporte?.total ?? 0;
  }

  const deudasActivas = db.select().from(deudas).where(eq(deudas.activa, true)).all();
  const cuotasDeudas = deudasActivas.reduce((s, d) => s + d.cuotaMinima, 0);

  const cats = db.select().from(categorias).all();
  const catMap = new Map(cats.map((c) => [c.id, c]));
  const raices = cats.filter(
    // Los aportes a una deuda sí consumen presupuesto; "Aportes" (la
    // categoría histórica de prestaciones) sigue fuera de los sobres.
    (c) => !c.padreId && c.nombre !== "Aportes"
  );

  // Gasto del periodo con rollup a raíz
  const gastoRows = await getGastoPorCategoria(periodo);
  const gastoTotalPeriodo = db.select({ total: sql<number>`coalesce(sum(${movimientos.monto}), 0)` }).from(movimientos).where(and(eq(movimientos.tipo, "gasto"), sql`coalesce(${movimientos.periodoPresupuesto}, substr(${movimientos.fecha}, 1, 7)) = ${periodo}`)).get()?.total ?? 0;
  const gastoSinCategoria = db.select({ total: sql<number>`coalesce(sum(${movimientos.monto}), 0)` }).from(movimientos).where(and(eq(movimientos.tipo, "gasto"), sql`${movimientos.categoriaId} is null`, sql`coalesce(${movimientos.periodoPresupuesto}, substr(${movimientos.fecha}, 1, 7)) = ${periodo}`)).get()?.total ?? 0;
  const gastadoPorRaiz = new Map<number, number>();
  for (const row of gastoRows) {
    if (!row.categoriaId) continue;
    const cat = catMap.get(row.categoriaId);
    if (!cat) continue;
    const raizId = cat.padreId ?? cat.id;
    gastadoPorRaiz.set(raizId, (gastadoPorRaiz.get(raizId) ?? 0) + row.total);
  }

  // Promedio mensual de los últimos 90 días (rollup a raíz)
  const hoy = new Date();
  const hace90 = new Date(hoy.getTime() - 90 * 24 * 60 * 60 * 1000);
  const desde90 = hace90.toISOString().split("T")[0];
  const histRows = db
    .select({
      categoriaId: movimientos.categoriaId,
      total: sql<number>`sum(${movimientos.monto})`,
    })
    .from(movimientos)
    .where(and(eq(movimientos.tipo, "gasto"), gte(movimientos.fecha, desde90)))
    .groupBy(movimientos.categoriaId)
    .all();
  const promedioPorRaiz = new Map<number, number>();
  for (const row of histRows) {
    if (!row.categoriaId) continue;
    const cat = catMap.get(row.categoriaId);
    if (!cat) continue;
    const raizId = cat.padreId ?? cat.id;
    promedioPorRaiz.set(raizId, (promedioPorRaiz.get(raizId) ?? 0) + row.total);
  }

  const presupuestosRows = db
    .select()
    .from(presupuestos)
    .where(eq(presupuestos.periodo, periodo))
    .all();
  const presMap = new Map(presupuestosRows.map((p) => [p.categoriaId, p.monto]));
  const gruposMacro = db.select().from(gruposPresupuesto).orderBy(asc(gruposPresupuesto.orden)).all();

  return {
    ingresoFijo,
    ingresoEsManual: ingresoEsNeto,
    ingresoEsRegistrado,
    aporteTotal,
    cuotasDeudas,
    // El presupuesto parte del ingreso completo. Aportes y cuotas son
    // obligaciones informativas hasta que el usuario registre su pago real.
    disponible: ingresoFijo,
    gastoTotalPeriodo,
    gastoSinCategoria,
    gruposMacro,
    categoriasRaiz: raices.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      color: c.color,
      // Las cuotas son una obligación básica aunque la categoría antigua se
      // hubiera creado dentro de Gustos.
      grupoMacro: c.nombre === "Deudas" ? "necesidad" : c.grupoMacro,
      gastado: gastadoPorRaiz.get(c.id) ?? 0,
      promedio3m: Math.round((promedioPorRaiz.get(c.id) ?? 0) / 3),
      presupuesto: presMap.get(c.id) ?? 0,
    })),
  };
}

function colorValido(color: string) {
  return /^#[0-9a-f]{6}$/i.test(color);
}

export async function crearGrupoPresupuesto(data: { nombre: string; color: string }) {
  ensureDb();
  const nombre = data.nombre.trim();
  if (!nombre) throw new Error("El grupo macro necesita un nombre.");
  if (!colorValido(data.color)) throw new Error("Elige un color válido.");
  const existentes = db.select().from(gruposPresupuesto).all();
  const base = nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "grupo";
  let clave = base;
  let consecutivo = 2;
  while (existentes.some((grupo) => grupo.clave === clave)) clave = `${base}-${consecutivo++}`;
  const orden = existentes.reduce((maximo, grupo) => Math.max(maximo, grupo.orden), 0) + 1;
  db.insert(gruposPresupuesto).values({ clave, nombre, color: data.color, orden }).run();
  revalidatePath("/presupuesto");
}

export async function actualizarGrupoPresupuesto(id: number, data: { nombre: string; color: string }) {
  ensureDb();
  const nombre = data.nombre.trim();
  if (!nombre) throw new Error("El grupo macro necesita un nombre.");
  if (!colorValido(data.color)) throw new Error("Elige un color válido.");
  db.update(gruposPresupuesto).set({ nombre, color: data.color }).where(eq(gruposPresupuesto.id, id)).run();
  revalidatePath("/presupuesto");
}

export async function eliminarGrupoPresupuesto(id: number) {
  ensureDb();
  const grupo = db.select().from(gruposPresupuesto).where(eq(gruposPresupuesto.id, id)).get();
  if (!grupo) return;
  const categoriaAsignada = db.select().from(categorias).where(eq(categorias.grupoMacro, grupo.clave)).get();
  if (categoriaAsignada) throw new Error("Mueve o elimina sus categorías antes de borrar este grupo macro.");
  db.delete(gruposPresupuesto).where(eq(gruposPresupuesto.id, id)).run();
  revalidatePath("/presupuesto");
}

export async function guardarPresupuestos(
  periodo: string,
  items: { categoriaId: number; monto: number }[]
) {
  ensureDb();
  for (const item of items) {
    const existing = db
      .select()
      .from(presupuestos)
      .where(
        and(
          eq(presupuestos.categoriaId, item.categoriaId),
          eq(presupuestos.periodo, periodo)
        )
      )
      .get();

    if (item.monto <= 0) {
      if (existing) db.delete(presupuestos).where(eq(presupuestos.id, existing.id)).run();
    } else if (existing) {
      db.update(presupuestos).set({ monto: item.monto }).where(eq(presupuestos.id, existing.id)).run();
    } else {
      db.insert(presupuestos).values({ ...item, periodo }).run();
    }
  }
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function upsertPresupuesto(data: {
  categoriaId: number;
  periodo: string;
  monto: number;
}) {
  await guardarPresupuestos(data.periodo, [{ categoriaId: data.categoriaId, monto: data.monto }]);
}
