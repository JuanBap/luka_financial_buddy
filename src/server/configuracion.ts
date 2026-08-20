"use server";
import { db } from "@/db";
import { configLegal, perfil } from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { requireUserId } from "./user";
import { cachedUserQuery, invalidateUserCache } from "./cache";

export async function getConfigLegal() {
  await ensureDb();
  const userId = await requireUserId();
  return cachedUserQuery("config-legal", userId, async () =>
    (await db.select().from(configLegal).where(eq(configLegal.userId, userId)).orderBy(desc(configLegal.anio)).limit(1))[0] ?? null
  );
}

export async function getPerfil() {
  await ensureDb();
  const userId = await requireUserId();
  return cachedUserQuery("perfil", userId, async () =>
    (await db.select().from(perfil).where(eq(perfil.userId, userId)).limit(1))[0] ?? null
  );
}

export async function actualizarPerfil(data: {
  nombre?: string;
  esquemaAportes?: "empleado" | "independiente";
  diaLimitePlanilla?: number;
  nivelRiesgoArl?: number;
  ingresoNetoManual?: number;
}) {
  await ensureDb();
  const userId = await requireUserId();
  const p = await db.select().from(perfil).where(eq(perfil.userId, userId)).limit(1).then((rows) => rows[0]);
  if (p) {
    await db.update(perfil).set(data).where(and(eq(perfil.id, p.id), eq(perfil.userId, userId)));
  } else {
    await db.insert(perfil).values({
      userId, nombre: data.nombre ?? "Mi perfil",
      esquemaAportes: data.esquemaAportes ?? "independiente",
      diaLimitePlanilla: data.diaLimitePlanilla ?? 10,
      nivelRiesgoArl: data.nivelRiesgoArl ?? 1,
      ingresoNetoManual: data.ingresoNetoManual ?? 0,
    });
  }
  invalidateUserCache(userId);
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
  const userId = await requireUserId();
  const existing = await db.select().from(configLegal).where(and(eq(configLegal.userId, userId), eq(configLegal.anio, data.anio))).limit(1).then((rows) => rows[0]);
  if (existing) {
    await db.update(configLegal).set(data).where(and(eq(configLegal.id, existing.id), eq(configLegal.userId, userId)));
  } else {
    await db.insert(configLegal).values({
      ...data, userId,
      pctSaludEmp: 0.04,
      pctPensionEmp: 0.04,
    });
  }
  invalidateUserCache(userId);
  revalidatePath("/configuracion");
  revalidatePath("/aportes");
}
