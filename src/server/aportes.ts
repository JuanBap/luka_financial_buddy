"use server";
import { db } from "@/db";
import { aportes, configLegal, fuentesIngreso, perfil, movimientos } from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { periodoActual, hoyISO } from "@/lib/money";
import { calcularPila } from "@/lib/engine/pila";
import { requireUserId } from "./user";

export async function getAportes() {
  await ensureDb();
  const userId = await requireUserId();
  return await db.select().from(aportes).where(eq(aportes.userId, userId)).orderBy(desc(aportes.periodo));
}

export async function getAporteActual() {
  await ensureDb();
  const userId = await requireUserId();
  const periodo = periodoActual();
  return await db.select().from(aportes).where(and(eq(aportes.userId, userId), eq(aportes.periodo, periodo))).limit(1).then((rows) => rows[0]) ?? null;
}

export async function getPerfil() {
  await ensureDb();
  const userId = await requireUserId();
  return await db.select().from(perfil).where(eq(perfil.userId, userId)).limit(1).then((rows) => rows[0]) ?? null;
}

export async function regenerarAporte(periodo?: string) {
  await ensureDb();
  const userId = await requireUserId();
  const p = periodo ?? periodoActual();
  await db.delete(aportes).where(and(eq(aportes.userId, userId), eq(aportes.periodo, p)));
  revalidatePath("/aportes");
  revalidatePath("/");
}

export async function generarAporte(periodo?: string) {
  await ensureDb();
  const userId = await requireUserId();
  const p = periodo ?? periodoActual();

  const existing = await db.select().from(aportes).where(and(eq(aportes.userId, userId), eq(aportes.periodo, p))).limit(1).then((rows) => rows[0]);
  if (existing) return existing;

  const config = await db.select().from(configLegal).where(eq(configLegal.userId, userId)).orderBy(desc(configLegal.anio)).limit(1).then((rows) => rows[0]);
  if (!config) throw new Error("No hay configuración legal. Ve a Configuración.");

  const perfilData = await db.select().from(perfil).where(eq(perfil.userId, userId)).limit(1).then((rows) => rows[0]);
  if (!perfilData) throw new Error("No hay perfil configurado.");

  const fuentes = await db.select().from(fuentesIngreso).where(and(eq(fuentesIngreso.userId, userId), eq(fuentesIngreso.activa, true)));

  // Para empleados, la base excluye el componente no prestacional de una
  // compensación mixta. Para independientes se conserva la lógica del IBC.
  // Para independientes, también incluye fuentes con incluyeEnIbc = true.
  const ingreso =
    perfilData.esquemaAportes === "independiente"
      ? fuentes.reduce((s, f) => (f.tipo === "salarial" || f.incluyeEnIbc ? s + f.montoMensual : s), 0)
      : fuentes
          .filter((f) => f.tipo === "salarial")
          .reduce((s, f) => s + Math.round((f.montoBrutoMensual || f.montoMensual) * (f.pctPrestacional || 1)), 0);

  const resultado = calcularPila(
    ingreso,
    {
      smmlv: config.smmlv,
      pctSaludInd: config.pctSaludInd,
      pctPensionInd: config.pctPensionInd,
      pctArl: config.pctArl,
      pctIbc: config.pctIbc,
      pctSaludEmp: config.pctSaludEmp,
      pctPensionEmp: config.pctPensionEmp,
    },
    perfilData.esquemaAportes,
    perfilData.nivelRiesgoArl > 0
  );

  const [anio, mes] = p.split("-").map(Number);
  const fechaLimite = `${anio}-${String(mes).padStart(2, "0")}-${String(perfilData.diaLimitePlanilla).padStart(2, "0")}`;

  await db.insert(aportes).values({
    userId, periodo: p,
    ibc: resultado.ibc,
    valorSalud: resultado.salud,
    valorPension: resultado.pension,
    valorArl: resultado.arl,
    total: resultado.total,
    estado: "pendiente",
    fechaLimite,
  });

  revalidatePath("/aportes");
  revalidatePath("/");
  return await db.select().from(aportes).where(and(eq(aportes.userId, userId), eq(aportes.periodo, p))).limit(1).then((rows) => rows[0])!;
}

export async function marcarAportePagado(id: number) {
  await ensureDb();
  const userId = await requireUserId();
  const aporte = await db.select().from(aportes).where(and(eq(aportes.userId, userId), eq(aportes.id, id))).limit(1).then((rows) => rows[0]);
  if (!aporte) return;

  const fecha = hoyISO();
  const [mov] = await db.insert(movimientos).values({
    userId, fecha,
    tipo: "gasto",
    monto: aporte.total,
    nota: `Planilla PILA ${aporte.periodo}`,
  }).returning({ id: movimientos.id });

  await db.update(aportes)
    .set({ estado: "pagado", fechaPago: fecha, movimientoId: mov.id })
    .where(and(eq(aportes.id, id), eq(aportes.userId, userId)))
    ;

  revalidatePath("/aportes");
  revalidatePath("/");
}
