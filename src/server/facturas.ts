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
  await ensureDb();
  return await db.select().from(facturas).where(eq(facturas.activa, true));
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
  await ensureDb();
  await db.insert(facturas).values({ ...data, activa: true });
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
  await ensureDb();
  await db.update(facturas).set(data).where(eq(facturas.id, id));
  revalidatePath("/recibos");
  revalidatePath("/");
}

export async function archivarFactura(id: number) {
  await ensureDb();
  await db.update(facturas).set({ activa: false }).where(eq(facturas.id, id));
  revalidatePath("/recibos");
  revalidatePath("/");
}

/** Genera (si hace falta) y devuelve los pagos de facturas que aplican a este periodo */
export async function getFacturaPagosPeriodo(periodo: string) {
  await ensureDb();
  const activas = await db.select().from(facturas).where(eq(facturas.activa, true));
  const resultado: { factura: Factura; pago: typeof facturaPagos.$inferSelect }[] = [];

  for (const factura of activas) {
    if (!esMesDeFactura(factura, periodo)) continue;

    let pago = await db
      .select()
      .from(facturaPagos)
      .where(and(eq(facturaPagos.facturaId, factura.id), eq(facturaPagos.periodo, periodo)))
      .limit(1).then((rows) => rows[0]);

    if (!pago) {
      const [anio, mes] = periodo.split("-").map(Number);
      const fechaVencimiento = `${anio}-${String(mes).padStart(2, "0")}-${String(factura.diaVencimiento).padStart(2, "0")}`;
      const montoMiParte = Math.round(factura.montoEstimado * (factura.pctMiParte / 100));

      await db.insert(facturaPagos).values({
        facturaId: factura.id,
        periodo,
        montoTotal: factura.montoEstimado,
        montoMiParte,
        estado: "pendiente",
        fechaVencimiento,
      });

      pago = await db
        .select()
        .from(facturaPagos)
        .where(and(eq(facturaPagos.facturaId, factura.id), eq(facturaPagos.periodo, periodo)))
        .limit(1).then((rows) => rows[0])!;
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
  await ensureDb();
  const pago = await db.select().from(facturaPagos).where(eq(facturaPagos.id, data.pagoId)).limit(1).then((rows) => rows[0]);
  if (!pago) return;

  const factura = await db.select().from(facturas).where(eq(facturas.id, pago.facturaId)).limit(1).then((rows) => rows[0]);
  const fecha = hoyISO();

  const [mov] = await db.insert(movimientos).values({
    fecha,
    tipo: "gasto",
    monto: data.montoMiParte,
    categoriaId: data.categoriaId,
    nota: `${factura?.nombre ?? "Recibo"} ${pago.periodo}`,
  }).returning({ id: movimientos.id });

  await db.update(facturaPagos)
    .set({
      montoTotal: data.montoTotal,
      montoMiParte: data.montoMiParte,
      estado: "pagado",
      fechaPago: fecha,
      movimientoId: mov.id,
    })
    .where(eq(facturaPagos.id, data.pagoId))
    ;

  revalidatePath("/recibos");
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

/** Próximos vencimientos (incluye periodos futuros que sí facturan, aunque no tengan fila aún) */
export async function getProximosVencimientos(mesesAdelante = 6) {
  await ensureDb();
  const activas = await db.select().from(facturas).where(eq(facturas.activa, true));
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
  await ensureDb();
  return await db.select().from(facturaPagos).orderBy(desc(facturaPagos.periodo));
}
