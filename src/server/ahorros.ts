"use server";

import { db } from "@/db";
import { comprasUsd, cuentasAhorro, movimientos, movimientosAhorro } from "@/db/schema";
import { and, desc, eq, isNull, notExists } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { hoyISO, periodoActual } from "@/lib/money";

type TipoCuenta = "liquidez" | "emergencia" | "meta" | "otro";

function revalidarAhorros() {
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
  ensureDb();
  return db.select().from(cuentasAhorro).where(eq(cuentasAhorro.activa, true)).all();
}

export async function getMovimientosAhorro() {
  ensureDb();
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
    .leftJoin(cuentasAhorro, eq(movimientosAhorro.cuentaId, cuentasAhorro.id))
    .orderBy(desc(movimientosAhorro.fecha), desc(movimientosAhorro.id))
    .all();
}

export async function getAhorrosPendientes() {
  ensureDb();
  return db.select().from(movimientos).where(and(
    eq(movimientos.tipo, "gasto"),
    eq(movimientos.esAhorro, true),
    isNull(movimientos.cuentaAhorroId),
    notExists(db.select({ id: comprasUsd.id }).from(comprasUsd).where(eq(comprasUsd.movimientoId, movimientos.id)))
  )).orderBy(desc(movimientos.fecha)).all();
}

export async function clasificarAhorroPendiente(
  movimientoId: number,
  cuentaId: number,
  periodoPresupuesto?: string,
  categoriaId?: number
) {
  ensureDb();
  const movimiento = db.select().from(movimientos).where(eq(movimientos.id, movimientoId)).get();
  const cuenta = db.select().from(cuentasAhorro).where(eq(cuentasAhorro.id, cuentaId)).get();
  if (!movimiento || !movimiento.esAhorro || movimiento.cuentaAhorroId || !cuenta) {
    throw new Error("Este ahorro ya no está disponible para clasificar.");
  }
  const categoria = categoriaId ?? cuenta.categoriaPresupuestoId ?? movimiento.categoriaId;
  if (!categoria) throw new Error("Vincula esta cuenta a una categoría de ahorro antes de clasificar el movimiento.");

  db.transaction((tx) => {
    tx.update(movimientos).set({
      cuentaAhorroId: cuentaId,
      categoriaId: categoria,
      periodoPresupuesto: periodoPresupuesto ?? movimiento.periodoPresupuesto ?? movimiento.fecha.slice(0, 7),
    }).where(eq(movimientos.id, movimientoId)).run();
    tx.insert(movimientosAhorro).values({
      cuentaId,
      fecha: movimiento.fecha,
      tipo: "deposito",
      monto: movimiento.monto,
      nota: movimiento.titulo ?? movimiento.nota ?? "Ahorro clasificado",
      movimientoId,
    }).run();
    tx.update(cuentasAhorro).set({ saldo: cuenta.saldo + movimiento.monto }).where(eq(cuentasAhorro.id, cuentaId)).run();
  });
  revalidarAhorros();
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
  ensureDb();
  if (!data.nombre.trim()) throw new Error("La cuenta necesita un nombre.");
  const saldo = Math.max(0, Math.round(data.saldo));
  const result = db.insert(cuentasAhorro).values({
    nombre: data.nombre.trim(),
    entidad: data.entidad.trim(),
    tasaEa: Math.max(0, data.tasaEa),
    saldo,
    color: data.color,
    tipo: data.tipo,
    metaMonto: Math.max(0, Math.round(data.metaMonto ?? 0)),
    categoriaPresupuestoId: data.categoriaPresupuestoId ?? null,
    disponibilidadDias: Math.max(0, Math.round(data.disponibilidadDias ?? 0)),
    activa: true,
  }).run();
  const cuentaId = Number(result.lastInsertRowid);
  if (saldo > 0) {
    db.insert(movimientosAhorro).values({
      cuentaId,
      fecha: hoyISO(),
      tipo: "ajuste_entrada",
      monto: saldo,
      nota: "Saldo inicial declarado",
    }).run();
  }
  revalidarAhorros();
}

export async function registrarAporteCuenta(data: {
  cuentaId: number;
  monto: number;
  fecha?: string;
  periodoPresupuesto?: string;
  nota?: string;
}) {
  ensureDb();
  const monto = montoValido(data.monto);
  const cuenta = db.select().from(cuentasAhorro).where(eq(cuentasAhorro.id, data.cuentaId)).get();
  if (!cuenta?.categoriaPresupuestoId) throw new Error("Esta cuenta todavía no tiene un sobre de presupuesto vinculado.");
  const fecha = data.fecha ?? hoyISO();
  const periodo = data.periodoPresupuesto ?? periodoActual();

  db.transaction((tx) => {
    const movimiento = tx.insert(movimientos).values({
      fecha,
      tipo: "gasto",
      monto,
      categoriaId: cuenta.categoriaPresupuestoId,
      periodoPresupuesto: periodo,
      titulo: `Aporte a ${cuenta.nombre}`,
      esAhorro: true,
      cuentaAhorroId: cuenta.id,
      nota: data.nota?.trim() || null,
    }).run();
    tx.insert(movimientosAhorro).values({
      cuentaId: cuenta.id,
      fecha,
      tipo: "deposito",
      monto,
      nota: data.nota?.trim() || `Aporte desde el presupuesto de ${periodo}`,
      movimientoId: Number(movimiento.lastInsertRowid),
    }).run();
    tx.update(cuentasAhorro).set({ saldo: cuenta.saldo + monto }).where(eq(cuentasAhorro.id, cuenta.id)).run();
  });
  revalidarAhorros();
}

export async function retirarAhorroADisponible(data: {
  cuentaId: number;
  monto: number;
  fecha?: string;
  periodoPresupuesto?: string;
  nota?: string;
}) {
  ensureDb();
  const solicitado = montoValido(data.monto);
  const cuenta = db.select().from(cuentasAhorro).where(eq(cuentasAhorro.id, data.cuentaId)).get();
  if (!cuenta) throw new Error("No encontramos esa cuenta.");
  if (solicitado > cuenta.saldo) throw new Error("El retiro supera el saldo de la cuenta.");
  const fecha = data.fecha ?? hoyISO();
  const periodo = data.periodoPresupuesto ?? periodoActual();

  db.transaction((tx) => {
    const movimiento = tx.insert(movimientos).values({
      fecha,
      tipo: "ingreso",
      monto: solicitado,
      periodoPresupuesto: periodo,
      titulo: `Retiro de ${cuenta.nombre}`,
      esTransferencia: true,
      cuentaAhorroId: cuenta.id,
      nota: data.nota?.trim() || null,
    }).run();
    tx.insert(movimientosAhorro).values({
      cuentaId: cuenta.id,
      fecha,
      tipo: "retiro",
      monto: solicitado,
      nota: data.nota?.trim() || `Vuelto al disponible de ${periodo}`,
      movimientoId: Number(movimiento.lastInsertRowid),
    }).run();
    tx.update(cuentasAhorro).set({ saldo: cuenta.saldo - solicitado }).where(eq(cuentasAhorro.id, cuenta.id)).run();
  });
  revalidarAhorros();
}

export async function transferirAhorro(data: {
  cuentaOrigenId: number;
  cuentaDestinoId: number;
  monto: number;
  fecha?: string;
  nota?: string;
}) {
  ensureDb();
  if (data.cuentaOrigenId === data.cuentaDestinoId) throw new Error("Elige dos cuentas diferentes.");
  const monto = montoValido(data.monto);
  const origen = db.select().from(cuentasAhorro).where(eq(cuentasAhorro.id, data.cuentaOrigenId)).get();
  const destino = db.select().from(cuentasAhorro).where(eq(cuentasAhorro.id, data.cuentaDestinoId)).get();
  if (!origen || !destino) throw new Error("No encontramos una de las cuentas.");
  if (monto > origen.saldo) throw new Error("La transferencia supera el saldo de la cuenta de origen.");
  const fecha = data.fecha ?? hoyISO();
  const nota = data.nota?.trim();

  db.transaction((tx) => {
    tx.insert(movimientosAhorro).values({ cuentaId: origen.id, fecha, tipo: "transferencia_salida", monto, nota: nota || `Transferencia a ${destino.nombre}` }).run();
    tx.insert(movimientosAhorro).values({ cuentaId: destino.id, fecha, tipo: "transferencia_entrada", monto, nota: nota || `Transferencia desde ${origen.nombre}` }).run();
    tx.update(cuentasAhorro).set({ saldo: origen.saldo - monto }).where(eq(cuentasAhorro.id, origen.id)).run();
    tx.update(cuentasAhorro).set({ saldo: destino.saldo + monto }).where(eq(cuentasAhorro.id, destino.id)).run();
  });
  revalidarAhorros();
}

export async function registrarRendimientoCuenta(data: {
  cuentaId: number;
  monto: number;
  fecha?: string;
  nota?: string;
}) {
  ensureDb();
  const monto = montoValido(data.monto);
  const cuenta = db.select().from(cuentasAhorro).where(eq(cuentasAhorro.id, data.cuentaId)).get();
  if (!cuenta) throw new Error("No encontramos esa cuenta.");
  db.transaction((tx) => {
    tx.insert(movimientosAhorro).values({ cuentaId: cuenta.id, fecha: data.fecha ?? hoyISO(), tipo: "rendimiento", monto, nota: data.nota?.trim() || "Rendimiento abonado" }).run();
    tx.update(cuentasAhorro).set({ saldo: cuenta.saldo + monto }).where(eq(cuentasAhorro.id, cuenta.id)).run();
  });
  revalidarAhorros();
}

export async function ajustarSaldoCuenta(data: {
  cuentaId: number;
  saldoReal: number;
  fecha?: string;
  nota?: string;
}) {
  ensureDb();
  const cuenta = db.select().from(cuentasAhorro).where(eq(cuentasAhorro.id, data.cuentaId)).get();
  if (!cuenta) throw new Error("No encontramos esa cuenta.");
  const saldoReal = Math.max(0, Math.round(data.saldoReal));
  const diferencia = saldoReal - cuenta.saldo;
  if (diferencia === 0) return;
  db.transaction((tx) => {
    tx.insert(movimientosAhorro).values({
      cuentaId: cuenta.id,
      fecha: data.fecha ?? hoyISO(),
      tipo: diferencia > 0 ? "ajuste_entrada" : "ajuste_salida",
      monto: Math.abs(diferencia),
      nota: data.nota?.trim() || "Ajuste para conciliar con el saldo real",
    }).run();
    tx.update(cuentasAhorro).set({ saldo: saldoReal }).where(eq(cuentasAhorro.id, cuenta.id)).run();
  });
  revalidarAhorros();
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
  ensureDb();
  db.update(cuentasAhorro).set({
    ...data,
    nombre: data.nombre.trim(),
    entidad: data.entidad.trim(),
    tasaEa: Math.max(0, data.tasaEa),
    metaMonto: Math.max(0, Math.round(data.metaMonto)),
    disponibilidadDias: Math.max(0, Math.round(data.disponibilidadDias)),
  }).where(eq(cuentasAhorro.id, id)).run();
  revalidarAhorros();
}

export async function actualizarMetaFondoEmergencia(cuentaId: number, metaMonto: number) {
  ensureDb();
  const cuenta = db.select().from(cuentasAhorro).where(eq(cuentasAhorro.id, cuentaId)).get();
  if (!cuenta || !cuenta.activa || cuenta.tipo !== "emergencia") throw new Error("No encontramos el fondo de emergencia.");
  const meta = Math.round(metaMonto);
  if (!Number.isFinite(meta) || meta <= 0) throw new Error("La meta debe ser mayor que cero.");
  db.update(cuentasAhorro).set({ metaMonto: meta }).where(eq(cuentasAhorro.id, cuentaId)).run();
  revalidarAhorros();
}

export async function archivarCuenta(id: number) {
  ensureDb();
  db.update(cuentasAhorro).set({ activa: false }).where(eq(cuentasAhorro.id, id)).run();
  revalidarAhorros();
}
