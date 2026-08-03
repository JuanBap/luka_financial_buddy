"use server";
import { db } from "@/db";
import { comprasUsd, cuentasAhorro, movimientos, movimientosAhorro } from "@/db/schema";
import { and, desc, eq, isNull, notExists } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { hoyISO } from "@/lib/money";

export async function getCuentas() {
  ensureDb();
  return db.select().from(cuentasAhorro).where(eq(cuentasAhorro.activa, true)).all();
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

export async function clasificarAhorroPendiente(movimientoId: number, cuentaId: number, categoriaId: number, periodoPresupuesto: string) {
  ensureDb();
  const movimiento = db.select().from(movimientos).where(eq(movimientos.id, movimientoId)).get();
  const cuenta = db.select().from(cuentasAhorro).where(eq(cuentasAhorro.id, cuentaId)).get();
  if (!movimiento || !movimiento.esAhorro || movimiento.cuentaAhorroId || !cuenta) throw new Error("Este ahorro ya no está disponible para clasificar.");

  db.transaction((tx) => {
    tx.update(movimientos).set({ cuentaAhorroId: cuentaId, categoriaId, periodoPresupuesto }).where(eq(movimientos.id, movimientoId)).run();
    tx.insert(movimientosAhorro).values({ cuentaId, fecha: movimiento.fecha, tipo: "deposito", monto: movimiento.monto, nota: movimiento.titulo ?? movimiento.nota ?? "Ahorro clasificado", movimientoId }).run();
    tx.update(cuentasAhorro).set({ saldo: cuenta.saldo + movimiento.monto }).where(eq(cuentasAhorro.id, cuentaId)).run();
  });
  revalidatePath("/gastos");
  revalidatePath("/ahorros");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function crearCuenta(data: {
  nombre: string;
  entidad: string;
  tasaEa: number;
  saldo: number;
  color: string;
}) {
  ensureDb();
  db.insert(cuentasAhorro).values({ ...data, activa: true }).run();
  if (data.saldo > 0) {
    const cuenta = db
      .select()
      .from(cuentasAhorro)
      .orderBy(cuentasAhorro.id)
      .all()
      .at(-1);
    if (cuenta) {
      db.insert(movimientosAhorro).values({
        cuentaId: cuenta.id,
        fecha: hoyISO(),
        tipo: "deposito",
        monto: data.saldo,
        nota: "Saldo inicial",
      }).run();
    }
  }
  revalidatePath("/ahorros");
  revalidatePath("/");
}

export async function registrarMovimientoAhorro(data: {
  cuentaId: number;
  tipo: "deposito" | "retiro";
  monto: number;
  nota?: string;
}) {
  ensureDb();
  const cuenta = db.select().from(cuentasAhorro).where(eq(cuentasAhorro.id, data.cuentaId)).get();
  if (!cuenta || data.monto <= 0) return;

  const monto = data.tipo === "retiro" ? Math.min(data.monto, cuenta.saldo) : data.monto;
  const nuevoSaldo = data.tipo === "deposito" ? cuenta.saldo + monto : cuenta.saldo - monto;

  db.insert(movimientosAhorro).values({
    cuentaId: data.cuentaId,
    fecha: hoyISO(),
    tipo: data.tipo,
    monto,
    nota: data.nota ?? null,
  }).run();

  db.update(cuentasAhorro)
    .set({ saldo: nuevoSaldo })
    .where(eq(cuentasAhorro.id, data.cuentaId))
    .run();

  revalidatePath("/ahorros");
  revalidatePath("/");
}

export async function actualizarCuenta(
  id: number,
  data: { nombre: string; entidad: string; tasaEa: number; saldo: number; color: string }
) {
  ensureDb();
  db.update(cuentasAhorro).set(data).where(eq(cuentasAhorro.id, id)).run();
  revalidatePath("/ahorros");
  revalidatePath("/");
}

export async function archivarCuenta(id: number) {
  ensureDb();
  db.update(cuentasAhorro).set({ activa: false }).where(eq(cuentasAhorro.id, id)).run();
  revalidatePath("/ahorros");
  revalidatePath("/");
}
