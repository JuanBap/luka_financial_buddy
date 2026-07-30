"use server";
import { db } from "@/db";
import { facturas, facturaPagos, movimientos } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { hoyISO } from "@/lib/money";
import { esMesDeFactura } from "@/lib/facturas";
import type { Factura } from "@/db/schema";

export async function getFacturas() {
  ensureDb();
  return db.select().from(facturas).where(eq(facturas.activa, true)).all();
}

export async function crearFactura(data: {
  nombre: string;
  categoriaId: number | null;
  frecuenciaMeses: number;
  mesReferencia: string;
  diaVencimiento: number;
  montoEstimado: number;
  compartida: boolean;
  pctMiParte: number;
}) {
  ensureDb();
  db.insert(facturas).values({ ...data, activa: true }).run();
  revalidatePath("/recibos");
  revalidatePath("/");
}

export async function actualizarFactura(
  id: number,
  data: {
    nombre: string;
    categoriaId: number | null;
    frecuenciaMeses: number;
    mesReferencia: string;
    diaVencimiento: number;
    montoEstimado: number;
    compartida: boolean;
    pctMiParte: number;
  }
) {
  ensureDb();
  db.update(facturas).set(data).where(eq(facturas.id, id)).run();
  revalidatePath("/recibos");
  revalidatePath("/");
}

export async function archivarFactura(id: number) {
  ensureDb();
  db.update(facturas).set({ activa: false }).where(eq(facturas.id, id)).run();
  revalidatePath("/recibos");
  revalidatePath("/");
}

/** Genera (si hace falta) y devuelve los pagos de facturas que aplican a este periodo */
export async function getFacturaPagosPeriodo(periodo: string) {
  ensureDb();
  const activas = db.select().from(facturas).where(eq(facturas.activa, true)).all();
  const resultado: { factura: Factura; pago: typeof facturaPagos.$inferSelect }[] = [];

  for (const factura of activas) {
    if (!esMesDeFactura(factura, periodo)) continue;

    let pago = db
      .select()
      .from(facturaPagos)
      .where(and(eq(facturaPagos.facturaId, factura.id), eq(facturaPagos.periodo, periodo)))
      .get();

    if (!pago) {
      const [anio, mes] = periodo.split("-").map(Number);
      const fechaVencimiento = `${anio}-${String(mes).padStart(2, "0")}-${String(factura.diaVencimiento).padStart(2, "0")}`;
      const montoMiParte = Math.round(factura.montoEstimado * (factura.pctMiParte / 100));

      db.insert(facturaPagos).values({
        facturaId: factura.id,
        periodo,
        montoTotal: factura.montoEstimado,
        montoMiParte,
        estado: "pendiente",
        fechaVencimiento,
      }).run();

      pago = db
        .select()
        .from(facturaPagos)
        .where(and(eq(facturaPagos.facturaId, factura.id), eq(facturaPagos.periodo, periodo)))
        .get()!;
    }

    resultado.push({ factura, pago });
  }

  return resultado.sort((a, b) => a.pago.fechaVencimiento.localeCompare(b.pago.fechaVencimiento));
}

export async function marcarFacturaPagada(data: {
  pagoId: number;
  montoTotal: number;
  montoMiParte: number;
  categoriaId: number | null;
}) {
  ensureDb();
  const pago = db.select().from(facturaPagos).where(eq(facturaPagos.id, data.pagoId)).get();
  if (!pago) return;

  const factura = db.select().from(facturas).where(eq(facturas.id, pago.facturaId)).get();
  const fecha = hoyISO();

  const mov = db.insert(movimientos).values({
    fecha,
    tipo: "gasto",
    monto: data.montoMiParte,
    categoriaId: data.categoriaId,
    nota: `${factura?.nombre ?? "Recibo"} ${pago.periodo}`,
  }).run();

  db.update(facturaPagos)
    .set({
      montoTotal: data.montoTotal,
      montoMiParte: data.montoMiParte,
      estado: "pagado",
      fechaPago: fecha,
      movimientoId: Number(mov.lastInsertRowid),
    })
    .where(eq(facturaPagos.id, data.pagoId))
    .run();

  revalidatePath("/recibos");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

/** Próximos vencimientos (incluye periodos futuros que sí facturan, aunque no tengan fila aún) */
export async function getProximosVencimientos(mesesAdelante = 6) {
  ensureDb();
  const activas = db.select().from(facturas).where(eq(facturas.activa, true)).all();
  const hoy = new Date();
  const proximos: { factura: Factura; periodo: string; fechaVencimiento: string }[] = [];

  for (let i = 0; i < mesesAdelante; i++) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() + i, 1);
    const periodo = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    for (const factura of activas) {
      if (!esMesDeFactura(factura, periodo)) continue;
      const fechaVencimiento = `${periodo}-${String(factura.diaVencimiento).padStart(2, "0")}`;
      proximos.push({ factura, periodo, fechaVencimiento });
    }
  }

  return proximos.sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));
}

export async function getHistorialFacturas() {
  ensureDb();
  return db.select().from(facturaPagos).orderBy(desc(facturaPagos.periodo)).all();
}
