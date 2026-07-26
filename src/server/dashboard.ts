"use server";
import { db } from "@/db";
import { movimientos } from "@/db/schema";
import { sql } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";

export interface TendenciaRow {
  periodo: string;
  tipo: "ingreso" | "gasto";
  total: number;
}

export async function getTendenciaMensual(): Promise<TendenciaRow[]> {
  ensureDb();
  return db
    .select({
      periodo: sql<string>`substr(${movimientos.fecha}, 1, 7)`,
      tipo: movimientos.tipo,
      total: sql<number>`sum(${movimientos.monto})`,
    })
    .from(movimientos)
    .groupBy(sql`substr(${movimientos.fecha}, 1, 7)`, movimientos.tipo)
    .all();
}
