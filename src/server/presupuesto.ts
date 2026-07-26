"use server";
import { db } from "@/db";
import { presupuestos, movimientos, categorias } from "@/db/schema";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";

export async function getPresupuestos(periodo: string) {
  ensureDb();
  return db.select().from(presupuestos).where(eq(presupuestos.periodo, periodo)).all();
}

export async function getGastoPorCategoria(periodo: string) {
  ensureDb();
  const [anio, mes] = periodo.split("-").map(Number);
  const desde = `${anio}-${String(mes).padStart(2, "0")}-01`;
  const hasta = `${anio}-${String(mes).padStart(2, "0")}-31`;
  return db
    .select({
      categoriaId: movimientos.categoriaId,
      total: sql<number>`sum(${movimientos.monto})`,
    })
    .from(movimientos)
    .where(
      and(
        eq(movimientos.tipo, "gasto"),
        gte(movimientos.fecha, desde),
        lte(movimientos.fecha, hasta)
      )
    )
    .groupBy(movimientos.categoriaId)
    .all();
}

export async function upsertPresupuesto(data: {
  categoriaId: number;
  periodo: string;
  monto: number;
}) {
  ensureDb();
  const existing = db
    .select()
    .from(presupuestos)
    .where(
      and(
        eq(presupuestos.categoriaId, data.categoriaId),
        eq(presupuestos.periodo, data.periodo)
      )
    )
    .get();

  if (existing) {
    db.update(presupuestos).set({ monto: data.monto }).where(eq(presupuestos.id, existing.id)).run();
  } else {
    db.insert(presupuestos).values(data).run();
  }
  revalidatePath("/presupuesto");
}
