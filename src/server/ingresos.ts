"use server";
import { db } from "@/db";
import { componentesIngreso, fuentesIngreso, movimientos } from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { requireUserId } from "./user";
import { cachedUserQuery, invalidateUserCache } from "./cache";

export async function getFuentes() {
  await ensureDb();
  const userId = await requireUserId();
  return cachedUserQuery("fuentes-ingreso", userId, () =>
    db.select().from(fuentesIngreso).where(eq(fuentesIngreso.userId, userId))
  );
}

export async function getIngresosPorPeriodo(periodo: string) {
  await ensureDb();
  const userId = await requireUserId();
  return db
    .select()
    .from(movimientos)
    .where(and(eq(movimientos.userId, userId), sql`${movimientos.tipo} = 'ingreso' and coalesce(${movimientos.esTransferencia}, false) = false and coalesce(${movimientos.periodoIngreso}, substr(${movimientos.fecha}, 1, 7)) = ${periodo}`))
    .orderBy(desc(movimientos.fecha))
    ;
}

export async function getComponentesIngresos() {
  await ensureDb();
  const userId = await requireUserId();
  return await db.select().from(componentesIngreso).where(eq(componentesIngreso.userId, userId));
}

export async function crearFuente(data: {
  nombre: string;
  tipo: "salarial" | "bono" | "otro";
  contratoTipo: "indefinido" | "fijo" | "prestacion_servicios" | "otro";
  contratoOtro?: string | null;
  montoMensual: number;
  montoBrutoMensual?: number;
  montoSalarialNeto?: number;
  montoBonoNeto?: number;
  pctPrestacional?: number;
  financiaMesSiguiente?: boolean;
  incluyeEnIbc: boolean;
  recurrente: boolean;
  prorratearPrimerMes: boolean;
  fechaFin?: string | null;
  diaPago: number;
  fechaInicio: string;
}) {
  await ensureDb();
  const userId = await requireUserId();
  await db.insert(fuentesIngreso).values({ ...data, userId, activa: true });
  invalidateUserCache(userId);
  revalidatePath("/ingresos");
  revalidatePath("/");
}

export async function actualizarFuente(
  id: number,
  data: {
    nombre?: string;
    tipo?: "salarial" | "bono" | "otro";
    contratoTipo?: "indefinido" | "fijo" | "prestacion_servicios" | "otro";
    contratoOtro?: string | null;
    montoMensual?: number;
    montoBrutoMensual?: number;
    montoSalarialNeto?: number;
    montoBonoNeto?: number;
    pctPrestacional?: number;
    financiaMesSiguiente?: boolean;
    incluyeEnIbc?: boolean;
    recurrente?: boolean;
    prorratearPrimerMes?: boolean;
    fechaFin?: string | null;
    diaPago?: number;
    fechaInicio?: string;
    activa?: boolean;
  }
) {
  await ensureDb();
  const userId = await requireUserId();
  await db.update(fuentesIngreso).set(data).where(and(eq(fuentesIngreso.userId, userId), eq(fuentesIngreso.id, id)));
  invalidateUserCache(userId);
  revalidatePath("/ingresos");
  revalidatePath("/");
}

export async function eliminarFuente(id: number) {
  await ensureDb();
  const userId = await requireUserId();
  await db.delete(fuentesIngreso).where(and(eq(fuentesIngreso.userId, userId), eq(fuentesIngreso.id, id)));
  invalidateUserCache(userId);
  revalidatePath("/ingresos");
  revalidatePath("/");
}

export async function registrarPagoNomina(data: {
  fuenteId: number;
  periodoIngreso: string;
  periodoPresupuesto: string;
  fecha: string;
  componentes: Array<{
    tipo: "salario" | "bono" | "prima" | "otro";
    nombre: string;
    monto: number;
    generaPrestaciones: boolean;
  }>;
}) {
  await ensureDb();
  const userId = await requireUserId();
  const fuente = await db.select().from(fuentesIngreso).where(and(eq(fuentesIngreso.userId, userId), eq(fuentesIngreso.id, data.fuenteId))).limit(1).then((rows) => rows[0]);
  if (!fuente) throw new Error("La plantilla de nómina no existe.");
  const componentesValidos = data.componentes.filter((item) => item.monto > 0 && item.nombre.trim());
  const total = componentesValidos.reduce((suma, item) => suma + item.monto, 0);
  if (total <= 0) throw new Error("El pago debe tener al menos un componente con valor.");

  await db.transaction(async (tx) => {
    const [movimiento] = await tx.insert(movimientos).values({
      userId, fecha: data.fecha,
      tipo: "ingreso",
      monto: total,
      fuenteIngresoId: data.fuenteId,
      periodoIngreso: data.periodoIngreso,
      periodoPresupuesto: data.periodoPresupuesto,
      nota: `${fuente.nombre} · ${data.periodoIngreso}`,
    }).returning({ id: movimientos.id });
    const movimientoId = movimiento.id;
    for (const item of componentesValidos) {
      await tx.insert(componentesIngreso).values({ userId, movimientoId, ...item });
    }
  });

  revalidatePath("/ingresos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function actualizarPagoNomina(
  movimientoId: number,
  data: {
    fecha: string;
    periodoIngreso: string;
    periodoPresupuesto: string;
    nota?: string | null;
    componentes: Array<{
      tipo: "salario" | "bono" | "prima" | "otro";
      nombre: string;
      monto: number;
      generaPrestaciones: boolean;
    }>;
  }
) {
  await ensureDb();
  const userId = await requireUserId();
  const movimiento = await db.select({ id: movimientos.id }).from(movimientos)
    .where(and(eq(movimientos.userId, userId), eq(movimientos.id, movimientoId)))
    .limit(1).then((rows) => rows[0]);
  if (!movimiento) throw new Error("No encontramos el ingreso.");
  const componentesValidos = data.componentes.filter((item) => item.monto > 0 && item.nombre.trim());
  const total = componentesValidos.reduce((suma, item) => suma + item.monto, 0);
  if (total <= 0) throw new Error("El pago debe tener al menos un componente con valor.");

  await db.transaction(async (tx) => {
    await tx.update(movimientos).set({
      fecha: data.fecha,
      monto: total,
      periodoIngreso: data.periodoIngreso,
      periodoPresupuesto: data.periodoPresupuesto,
      nota: data.nota || null,
    }).where(and(eq(movimientos.userId, userId), eq(movimientos.id, movimientoId)));
    await tx.delete(componentesIngreso).where(and(eq(componentesIngreso.userId, userId), eq(componentesIngreso.movimientoId, movimientoId)));
    for (const item of componentesValidos) {
      await tx.insert(componentesIngreso).values({ userId, movimientoId, ...item });
    }
  });

  revalidatePath("/ingresos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}
