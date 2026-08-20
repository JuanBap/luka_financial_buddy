"use server";

import { db } from "@/db";
import { categorias, deudas, movimientos, pagosDeuda } from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { hoyISO } from "@/lib/money";
import { requireUserId } from "./user";
import { cachedUserQuery, invalidateUserCache } from "./cache";

function revalidarDeudas(userId: string) {
  invalidateUserCache(userId);
  revalidatePath("/deudas");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function getDeudas() {
  await ensureDb();
  const userId = await requireUserId();
  return cachedUserQuery("deudas-activas", userId, () =>
    db.select().from(deudas).where(and(eq(deudas.userId, userId), eq(deudas.activa, true)))
  );
}

export async function getTodasDeudas() {
  await ensureDb();
  const userId = await requireUserId();
  return await db.select().from(deudas).where(eq(deudas.userId, userId));
}

export async function getPagosDeuda(deudaId: number) {
  await ensureDb();
  const userId = await requireUserId();
  return await db.select().from(pagosDeuda).where(and(eq(pagosDeuda.userId, userId), eq(pagosDeuda.deudaId, deudaId))).orderBy(desc(pagosDeuda.fecha), desc(pagosDeuda.id));
}

export async function getTodosPagosDeuda() {
  await ensureDb();
  const userId = await requireUserId();
  return await db.select().from(pagosDeuda).where(eq(pagosDeuda.userId, userId)).orderBy(desc(pagosDeuda.fecha), desc(pagosDeuda.id));
}

export async function crearDeuda(data: {
  nombre: string;
  montoOriginal: number;
  saldoActual: number;
  tasaValor: number;
  tasaTipo: "EA" | "MV" | "NAMV";
  cuotaMinima: number;
  diaPago: number;
}) {
  await ensureDb();
  const userId = await requireUserId();
  if (!data.nombre.trim()) throw new Error("La deuda necesita un nombre.");
  if (!Number.isFinite(data.saldoActual) || data.saldoActual <= 0) throw new Error("El saldo debe ser mayor que cero.");
  await db.insert(deudas).values({
    ...data, userId,
    nombre: data.nombre.trim(),
    montoOriginal: Math.max(data.saldoActual, Math.round(data.montoOriginal)),
    saldoActual: Math.round(data.saldoActual),
    tasaValor: Math.max(0, data.tasaValor || 0),
    cuotaMinima: Math.max(0, Math.round(data.cuotaMinima)),
    diaPago: Math.min(31, Math.max(1, Math.round(data.diaPago))),
    activa: true,
  });
  revalidarDeudas(userId);
}

export async function actualizarDeuda(
  id: number,
  data: {
    nombre: string;
    montoOriginal: number;
    tasaValor: number;
    tasaTipo: "EA" | "MV" | "NAMV";
    cuotaMinima: number;
    diaPago: number;
  }
) {
  await ensureDb();
  const userId = await requireUserId();
  const deuda = await db.select().from(deudas).where(and(eq(deudas.userId, userId), eq(deudas.id, id))).limit(1).then((rows) => rows[0]);
  if (!deuda) throw new Error("No encontramos la deuda.");
  await db.update(deudas).set({
    nombre: data.nombre.trim(),
    montoOriginal: Math.max(deuda.saldoActual, Math.round(data.montoOriginal)),
    tasaValor: Math.max(0, data.tasaValor || 0),
    tasaTipo: data.tasaTipo,
    cuotaMinima: Math.max(0, Math.round(data.cuotaMinima)),
    diaPago: Math.min(31, Math.max(1, Math.round(data.diaPago))),
  }).where(and(eq(deudas.userId, userId), eq(deudas.id, id)));
  revalidarDeudas(userId);
}

export async function registrarPago(data: {
  deudaId: number;
  monto: number;
  esAbonoExtra: boolean;
  registrarGasto?: boolean;
  categoriaId?: number | null;
  fecha?: string;
  periodoPresupuesto?: string | null;
  nota?: string | null;
}) {
  await ensureDb();
  const userId = await requireUserId();
  const deuda = await db.select().from(deudas).where(and(eq(deudas.userId, userId), eq(deudas.id, data.deudaId))).limit(1).then((rows) => rows[0]);
  if (!deuda || !deuda.activa) throw new Error("No encontramos la deuda seleccionada.");
  const monto = Math.round(data.monto);
  if (!Number.isFinite(monto) || monto <= 0) throw new Error("El monto del pago debe ser mayor que cero.");
  if (monto > deuda.saldoActual) throw new Error(`El pago supera el saldo pendiente de ${deuda.nombre}.`);

  const fecha = data.fecha || hoyISO();
  const periodoPresupuesto = data.periodoPresupuesto || fecha.slice(0, 7);
  const nota = data.nota?.trim() || `Pago de ${deuda.nombre}`;
  const registrarGasto = data.registrarGasto !== false;
  const categoriaDeudas = data.categoriaId
    ? null
    : await db.select().from(categorias).where(and(eq(categorias.userId, userId), sql`${categorias.nombre} = 'Deudas' AND ${categorias.padreId} IS NULL`)).limit(1).then((rows) => rows[0]);

  await db.transaction(async (tx) => {
    let movimientoId: number | null = null;
    if (registrarGasto) {
      const [movimiento] = await tx.insert(movimientos).values({
        userId, fecha,
        tipo: "gasto",
        monto,
        categoriaId: data.categoriaId ?? categoriaDeudas?.id ?? null,
        periodoPresupuesto,
        titulo: `Pago de ${deuda.nombre}`,
        nota,
      }).returning({ id: movimientos.id });
      movimientoId = movimiento.id;
    }
    await tx.insert(pagosDeuda).values({
      userId, deudaId: data.deudaId,
      fecha,
      tipo: "pago",
      monto,
      esAbonoExtra: data.esAbonoExtra,
      nota,
      movimientoId,
    });
    const nuevoSaldo = deuda.saldoActual - monto;
    await tx.update(deudas).set({ saldoActual: nuevoSaldo, activa: nuevoSaldo > 0 }).where(and(eq(deudas.userId, userId), eq(deudas.id, data.deudaId)));
  });
  revalidarDeudas(userId);
}

export async function conciliarSaldoDeuda(data: {
  deudaId: number;
  saldoReal: number;
  fecha?: string;
  nota?: string | null;
}) {
  await ensureDb();
  const userId = await requireUserId();
  const deuda = await db.select().from(deudas).where(and(eq(deudas.userId, userId), eq(deudas.id, data.deudaId))).limit(1).then((rows) => rows[0]);
  if (!deuda) throw new Error("No encontramos la deuda.");
  const saldoReal = Math.max(0, Math.round(data.saldoReal));
  const diferencia = saldoReal - deuda.saldoActual;
  if (diferencia === 0) return;
  await db.transaction(async (tx) => {
    await tx.insert(pagosDeuda).values({
      userId, deudaId: deuda.id,
      fecha: data.fecha || hoyISO(),
      tipo: diferencia > 0 ? "ajuste_aumento" : "ajuste_disminucion",
      monto: Math.abs(diferencia),
      esAbonoExtra: false,
      nota: data.nota?.trim() || "Ajuste para conciliar con el saldo real",
    });
    await tx.update(deudas).set({ saldoActual: saldoReal, activa: saldoReal > 0 }).where(and(eq(deudas.userId, userId), eq(deudas.id, deuda.id)));
  });
  revalidarDeudas(userId);
}

export async function eliminarDeuda(id: number) {
  await ensureDb();
  const userId = await requireUserId();
  await db.update(deudas).set({ activa: false }).where(and(eq(deudas.userId, userId), eq(deudas.id, id)));
  revalidarDeudas(userId);
}
