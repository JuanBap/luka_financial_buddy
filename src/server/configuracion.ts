"use server";
import { db } from "@/db";
import { configLegal, perfil } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";

export async function getConfigLegal() {
  await ensureDb();
  return await db.select().from(configLegal).orderBy(desc(configLegal.anio)).limit(1).then((rows) => rows[0]) ?? null;
}

export async function getPerfil() {
  await ensureDb();
  return await db.select().from(perfil).limit(1).then((rows) => rows[0]) ?? null;
}

export async function actualizarPerfil(data: {
  nombre?: string;
  esquemaAportes?: "empleado" | "independiente";
  diaLimitePlanilla?: number;
  nivelRiesgoArl?: number;
  ingresoNetoManual?: number;
}) {
  await ensureDb();
  const p = await db.select().from(perfil).limit(1).then((rows) => rows[0]);
  if (p) {
    await db.update(perfil).set(data).where(eq(perfil.id, p.id));
  } else {
    await db.insert(perfil).values({
      nombre: data.nombre ?? "Mi perfil",
      esquemaAportes: data.esquemaAportes ?? "independiente",
      diaLimitePlanilla: data.diaLimitePlanilla ?? 10,
      nivelRiesgoArl: data.nivelRiesgoArl ?? 1,
      ingresoNetoManual: data.ingresoNetoManual ?? 0,
    });
  }
  revalidatePath("/configuracion");
  revalidatePath("/aportes");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function actualizarConfigLegal(data: {
  anio: number;
  smmlv: number;
  auxTransporte: number;
  pctSaludInd: number;
  pctPensionInd: number;
  pctIbc: number;
  pctArl: number;
}) {
  await ensureDb();
  const existing = await db.select().from(configLegal).where(eq(configLegal.anio, data.anio)).limit(1).then((rows) => rows[0]);
  if (existing) {
    await db.update(configLegal).set(data).where(eq(configLegal.id, existing.id));
  } else {
    await db.insert(configLegal).values({
      ...data,
      pctSaludEmp: 0.04,
      pctPensionEmp: 0.04,
    });
  }
  revalidatePath("/configuracion");
  revalidatePath("/aportes");
}
