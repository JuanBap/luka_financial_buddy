"use server";

import { db } from "@/db";
import { categorias, deudas, movimientos, pagosDeuda } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { hoyISO } from "@/lib/money";

function revalidarDeudas() {
  revalidatePath("/deudas");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function getDeudas() {
  ensureDb();
  return db.select().from(deudas).where(eq(deudas.activa, true)).all();
}

export async function getTodasDeudas() {
  ensureDb();
  return db.select().from(deudas).all();
}

export async function getPagosDeuda(deudaId: number) {
  ensureDb();
  return db.select().from(pagosDeuda).where(eq(pagosDeuda.deudaId, deudaId)).orderBy(desc(pagosDeuda.fecha), desc(pagosDeuda.id)).all();
}

export async function getTodosPagosDeuda() {
  ensureDb();
  return db.select().from(pagosDeuda).orderBy(desc(pagosDeuda.fecha), desc(pagosDeuda.id)).all();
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
  ensureDb();
  if (!data.nombre.trim()) throw new Error("La deuda necesita un nombre.");
  if (!Number.isFinite(data.saldoActual) || data.saldoActual <= 0) throw new Error("El saldo debe ser mayor que cero.");
  db.insert(deudas).values({
    ...data,
    nombre: data.nombre.trim(),
    montoOriginal: Math.max(data.saldoActual, Math.round(data.montoOriginal)),
    saldoActual: Math.round(data.saldoActual),
    tasaValor: Math.max(0, data.tasaValor || 0),
    cuotaMinima: Math.max(0, Math.round(data.cuotaMinima)),
    diaPago: Math.min(31, Math.max(1, Math.round(data.diaPago))),
    activa: true,
  }).run();
  revalidarDeudas();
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
  ensureDb();
  const deuda = db.select().from(deudas).where(eq(deudas.id, id)).get();
  if (!deuda) throw new Error("No encontramos la deuda.");
  db.update(deudas).set({
    nombre: data.nombre.trim(),
    montoOriginal: Math.max(deuda.saldoActual, Math.round(data.montoOriginal)),
    tasaValor: Math.max(0, data.tasaValor || 0),
    tasaTipo: data.tasaTipo,
    cuotaMinima: Math.max(0, Math.round(data.cuotaMinima)),
    diaPago: Math.min(31, Math.max(1, Math.round(data.diaPago))),
  }).where(eq(deudas.id, id)).run();
  revalidarDeudas();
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
  ensureDb();
  const deuda = db.select().from(deudas).where(eq(deudas.id, data.deudaId)).get();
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
    : db.select().from(categorias).where(sql`${categorias.nombre} = 'Deudas' AND ${categorias.padreId} IS NULL`).get();

  db.transaction((tx) => {
    let movimientoId: number | null = null;
    if (registrarGasto) {
      const movimiento = tx.insert(movimientos).values({
        fecha,
        tipo: "gasto",
        monto,
        categoriaId: data.categoriaId ?? categoriaDeudas?.id ?? null,
        periodoPresupuesto,
        titulo: `Pago de ${deuda.nombre}`,
        nota,
      }).run();
      movimientoId = Number(movimiento.lastInsertRowid);
    }
    tx.insert(pagosDeuda).values({
      deudaId: data.deudaId,
      fecha,
      tipo: "pago",
      monto,
      esAbonoExtra: data.esAbonoExtra,
      nota,
      movimientoId,
    }).run();
    const nuevoSaldo = deuda.saldoActual - monto;
    tx.update(deudas).set({ saldoActual: nuevoSaldo, activa: nuevoSaldo > 0 }).where(eq(deudas.id, data.deudaId)).run();
  });
  revalidarDeudas();
}

export async function conciliarSaldoDeuda(data: {
  deudaId: number;
  saldoReal: number;
  fecha?: string;
  nota?: string | null;
}) {
  ensureDb();
  const deuda = db.select().from(deudas).where(eq(deudas.id, data.deudaId)).get();
  if (!deuda) throw new Error("No encontramos la deuda.");
  const saldoReal = Math.max(0, Math.round(data.saldoReal));
  const diferencia = saldoReal - deuda.saldoActual;
  if (diferencia === 0) return;
  db.transaction((tx) => {
    tx.insert(pagosDeuda).values({
      deudaId: deuda.id,
      fecha: data.fecha || hoyISO(),
      tipo: diferencia > 0 ? "ajuste_aumento" : "ajuste_disminucion",
      monto: Math.abs(diferencia),
      esAbonoExtra: false,
      nota: data.nota?.trim() || "Ajuste para conciliar con el saldo real",
    }).run();
    tx.update(deudas).set({ saldoActual: saldoReal, activa: saldoReal > 0 }).where(eq(deudas.id, deuda.id)).run();
  });
  revalidarDeudas();
}

export async function eliminarDeuda(id: number) {
  ensureDb();
  db.update(deudas).set({ activa: false }).where(eq(deudas.id, id)).run();
  revalidarDeudas();
}
