"use server";
import { db } from "@/db";
import { deudas, pagosDeuda, movimientos } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { hoyISO } from "@/lib/money";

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
  return db
    .select()
    .from(pagosDeuda)
    .where(eq(pagosDeuda.deudaId, deudaId))
    .orderBy(desc(pagosDeuda.fecha))
    .all();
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
  db.insert(deudas).values({ ...data, activa: true }).run();
  revalidatePath("/deudas");
  revalidatePath("/");
}

export async function actualizarDeuda(
  id: number,
  data: {
    nombre: string;
    montoOriginal: number;
    saldoActual: number;
    tasaValor: number;
    tasaTipo: "EA" | "MV" | "NAMV";
    cuotaMinima: number;
    diaPago: number;
  }
) {
  ensureDb();
  db.update(deudas).set(data).where(eq(deudas.id, id)).run();
  revalidatePath("/deudas");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function registrarPago(data: {
  deudaId: number;
  monto: number;
  esAbonoExtra: boolean;
  registrarGasto?: boolean;
  categoriaId?: number | null;
}) {
  ensureDb();
  const fecha = hoyISO();

  db.insert(pagosDeuda).values({
    deudaId: data.deudaId,
    fecha,
    monto: data.monto,
    esAbonoExtra: data.esAbonoExtra,
  }).run();

  const deuda = db.select().from(deudas).where(eq(deudas.id, data.deudaId)).get();
  if (deuda) {
    const nuevoSaldo = Math.max(0, deuda.saldoActual - data.monto);
    db.update(deudas)
      .set({ saldoActual: nuevoSaldo, activa: nuevoSaldo > 0 })
      .where(eq(deudas.id, data.deudaId))
      .run();
  }

  if (data.registrarGasto) {
    db.insert(movimientos).values({
      fecha,
      tipo: "gasto",
      monto: data.monto,
      categoriaId: data.categoriaId ?? null,
      nota: `Pago deuda: ${deuda?.nombre ?? ""}`,
    }).run();
  }

  revalidatePath("/deudas");
  revalidatePath("/");
}

export async function eliminarDeuda(id: number) {
  ensureDb();
  db.update(deudas).set({ activa: false }).where(eq(deudas.id, id)).run();
  revalidatePath("/deudas");
  revalidatePath("/");
}
