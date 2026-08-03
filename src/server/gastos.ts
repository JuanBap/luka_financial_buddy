"use server";
import { db } from "@/db";
import { movimientos, categorias, componentesIngreso } from "@/db/schema";
import { eq, and, gte, lte, desc } from "drizzle-orm";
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

export async function getCategorias() {
  ensureDb();
  return db.select().from(categorias).all();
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
}) {
  ensureDb();
  db.insert(categorias).values(data).run();
  revalidatePath("/gastos");
}

export async function eliminarCategoria(id: number) {
  ensureDb();
  db.delete(categorias).where(eq(categorias.id, id)).run();
  revalidatePath("/gastos");
}
