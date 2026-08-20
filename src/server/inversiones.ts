"use server";
import { db } from "@/db";
import { comprasUsd, acciones, comprasAccion, movimientos, categorias } from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";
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
  usarPresupuesto: boolean;
  categoriaId?: number | null;
  periodoPresupuesto?: string | null;
}) {
  ensureDb();
  const montoCop = Math.round(data.cantidadUsd * data.trmCompra);
  if (data.usarPresupuesto && (!data.categoriaId || !data.periodoPresupuesto)) throw new Error("Selecciona el sobre y el mes que financiarán esta compra.");
  db.transaction((tx) => {
    let movimientoId: number | null = null;
    if (data.usarPresupuesto) {
      const movimiento = tx.insert(movimientos).values({ fecha: data.fecha, tipo: "gasto", monto: montoCop, categoriaId: data.categoriaId, periodoPresupuesto: data.periodoPresupuesto, titulo: "Compra de dólares", esAhorro: true, nota: data.nota ?? null }).run();
      movimientoId = Number(movimiento.lastInsertRowid);
    }
    tx.insert(comprasUsd).values({ fecha: data.fecha, cantidadUsd: data.cantidadUsd, trmCompra: data.trmCompra, nota: data.nota, movimientoId }).run();
  });
  revalidatePath("/ahorros/dolares");
  revalidatePath("/ahorros");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function clasificarAhorroPendienteEnDolares(data: {
  movimientoId: number;
  cantidadUsd: number;
  periodoPresupuesto?: string;
  nota?: string | null;
}) {
  ensureDb();
  if (!Number.isFinite(data.cantidadUsd) || data.cantidadUsd <= 0) throw new Error("Ingresa cuántos dólares recibiste.");
  const movimiento = db.select().from(movimientos).where(eq(movimientos.id, data.movimientoId)).get();
  const compraExistente = db.select().from(comprasUsd).where(eq(comprasUsd.movimientoId, data.movimientoId)).get();
  const inversion = db.select().from(categorias).where(and(eq(categorias.nombre, "Inversión"), eq(categorias.grupoMacro, "ahorro"))).get();
  if (!movimiento || movimiento.tipo !== "gasto" || !movimiento.esAhorro || movimiento.cuentaAhorroId || compraExistente) {
    throw new Error("Este ahorro ya no está disponible para clasificar.");
  }
  if (!inversion) throw new Error("No encontramos la categoría Inversión en el presupuesto.");
  const trmEfectiva = movimiento.monto / data.cantidadUsd;

  db.transaction((tx) => {
    tx.update(movimientos).set({
      categoriaId: inversion.id,
      periodoPresupuesto: data.periodoPresupuesto ?? movimiento.periodoPresupuesto ?? movimiento.fecha.slice(0, 7),
      titulo: movimiento.titulo || "Compra de dólares",
      nota: data.nota?.trim() || movimiento.nota,
    }).where(eq(movimientos.id, movimiento.id)).run();
    tx.insert(comprasUsd).values({
      fecha: movimiento.fecha,
      cantidadUsd: data.cantidadUsd,
      trmCompra: trmEfectiva,
      nota: data.nota?.trim() || movimiento.nota,
      movimientoId: movimiento.id,
    }).run();
  });
  revalidatePath("/ahorros/dolares");
  revalidatePath("/ahorros");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function actualizarCompraUsd(
  id: number,
  data: { fecha: string; cantidadUsd: number; trmCompra: number; nota?: string | null }
) {
  ensureDb();
  const compra = db.select().from(comprasUsd).where(eq(comprasUsd.id, id)).get();
  if (!compra) return;
  db.transaction((tx) => {
    tx.update(comprasUsd).set(data).where(eq(comprasUsd.id, id)).run();
    if (compra.movimientoId) tx.update(movimientos).set({ fecha: data.fecha, monto: Math.round(data.cantidadUsd * data.trmCompra), nota: data.nota ?? null }).where(eq(movimientos.id, compra.movimientoId)).run();
  });
  revalidatePath("/ahorros/dolares");
  revalidatePath("/ahorros");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function eliminarCompraUsd(id: number) {
  ensureDb();
  const compra = db.select().from(comprasUsd).where(eq(comprasUsd.id, id)).get();
  db.transaction((tx) => {
    if (compra?.movimientoId) tx.delete(movimientos).where(eq(movimientos.id, compra.movimientoId)).run();
    tx.delete(comprasUsd).where(eq(comprasUsd.id, id)).run();
  });
  revalidatePath("/ahorros/dolares");
  revalidatePath("/ahorros");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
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
