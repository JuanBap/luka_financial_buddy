"use server";
import { db } from "@/db";
import { comprasUsd, acciones, comprasAccion, movimientos, categorias } from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { requireUserId } from "./user";

// ---- Dólares ----

export async function getComprasUsd() {
  await ensureDb();
  const userId = await requireUserId();
  return await db.select().from(comprasUsd).where(eq(comprasUsd.userId, userId)).orderBy(desc(comprasUsd.fecha));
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
  await ensureDb();
  const userId = await requireUserId();
  const montoCop = Math.round(data.cantidadUsd * data.trmCompra);
  if (data.usarPresupuesto && (!data.categoriaId || !data.periodoPresupuesto)) throw new Error("Selecciona el sobre y el mes que financiarán esta compra.");
  await db.transaction(async (tx) => {
    let movimientoId: number | null = null;
    if (data.usarPresupuesto) {
      const [movimiento] = await tx.insert(movimientos).values({ userId, fecha: data.fecha, tipo: "gasto", monto: montoCop, categoriaId: data.categoriaId, periodoPresupuesto: data.periodoPresupuesto, titulo: "Compra de dólares", esAhorro: true, nota: data.nota ?? null }).returning({ id: movimientos.id });
      movimientoId = movimiento.id;
    }
    await tx.insert(comprasUsd).values({ userId, fecha: data.fecha, cantidadUsd: data.cantidadUsd, trmCompra: data.trmCompra, nota: data.nota, movimientoId });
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
  await ensureDb();
  const userId = await requireUserId();
  if (!Number.isFinite(data.cantidadUsd) || data.cantidadUsd <= 0) throw new Error("Ingresa cuántos dólares recibiste.");
  const movimiento = await db.select().from(movimientos).where(and(eq(movimientos.userId, userId), eq(movimientos.id, data.movimientoId))).limit(1).then((rows) => rows[0]);
  const compraExistente = await db.select().from(comprasUsd).where(and(eq(comprasUsd.userId, userId), eq(comprasUsd.movimientoId, data.movimientoId))).limit(1).then((rows) => rows[0]);
  const inversion = await db.select().from(categorias).where(and(eq(categorias.userId, userId), eq(categorias.nombre, "Inversión"), eq(categorias.grupoMacro, "ahorro"))).limit(1).then((rows) => rows[0]);
  if (!movimiento || movimiento.tipo !== "gasto" || !movimiento.esAhorro || movimiento.cuentaAhorroId || compraExistente) {
    throw new Error("Este ahorro ya no está disponible para clasificar.");
  }
  if (!inversion) throw new Error("No encontramos la categoría Inversión en el presupuesto.");
  const trmEfectiva = movimiento.monto / data.cantidadUsd;

  await db.transaction(async (tx) => {
    await tx.update(movimientos).set({
      categoriaId: inversion.id,
      periodoPresupuesto: data.periodoPresupuesto ?? movimiento.periodoPresupuesto ?? movimiento.fecha.slice(0, 7),
      titulo: movimiento.titulo || "Compra de dólares",
      nota: data.nota?.trim() || movimiento.nota,
    }).where(and(eq(movimientos.userId, userId), eq(movimientos.id, movimiento.id)));
    await tx.insert(comprasUsd).values({
      userId, fecha: movimiento.fecha,
      cantidadUsd: data.cantidadUsd,
      trmCompra: trmEfectiva,
      nota: data.nota?.trim() || movimiento.nota,
      movimientoId: movimiento.id,
    });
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
  await ensureDb();
  const userId = await requireUserId();
  const compra = await db.select().from(comprasUsd).where(and(eq(comprasUsd.userId, userId), eq(comprasUsd.id, id))).limit(1).then((rows) => rows[0]);
  if (!compra) return;
  await db.transaction(async (tx) => {
    await tx.update(comprasUsd).set(data).where(and(eq(comprasUsd.userId, userId), eq(comprasUsd.id, id)));
    if (compra.movimientoId) await tx.update(movimientos).set({ fecha: data.fecha, monto: Math.round(data.cantidadUsd * data.trmCompra), nota: data.nota ?? null }).where(and(eq(movimientos.userId, userId), eq(movimientos.id, compra.movimientoId)));
  });
  revalidatePath("/ahorros/dolares");
  revalidatePath("/ahorros");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function eliminarCompraUsd(id: number) {
  await ensureDb();
  const userId = await requireUserId();
  const compra = await db.select().from(comprasUsd).where(and(eq(comprasUsd.userId, userId), eq(comprasUsd.id, id))).limit(1).then((rows) => rows[0]);
  await db.transaction(async (tx) => {
    if (compra?.movimientoId) await tx.delete(movimientos).where(and(eq(movimientos.userId, userId), eq(movimientos.id, compra.movimientoId)));
    await tx.delete(comprasUsd).where(and(eq(comprasUsd.userId, userId), eq(comprasUsd.id, id)));
  });
  revalidatePath("/ahorros/dolares");
  revalidatePath("/ahorros");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

// ---- Acciones ----

export async function getAcciones() {
  await ensureDb();
  const userId = await requireUserId();
  return await db.select().from(acciones).where(and(eq(acciones.userId, userId), eq(acciones.activa, true)));
}

export async function getComprasAccion(accionId: number) {
  await ensureDb();
  const userId = await requireUserId();
  return db
    .select()
    .from(comprasAccion)
    .where(and(eq(comprasAccion.userId, userId), eq(comprasAccion.accionId, accionId)))
    .orderBy(desc(comprasAccion.fecha))
    ;
}

export async function getTodasComprasAccion() {
  await ensureDb();
  const userId = await requireUserId();
  return await db.select().from(comprasAccion).where(eq(comprasAccion.userId, userId));
}

export async function crearCompraAccion(data: {
  ticker: string;
  nombre: string;
  fecha: string;
  cantidad: number;
  precioCompra: number;
  nota?: string | null;
}) {
  await ensureDb();
  const userId = await requireUserId();
  const ticker = data.ticker.trim().toUpperCase();
  let accion = await db.select().from(acciones).where(and(eq(acciones.userId, userId), eq(acciones.ticker, ticker))).limit(1).then((rows) => rows[0]);

  if (!accion) {
    await db.insert(acciones).values({ userId, ticker, nombre: data.nombre, activa: true });
    accion = await db.select().from(acciones).where(and(eq(acciones.userId, userId), eq(acciones.ticker, ticker))).limit(1).then((rows) => rows[0]);
  } else if (!accion.activa) {
    await db.update(acciones).set({ activa: true }).where(and(eq(acciones.userId, userId), eq(acciones.id, accion.id)));
  }

  await db.insert(comprasAccion).values({
    userId, accionId: accion!.id,
    fecha: data.fecha,
    cantidad: data.cantidad,
    precioCompra: data.precioCompra,
    nota: data.nota ?? null,
  });

  revalidatePath("/ahorros/acciones");
  revalidatePath("/ahorros");
}

export async function actualizarCompraAccion(
  id: number,
  data: { fecha: string; cantidad: number; precioCompra: number; nota?: string | null }
) {
  await ensureDb();
  const userId = await requireUserId();
  await db.update(comprasAccion).set(data).where(and(eq(comprasAccion.userId, userId), eq(comprasAccion.id, id)));
  revalidatePath("/ahorros/acciones");
  revalidatePath("/ahorros");
}

export async function eliminarCompraAccion(id: number) {
  await ensureDb();
  const userId = await requireUserId();
  await db.delete(comprasAccion).where(and(eq(comprasAccion.userId, userId), eq(comprasAccion.id, id)));
  revalidatePath("/ahorros/acciones");
  revalidatePath("/ahorros");
}

export async function archivarAccion(id: number) {
  await ensureDb();
  const userId = await requireUserId();
  await db.update(acciones).set({ activa: false }).where(and(eq(acciones.userId, userId), eq(acciones.id, id)));
  revalidatePath("/ahorros/acciones");
  revalidatePath("/ahorros");
}
