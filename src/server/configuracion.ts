"use server";
import { db } from "@/db";
import { configLegal, perfil } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";

export async function getConfigLegal() {
  ensureDb();
  return db.select().from(configLegal).orderBy(desc(configLegal.anio)).get() ?? null;
}

export async function getPerfil() {
  ensureDb();
  return db.select().from(perfil).get() ?? null;
}

export async function actualizarPerfil(data: {
  nombre?: string;
  esquemaAportes?: "empleado" | "independiente";
  diaLimitePlanilla?: number;
  nivelRiesgoArl?: number;
  ingresoNetoManual?: number;
}) {
  ensureDb();
  const p = db.select().from(perfil).get();
  if (p) {
    db.update(perfil).set(data).where(eq(perfil.id, p.id)).run();
  } else {
    db.insert(perfil).values({
      nombre: data.nombre ?? "Mi perfil",
      esquemaAportes: data.esquemaAportes ?? "independiente",
      diaLimitePlanilla: data.diaLimitePlanilla ?? 10,
      nivelRiesgoArl: data.nivelRiesgoArl ?? 1,
      ingresoNetoManual: data.ingresoNetoManual ?? 0,
    }).run();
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
  ensureDb();
  const existing = db.select().from(configLegal).where(eq(configLegal.anio, data.anio)).get();
  if (existing) {
    db.update(configLegal).set(data).where(eq(configLegal.id, existing.id)).run();
  } else {
    db.insert(configLegal).values({
      ...data,
      pctSaludEmp: 0.04,
      pctPensionEmp: 0.04,
    }).run();
  }
  revalidatePath("/configuracion");
  revalidatePath("/aportes");
}
