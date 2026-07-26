"use server";
import { db } from "@/db";
import { aportes, configLegal, fuentesIngreso, perfil, movimientos } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { periodoActual, hoyISO } from "@/lib/money";
import { calcularPila } from "@/lib/engine/pila";

export async function getAportes() {
  ensureDb();
  return db.select().from(aportes).orderBy(desc(aportes.periodo)).all();
}

export async function getAporteActual() {
  ensureDb();
  const periodo = periodoActual();
  return db.select().from(aportes).where(eq(aportes.periodo, periodo)).get() ?? null;
}

export async function generarAporte(periodo?: string) {
  ensureDb();
  const p = periodo ?? periodoActual();

  const existing = db.select().from(aportes).where(eq(aportes.periodo, p)).get();
  if (existing) return existing;

  const config = db.select().from(configLegal).orderBy(desc(configLegal.anio)).get();
  if (!config) throw new Error("No hay configuración legal. Ve a Configuración.");

  const perfilData = db.select().from(perfil).get();
  if (!perfilData) throw new Error("No hay perfil configurado.");

  const fuentes = db.select().from(fuentesIngreso).where(eq(fuentesIngreso.activa, true)).all();

  let ingreso = 0;
  if (perfilData.esquemaAportes === "independiente") {
    ingreso = fuentes.reduce((s, f) => {
      if (f.tipo === "salarial" || f.incluyeEnIbc) return s + f.montoMensual;
      return s;
    }, 0);
  } else {
    ingreso = fuentes.filter((f) => f.tipo === "salarial").reduce((s, f) => s + f.montoMensual, 0);
  }

  const resultado = calcularPila(ingreso, {
    smmlv: config.smmlv,
    pctSaludInd: config.pctSaludInd,
    pctPensionInd: config.pctPensionInd,
    pctArl: config.pctArl,
    pctIbc: config.pctIbc,
  }, perfilData.nivelRiesgoArl > 0);

  const [anio, mes] = p.split("-").map(Number);
  const fechaLimite = `${anio}-${String(mes).padStart(2, "0")}-${String(perfilData.diaLimitePlanilla).padStart(2, "0")}`;

  db.insert(aportes).values({
    periodo: p,
    ibc: resultado.ibc,
    valorSalud: resultado.salud,
    valorPension: resultado.pension,
    valorArl: resultado.arl,
    total: resultado.total,
    estado: "pendiente",
    fechaLimite,
  }).run();

  revalidatePath("/aportes");
  revalidatePath("/");
  return db.select().from(aportes).where(eq(aportes.periodo, p)).get()!;
}

export async function marcarAportePagado(id: number) {
  ensureDb();
  const aporte = db.select().from(aportes).where(eq(aportes.id, id)).get();
  if (!aporte) return;

  const fecha = hoyISO();

  const mov = db.insert(movimientos).values({
    fecha,
    tipo: "gasto",
    monto: aporte.total,
    nota: `Planilla PILA ${aporte.periodo}`,
  }).run();

  db.update(aportes)
    .set({ estado: "pagado", fechaPago: fecha, movimientoId: Number(mov.lastInsertRowid) })
    .where(eq(aportes.id, id))
    .run();

  revalidatePath("/aportes");
  revalidatePath("/");
}
