"use server";
import { db } from "@/db";
import { comprasUsd, acciones, comprasAccion } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";

// ---- Dólares ----

export async function getComprasUsd() {
  ensureDb();
  return db.select().from(comprasUsd).orderBy(desc(comprasUsd.fecha)).all();
}

export async function crearCompraUsd(data: {
  fecha: string;
  cantidadUsd: number;
  trmCompra: number;
  nota?: string | null;
}) {
  ensureDb();
  db.insert(comprasUsd).values(data).run();
  revalidatePath("/ahorros/dolares");
  revalidatePath("/ahorros");
}

export async function actualizarCompraUsd(
  id: number,
  data: { fecha: string; cantidadUsd: number; trmCompra: number; nota?: string | null }
) {
  ensureDb();
  db.update(comprasUsd).set(data).where(eq(comprasUsd.id, id)).run();
  revalidatePath("/ahorros/dolares");
  revalidatePath("/ahorros");
}

export async function eliminarCompraUsd(id: number) {
  ensureDb();
  db.delete(comprasUsd).where(eq(comprasUsd.id, id)).run();
  revalidatePath("/ahorros/dolares");
  revalidatePath("/ahorros");
}

// ---- Acciones ----

export async function getAcciones() {
  ensureDb();
  return db.select().from(acciones).where(eq(acciones.activa, true)).all();
}

export async function getComprasAccion(accionId: number) {
  ensureDb();
  return db
    .select()
    .from(comprasAccion)
    .where(eq(comprasAccion.accionId, accionId))
    .orderBy(desc(comprasAccion.fecha))
    .all();
}

export async function getTodasComprasAccion() {
  ensureDb();
  return db.select().from(comprasAccion).all();
}

export async function crearCompraAccion(data: {
  ticker: string;
  nombre: string;
  fecha: string;
  cantidad: number;
  precioCompra: number;
  nota?: string | null;
}) {
  ensureDb();
  const ticker = data.ticker.trim().toUpperCase();
  let accion = db.select().from(acciones).where(eq(acciones.ticker, ticker)).get();

  if (!accion) {
    db.insert(acciones).values({ ticker, nombre: data.nombre, activa: true }).run();
    accion = db.select().from(acciones).where(eq(acciones.ticker, ticker)).get();
  } else if (!accion.activa) {
    db.update(acciones).set({ activa: true }).where(eq(acciones.id, accion.id)).run();
  }

  db.insert(comprasAccion).values({
    accionId: accion!.id,
    fecha: data.fecha,
    cantidad: data.cantidad,
    precioCompra: data.precioCompra,
    nota: data.nota ?? null,
  }).run();

  revalidatePath("/ahorros/acciones");
  revalidatePath("/ahorros");
}

export async function actualizarCompraAccion(
  id: number,
  data: { fecha: string; cantidad: number; precioCompra: number; nota?: string | null }
) {
  ensureDb();
  db.update(comprasAccion).set(data).where(eq(comprasAccion.id, id)).run();
  revalidatePath("/ahorros/acciones");
  revalidatePath("/ahorros");
}

export async function eliminarCompraAccion(id: number) {
  ensureDb();
  db.delete(comprasAccion).where(eq(comprasAccion.id, id)).run();
  revalidatePath("/ahorros/acciones");
  revalidatePath("/ahorros");
}

export async function archivarAccion(id: number) {
  ensureDb();
  db.update(acciones).set({ activa: false }).where(eq(acciones.id, id)).run();
  revalidatePath("/ahorros/acciones");
  revalidatePath("/ahorros");
}
