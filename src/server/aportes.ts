"use server";
import { db } from "@/db";
import { aportes, configLegal, fuentesIngreso, perfil, movimientos } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { periodoActual, hoyISO } from "@/lib/money";
import { calcularPila } from "@/lib/engine/pila";

export async function getAportes() {
  await ensureDb();
  return await db.select().from(aportes).orderBy(desc(aportes.periodo));
}

export async function getAporteActual() {
  await ensureDb();
  const periodo = periodoActual();
  return await db.select().from(aportes).where(eq(aportes.periodo, periodo)).limit(1).then((rows) => rows[0]) ?? null;
}

export async function getPerfil() {
  await ensureDb();
  return await db.select().from(perfil).limit(1).then((rows) => rows[0]) ?? null;
}

export async function regenerarAporte(periodo?: string) {
  await ensureDb();
  const p = periodo ?? periodoActual();
  await db.delete(aportes).where(eq(aportes.periodo, p));
  revalidatePath("/aportes");
  revalidatePath("/");
}

export async function generarAporte(periodo?: string) {
  await ensureDb();
  const p = periodo ?? periodoActual();

  const existing = await db.select().from(aportes).where(eq(aportes.periodo, p)).limit(1).then((rows) => rows[0]);
  if (existing) return existing;

  const config = await db.select().from(configLegal).orderBy(desc(configLegal.anio)).limit(1).then((rows) => rows[0]);
  if (!config) throw new Error("No hay configuración legal. Ve a Configuración.");

  const perfilData = await db.select().from(perfil).limit(1).then((rows) => rows[0]);
  if (!perfilData) throw new Error("No hay perfil configurado.");

  const fuentes = await db.select().from(fuentesIngreso).where(eq(fuentesIngreso.activa, true));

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
    periodo: p,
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
  return await db.select().from(aportes).where(eq(aportes.periodo, p)).limit(1).then((rows) => rows[0])!;
}

export async function marcarAportePagado(id: number) {
  await ensureDb();
  const aporte = await db.select().from(aportes).where(eq(aportes.id, id)).limit(1).then((rows) => rows[0]);
  if (!aporte) return;

  const fecha = hoyISO();
  const [mov] = await db.insert(movimientos).values({
    fecha,
    tipo: "gasto",
    monto: aporte.total,
    nota: `Planilla PILA ${aporte.periodo}`,
  }).returning({ id: movimientos.id });

  await db.update(aportes)
    .set({ estado: "pagado", fechaPago: fecha, movimientoId: mov.id })
    .where(eq(aportes.id, id))
    ;

  revalidatePath("/aportes");
  revalidatePath("/");
}
