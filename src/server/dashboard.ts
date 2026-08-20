"use server";
import { db } from "@/db";
import { movimientos, pagosDeuda } from "@/db/schema";
import { and, asc, eq, sql } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { requireUserId } from "./user";

export interface TendenciaRow {
  periodo: string;
  tipo: "ingreso" | "gasto";
  total: number;
}

export async function getTendenciaMensual(): Promise<TendenciaRow[]> {
  await ensureDb();
  const userId = await requireUserId();
  return db
    .select({
      periodo: sql<string>`coalesce(${movimientos.periodoPresupuesto}, substr(${movimientos.fecha}, 1, 7))`,
      tipo: movimientos.tipo,
      total: sql<number>`sum(${movimientos.monto})`.mapWith(Number),
    })
    .from(movimientos)
    .where(eq(movimientos.userId, userId))
    .groupBy(sql`coalesce(${movimientos.periodoPresupuesto}, substr(${movimientos.fecha}, 1, 7))`, movimientos.tipo)
    ;
}

export async function getMovimientosDashboard(periodo: string) {
  await ensureDb();
  const userId = await requireUserId();
  return db
    .select()
    .from(movimientos)
    .where(and(eq(movimientos.userId, userId), sql`coalesce(${movimientos.periodoPresupuesto}, substr(${movimientos.fecha}, 1, 7)) = ${periodo}`))
    .orderBy(asc(movimientos.fecha), asc(movimientos.id))
    ;
}

export async function getPagosDeudaDashboard(periodo: string) {
  await ensureDb();
  const userId = await requireUserId();
  return db
    .select()
    .from(pagosDeuda)
    .where(and(eq(pagosDeuda.userId, userId), sql`substr(${pagosDeuda.fecha}, 1, 7) = ${periodo} AND ${pagosDeuda.tipo} = 'pago'`))
    .orderBy(asc(pagosDeuda.fecha))
    ;
}
