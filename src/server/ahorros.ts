"use server";

import { db } from "@/db";
import { comprasUsd, cuentasAhorro, movimientos, movimientosAhorro } from "@/db/schema";
import { and, desc, eq, isNull, notExists } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { hoyISO, periodoActual } from "@/lib/money";
import { requireUserId } from "./user";
import { cachedUserQuery, invalidateUserCache } from "./cache";

type TipoCuenta = "liquidez" | "emergencia" | "meta" | "otro";

function revalidarAhorros(userId: string) {
  invalidateUserCache(userId);
  revalidatePath("/ahorros");
  revalidatePath("/ahorros/cuentas");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

function montoValido(monto: number) {
  if (!Number.isFinite(monto) || monto <= 0) throw new Error("Ingresa un monto mayor que cero.");
  return Math.round(monto);
}

export async function getCuentas() {
  await ensureDb();
  const userId = await requireUserId();
  return cachedUserQuery("cuentas-ahorro-activas", userId, () =>
    db.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.activa, true)))
  );
}

export async function getMovimientosAhorro() {
  await ensureDb();
  const userId = await requireUserId();
  return db
    .select({
      id: movimientosAhorro.id,
      cuentaId: movimientosAhorro.cuentaId,
      cuentaNombre: cuentasAhorro.nombre,
      cuentaColor: cuentasAhorro.color,
      fecha: movimientosAhorro.fecha,
      tipo: movimientosAhorro.tipo,
      monto: movimientosAhorro.monto,
      nota: movimientosAhorro.nota,
      movimientoId: movimientosAhorro.movimientoId,
    })
    .from(movimientosAhorro)
    .leftJoin(cuentasAhorro, and(eq(cuentasAhorro.userId, userId), eq(movimientosAhorro.cuentaId, cuentasAhorro.id)))
    .where(eq(movimientosAhorro.userId, userId))
    .orderBy(desc(movimientosAhorro.fecha), desc(movimientosAhorro.id))
    ;
}

export async function getAhorrosPendientes() {
  await ensureDb();
  const userId = await requireUserId();
  return await db.select().from(movimientos).where(and(
    eq(movimientos.userId, userId),
    eq(movimientos.tipo, "gasto"),
    eq(movimientos.esAhorro, true),
    isNull(movimientos.cuentaAhorroId),
    notExists(db.select({ id: comprasUsd.id }).from(comprasUsd).where(and(eq(comprasUsd.userId, userId), eq(comprasUsd.movimientoId, movimientos.id))))
  )).orderBy(desc(movimientos.fecha));
}

export async function clasificarAhorroPendiente(
  movimientoId: number,
  cuentaId: number,
  periodoPresupuesto?: string,
  categoriaId?: number
) {
  await ensureDb();
  const userId = await requireUserId();
  const movimiento = await db.select().from(movimientos).where(and(eq(movimientos.userId, userId), eq(movimientos.id, movimientoId))).limit(1).then((rows) => rows[0]);
  const cuenta = await db.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, cuentaId))).limit(1).then((rows) => rows[0]);
  if (!movimiento || !movimiento.esAhorro || movimiento.cuentaAhorroId || !cuenta) {
    throw new Error("Este ahorro ya no está disponible para clasificar.");
  }
  const categoria = categoriaId ?? cuenta.categoriaPresupuestoId ?? movimiento.categoriaId;
  if (!categoria) throw new Error("Vincula esta cuenta a una categoría de ahorro antes de clasificar el movimiento.");

  await db.transaction(async (tx) => {
    await tx.update(movimientos).set({
      cuentaAhorroId: cuentaId,
      categoriaId: categoria,
      periodoPresupuesto: periodoPresupuesto ?? movimiento.periodoPresupuesto ?? movimiento.fecha.slice(0, 7),
    }).where(and(eq(movimientos.userId, userId), eq(movimientos.id, movimientoId)));
    await tx.insert(movimientosAhorro).values({
      userId, cuentaId,
      fecha: movimiento.fecha,
      tipo: "deposito",
      monto: movimiento.monto,
      nota: movimiento.titulo ?? movimiento.nota ?? "Ahorro clasificado",
      movimientoId,
    });
    await tx.update(cuentasAhorro).set({ saldo: cuenta.saldo + movimiento.monto }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, cuentaId)));
  });
  revalidarAhorros(userId);
}

export async function crearCuenta(data: {
  nombre: string;
  entidad: string;
  tasaEa: number;
  saldo: number;
  color: string;
  tipo: TipoCuenta;
  metaMonto?: number;
  categoriaPresupuestoId?: number | null;
  disponibilidadDias?: number;
}) {
  await ensureDb();
  const userId = await requireUserId();
  if (!data.nombre.trim()) throw new Error("La cuenta necesita un nombre.");
  const saldo = Math.max(0, Math.round(data.saldo));
  const [cuentaCreada] = await db.insert(cuentasAhorro).values({
    userId, nombre: data.nombre.trim(),
    entidad: data.entidad.trim(),
    tasaEa: Math.max(0, data.tasaEa),
    saldo,
    color: data.color,
    tipo: data.tipo,
    metaMonto: Math.max(0, Math.round(data.metaMonto ?? 0)),
    categoriaPresupuestoId: data.categoriaPresupuestoId ?? null,
    disponibilidadDias: Math.max(0, Math.round(data.disponibilidadDias ?? 0)),
    activa: true,
  }).returning({ id: cuentasAhorro.id });
  const cuentaId = cuentaCreada.id;
  if (saldo > 0) {
    await db.insert(movimientosAhorro).values({
      userId, cuentaId,
      fecha: hoyISO(),
      tipo: "ajuste_entrada",
      monto: saldo,
      nota: "Saldo inicial declarado",
    });
  }
  revalidarAhorros(userId);
}

export async function registrarAporteCuenta(data: {
  cuentaId: number;
  monto: number;
  fecha?: string;
  periodoPresupuesto?: string;
  nota?: string;
}) {
  await ensureDb();
  const userId = await requireUserId();
  const monto = montoValido(data.monto);
  const cuenta = await db.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, data.cuentaId))).limit(1).then((rows) => rows[0]);
  if (!cuenta?.categoriaPresupuestoId) throw new Error("Esta cuenta todavía no tiene un sobre de presupuesto vinculado.");
  const fecha = data.fecha ?? hoyISO();
  const periodo = data.periodoPresupuesto ?? periodoActual();

  await db.transaction(async (tx) => {
    const [movimiento] = await tx.insert(movimientos).values({
      userId, fecha,
      tipo: "gasto",
      monto,
      categoriaId: cuenta.categoriaPresupuestoId,
      periodoPresupuesto: periodo,
      titulo: `Aporte a ${cuenta.nombre}`,
      esAhorro: true,
      cuentaAhorroId: cuenta.id,
      nota: data.nota?.trim() || null,
    }).returning({ id: movimientos.id });
    await tx.insert(movimientosAhorro).values({
      userId, cuentaId: cuenta.id,
      fecha,
      tipo: "deposito",
      monto,
      nota: data.nota?.trim() || `Aporte desde el presupuesto de ${periodo}`,
      movimientoId: movimiento.id,
    });
    await tx.update(cuentasAhorro).set({ saldo: cuenta.saldo + monto }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, cuenta.id)));
  });
  revalidarAhorros(userId);
}

export async function retirarAhorroADisponible(data: {
  cuentaId: number;
  monto: number;
  fecha?: string;
  periodoPresupuesto?: string;
  nota?: string;
}) {
  await ensureDb();
  const userId = await requireUserId();
  const solicitado = montoValido(data.monto);
  const cuenta = await db.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, data.cuentaId))).limit(1).then((rows) => rows[0]);
  if (!cuenta) throw new Error("No encontramos esa cuenta.");
  if (solicitado > cuenta.saldo) throw new Error("El retiro supera el saldo de la cuenta.");
  const fecha = data.fecha ?? hoyISO();
  const periodo = data.periodoPresupuesto ?? periodoActual();

  await db.transaction(async (tx) => {
    const [movimiento] = await tx.insert(movimientos).values({
      userId, fecha,
      tipo: "ingreso",
      monto: solicitado,
      periodoPresupuesto: periodo,
      titulo: `Retiro de ${cuenta.nombre}`,
      esTransferencia: true,
      cuentaAhorroId: cuenta.id,
      nota: data.nota?.trim() || null,
    }).returning({ id: movimientos.id });
    await tx.insert(movimientosAhorro).values({
      userId, cuentaId: cuenta.id,
      fecha,
      tipo: "retiro",
      monto: solicitado,
      nota: data.nota?.trim() || `Vuelto al disponible de ${periodo}`,
      movimientoId: movimiento.id,
    });
    await tx.update(cuentasAhorro).set({ saldo: cuenta.saldo - solicitado }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, cuenta.id)));
  });
  revalidarAhorros(userId);
}

export async function transferirAhorro(data: {
  cuentaOrigenId: number;
  cuentaDestinoId: number;
  monto: number;
  fecha?: string;
  nota?: string;
}) {
  await ensureDb();
  const userId = await requireUserId();
  if (data.cuentaOrigenId === data.cuentaDestinoId) throw new Error("Elige dos cuentas diferentes.");
  const monto = montoValido(data.monto);
  const origen = await db.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, data.cuentaOrigenId))).limit(1).then((rows) => rows[0]);
  const destino = await db.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, data.cuentaDestinoId))).limit(1).then((rows) => rows[0]);
  if (!origen || !destino) throw new Error("No encontramos una de las cuentas.");
  if (monto > origen.saldo) throw new Error("La transferencia supera el saldo de la cuenta de origen.");
  const fecha = data.fecha ?? hoyISO();
  const nota = data.nota?.trim();

  await db.transaction(async (tx) => {
    await tx.insert(movimientosAhorro).values({ userId, cuentaId: origen.id, fecha, tipo: "transferencia_salida", monto, nota: nota || `Transferencia a ${destino.nombre}` });
    await tx.insert(movimientosAhorro).values({ userId, cuentaId: destino.id, fecha, tipo: "transferencia_entrada", monto, nota: nota || `Transferencia desde ${origen.nombre}` });
    await tx.update(cuentasAhorro).set({ saldo: origen.saldo - monto }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, origen.id)));
    await tx.update(cuentasAhorro).set({ saldo: destino.saldo + monto }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, destino.id)));
  });
  revalidarAhorros(userId);
}

export async function registrarRendimientoCuenta(data: {
  cuentaId: number;
  monto: number;
  fecha?: string;
  nota?: string;
}) {
  await ensureDb();
  const userId = await requireUserId();
  const monto = montoValido(data.monto);
  const cuenta = await db.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, data.cuentaId))).limit(1).then((rows) => rows[0]);
  if (!cuenta) throw new Error("No encontramos esa cuenta.");
  await db.transaction(async (tx) => {
    await tx.insert(movimientosAhorro).values({ userId, cuentaId: cuenta.id, fecha: data.fecha ?? hoyISO(), tipo: "rendimiento", monto, nota: data.nota?.trim() || "Rendimiento abonado" });
    await tx.update(cuentasAhorro).set({ saldo: cuenta.saldo + monto }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, cuenta.id)));
  });
  revalidarAhorros(userId);
}

export async function ajustarSaldoCuenta(data: {
  cuentaId: number;
  saldoReal: number;
  fecha?: string;
  nota?: string;
}) {
  await ensureDb();
  const userId = await requireUserId();
  const cuenta = await db.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, data.cuentaId))).limit(1).then((rows) => rows[0]);
  if (!cuenta) throw new Error("No encontramos esa cuenta.");
  const saldoReal = Math.max(0, Math.round(data.saldoReal));
  const diferencia = saldoReal - cuenta.saldo;
  if (diferencia === 0) return;
  await db.transaction(async (tx) => {
    await tx.insert(movimientosAhorro).values({
      userId, cuentaId: cuenta.id,
      fecha: data.fecha ?? hoyISO(),
      tipo: diferencia > 0 ? "ajuste_entrada" : "ajuste_salida",
      monto: Math.abs(diferencia),
      nota: data.nota?.trim() || "Ajuste para conciliar con el saldo real",
    });
    await tx.update(cuentasAhorro).set({ saldo: saldoReal }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, cuenta.id)));
  });
  revalidarAhorros(userId);
}

export async function actualizarCuenta(
  id: number,
  data: {
    nombre: string;
    entidad: string;
    tasaEa: number;
    color: string;
    tipo: TipoCuenta;
    metaMonto: number;
    categoriaPresupuestoId: number | null;
    disponibilidadDias: number;
  }
) {
  await ensureDb();
  const userId = await requireUserId();
  await db.update(cuentasAhorro).set({
    ...data,
    nombre: data.nombre.trim(),
    entidad: data.entidad.trim(),
    tasaEa: Math.max(0, data.tasaEa),
    metaMonto: Math.max(0, Math.round(data.metaMonto)),
    disponibilidadDias: Math.max(0, Math.round(data.disponibilidadDias)),
  }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, id)));
  revalidarAhorros(userId);
}

export async function actualizarMetaFondoEmergencia(cuentaId: number, metaMonto: number) {
  await ensureDb();
  const userId = await requireUserId();
  const cuenta = await db.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, cuentaId))).limit(1).then((rows) => rows[0]);
  if (!cuenta || !cuenta.activa || cuenta.tipo !== "emergencia") throw new Error("No encontramos el fondo de emergencia.");
  const meta = Math.round(metaMonto);
  if (!Number.isFinite(meta) || meta <= 0) throw new Error("La meta debe ser mayor que cero.");
  await db.update(cuentasAhorro).set({ metaMonto: meta }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, cuentaId)));
  revalidarAhorros(userId);
}

export async function archivarCuenta(id: number) {
  await ensureDb();
  const userId = await requireUserId();
  await db.update(cuentasAhorro).set({ activa: false }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, id)));
  revalidarAhorros(userId);
}
