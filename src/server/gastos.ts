"use server";
import { db } from "@/db";
import { movimientos, categorias, componentesIngreso, gastosRecurrentes, pagosGastoRecurrente } from "@/db/schema";
import { eq, and, gte, lte, desc, sql } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";

export async function getMovimientos(periodo?: string) {
  ensureDb();
  if (!periodo) return db.select().from(movimientos).orderBy(desc(movimientos.fecha)).all();
  const [anio, mes] = periodo.split("-").map(Number);
  const desde = `${anio}-${String(mes).padStart(2, "0")}-01`;
  const hasta = `${anio}-${String(mes).padStart(2, "0")}-31`;
  return db
    .select()
    .from(movimientos)
    .where(and(gte(movimientos.fecha, desde), lte(movimientos.fecha, hasta)))
    .orderBy(desc(movimientos.fecha))
    .all();
}

export async function getIngresosParaPresupuesto(periodo: string) {
  ensureDb();
  return db
    .select({ total: sql<number>`coalesce(sum(${movimientos.monto}), 0)` })
    .from(movimientos)
    .where(and(
      eq(movimientos.tipo, "ingreso"),
      sql`coalesce(${movimientos.periodoPresupuesto}, substr(${movimientos.fecha}, 1, 7)) = ${periodo}`
    ))
    .get()?.total ?? 0;
}

export async function getCategorias() {
  ensureDb();
  return db.select().from(categorias).all();
}

export async function crearGastoRecurrente(data: {
  titulo: string;
  monto: number;
  categoriaId?: number | null;
  frecuenciaMeses: number;
  diaCobro: number;
  fechaInicio: string;
  nota?: string | null;
}) {
  ensureDb();
  if (!data.titulo.trim() || data.monto <= 0) throw new Error("El gasto recurrente necesita un título y un monto.");
  db.insert(gastosRecurrentes).values({
    ...data,
    titulo: data.titulo.trim(),
    frecuenciaMeses: Math.max(1, data.frecuenciaMeses),
    diaCobro: Math.min(31, Math.max(1, data.diaCobro)),
    activa: true,
  }).run();
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

function aplicaGastoRecurrente(regla: typeof gastosRecurrentes.$inferSelect, periodo: string) {
  const [anio, mes] = periodo.split("-").map(Number);
  const [inicioAnio, inicioMes] = regla.fechaInicio.slice(0, 7).split("-").map(Number);
  const diferenciaMeses = (anio - inicioAnio) * 12 + mes - inicioMes;
  return diferenciaMeses >= 0 && diferenciaMeses % regla.frecuenciaMeses === 0;
}

export async function getGastosFijosPeriodo(periodo: string) {
  ensureDb();
  const reglas = db.select().from(gastosRecurrentes).where(eq(gastosRecurrentes.activa, true)).all()
    .filter((regla) => aplicaGastoRecurrente(regla, periodo));
  return reglas.map((regla) => {
    let pago = db.select().from(pagosGastoRecurrente).where(and(eq(pagosGastoRecurrente.gastoRecurrenteId, regla.id), eq(pagosGastoRecurrente.periodo, periodo))).get();
    if (!pago) {
      const result = db.insert(pagosGastoRecurrente).values({ gastoRecurrenteId: regla.id, periodo, estado: "pendiente" }).run();
      pago = db.select().from(pagosGastoRecurrente).where(eq(pagosGastoRecurrente.id, Number(result.lastInsertRowid))).get()!;
    }
    return { regla, pago };
  });
}

export async function confirmarGastoFijo(pagoId: number) {
  ensureDb();
  const pago = db.select().from(pagosGastoRecurrente).where(eq(pagosGastoRecurrente.id, pagoId)).get();
  if (!pago || pago.estado === "pagado") return;
  const regla = db.select().from(gastosRecurrentes).where(eq(gastosRecurrentes.id, pago.gastoRecurrenteId)).get();
  if (!regla) throw new Error("No encontramos la regla de este gasto fijo.");
  const fecha = new Date().toISOString().slice(0, 10);
  db.transaction((tx) => {
    const movimiento = tx.insert(movimientos).values({ fecha, tipo: "gasto", monto: regla.monto, categoriaId: regla.categoriaId, titulo: regla.titulo, nota: regla.nota }).run();
    tx.update(pagosGastoRecurrente).set({ estado: "pagado", fechaPago: fecha, movimientoId: Number(movimiento.lastInsertRowid) }).where(eq(pagosGastoRecurrente.id, pagoId)).run();
  });
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function deshacerConfirmacionGastoFijo(pagoId: number) {
  ensureDb();
  const pago = db.select().from(pagosGastoRecurrente).where(eq(pagosGastoRecurrente.id, pagoId)).get();
  if (!pago || pago.estado !== "pagado") return;

  db.transaction((tx) => {
    if (pago.movimientoId) tx.delete(movimientos).where(eq(movimientos.id, pago.movimientoId)).run();
    tx.update(pagosGastoRecurrente).set({ estado: "pendiente", fechaPago: null, movimientoId: null }).where(eq(pagosGastoRecurrente.id, pagoId)).run();
  });
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function actualizarGastoRecurrente(id: number, data: {
  titulo: string;
  monto: number;
  categoriaId?: number | null;
  frecuenciaMeses: number;
  diaCobro: number;
  fechaInicio: string;
  nota?: string | null;
}) {
  ensureDb();
  if (!data.titulo.trim() || data.monto <= 0) throw new Error("El gasto recurrente necesita un título y un monto.");
  db.update(gastosRecurrentes).set({
    ...data,
    titulo: data.titulo.trim(),
    frecuenciaMeses: Math.max(1, data.frecuenciaMeses),
    diaCobro: Math.min(31, Math.max(1, data.diaCobro)),
  }).where(eq(gastosRecurrentes.id, id)).run();
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function eliminarGastoRecurrente(id: number) {
  ensureDb();
  db.update(gastosRecurrentes).set({ activa: false }).where(eq(gastosRecurrentes.id, id)).run();
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function getMovimientosRango(desde: string, hasta: string) {
  ensureDb();
  return db
    .select()
    .from(movimientos)
    .where(and(gte(movimientos.fecha, desde), lte(movimientos.fecha, hasta)))
    .orderBy(desc(movimientos.fecha))
    .all();
}

export async function crearMovimiento(data: {
  fecha: string;
  tipo: "ingreso" | "gasto";
  monto: number;
  categoriaId?: number | null;
  fuenteIngresoId?: number | null;
  periodoIngreso?: string | null;
  periodoPresupuesto?: string | null;
  titulo?: string | null;
  esAhorro?: boolean;
  nota?: string | null;
}) {
  ensureDb();
  db.insert(movimientos).values(data).run();
  revalidatePath("/gastos");
  revalidatePath("/ingresos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function actualizarMovimiento(
  id: number,
  data: {
    fecha: string;
    tipo: "ingreso" | "gasto";
    monto: number;
    categoriaId?: number | null;
    periodoIngreso?: string | null;
    periodoPresupuesto?: string | null;
    titulo?: string | null;
    esAhorro?: boolean;
    nota?: string | null;
  }
) {
  ensureDb();
  db.update(movimientos).set(data).where(eq(movimientos.id, id)).run();
  revalidatePath("/gastos");
  revalidatePath("/gastos/semanal");
  revalidatePath("/ingresos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function eliminarMovimiento(id: number) {
  ensureDb();
  db.delete(componentesIngreso).where(eq(componentesIngreso.movimientoId, id)).run();
  db.delete(movimientos).where(eq(movimientos.id, id)).run();
  revalidatePath("/gastos");
  revalidatePath("/ingresos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function crearCategoria(data: {
  nombre: string;
  padreId?: number | null;
  color: string;
  icono: string;
  grupoMacro?: string;
}) {
  ensureDb();
  if (!data.nombre.trim()) throw new Error("La categoría necesita un nombre.");
  db.insert(categorias).values({ ...data, nombre: data.nombre.trim() }).run();
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function actualizarCategoria(id: number, data: {
  nombre: string;
  grupoMacro: string;
}) {
  ensureDb();
  if (!data.nombre.trim()) throw new Error("La categoría necesita un nombre.");
  db.update(categorias).set({ nombre: data.nombre.trim(), grupoMacro: data.grupoMacro }).where(eq(categorias.id, id)).run();
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function eliminarCategoria(id: number) {
  ensureDb();
  const tieneHijas = db.select().from(categorias).where(eq(categorias.padreId, id)).get();
  const tieneMovimientos = db.select().from(movimientos).where(eq(movimientos.categoriaId, id)).get();
  if (tieneHijas || tieneMovimientos) throw new Error("No puedes eliminar una categoría que ya tiene subcategorías o movimientos.");
  db.delete(categorias).where(eq(categorias.id, id)).run();
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}
