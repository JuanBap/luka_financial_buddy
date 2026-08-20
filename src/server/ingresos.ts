"use server";
import { db } from "@/db";
import { componentesIngreso, fuentesIngreso, movimientos } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";

export async function getFuentes() {
  await ensureDb();
  return await db.select().from(fuentesIngreso);
}

export async function getIngresosPorPeriodo(periodo: string) {
  await ensureDb();
  return db
    .select()
    .from(movimientos)
    .where(sql`${movimientos.tipo} = 'ingreso' and coalesce(${movimientos.esTransferencia}, false) = false and coalesce(${movimientos.periodoIngreso}, substr(${movimientos.fecha}, 1, 7)) = ${periodo}`)
    .orderBy(desc(movimientos.fecha))
    ;
}

export async function getComponentesIngresos() {
  await ensureDb();
  return await db.select().from(componentesIngreso);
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
  await db.insert(fuentesIngreso).values({ ...data, activa: true });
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
  await db.update(fuentesIngreso).set(data).where(eq(fuentesIngreso.id, id));
  revalidatePath("/ingresos");
  revalidatePath("/");
}

export async function eliminarFuente(id: number) {
  await ensureDb();
  await db.delete(fuentesIngreso).where(eq(fuentesIngreso.id, id));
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
  const fuente = await db.select().from(fuentesIngreso).where(eq(fuentesIngreso.id, data.fuenteId)).limit(1).then((rows) => rows[0]);
  if (!fuente) throw new Error("La plantilla de nómina no existe.");
  const componentesValidos = data.componentes.filter((item) => item.monto > 0 && item.nombre.trim());
  const total = componentesValidos.reduce((suma, item) => suma + item.monto, 0);
  if (total <= 0) throw new Error("El pago debe tener al menos un componente con valor.");

  await db.transaction(async (tx) => {
    const [movimiento] = await tx.insert(movimientos).values({
      fecha: data.fecha,
      tipo: "ingreso",
      monto: total,
      fuenteIngresoId: data.fuenteId,
      periodoIngreso: data.periodoIngreso,
      periodoPresupuesto: data.periodoPresupuesto,
      nota: `${fuente.nombre} · ${data.periodoIngreso}`,
    }).returning({ id: movimientos.id });
    const movimientoId = movimiento.id;
    for (const item of componentesValidos) {
      await tx.insert(componentesIngreso).values({ movimientoId, ...item });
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
    }).where(eq(movimientos.id, movimientoId));
    await tx.delete(componentesIngreso).where(eq(componentesIngreso.movimientoId, movimientoId));
    for (const item of componentesValidos) {
      await tx.insert(componentesIngreso).values({ movimientoId, ...item });
    }
  });

  revalidatePath("/ingresos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}
