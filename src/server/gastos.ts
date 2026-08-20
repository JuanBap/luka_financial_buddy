"use server";
import { db } from "@/db";
import { movimientos, categorias, componentesIngreso, gastosRecurrentes, pagosGastoRecurrente, movimientosAhorro, cuentasAhorro, comprasUsd, pagosDeuda, deudas } from "@/db/schema";
import { eq, and, gte, lte, desc, sql } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";
import { requireUserId } from "./user";
import { cachedUserQuery, invalidateUserCache } from "./cache";

export async function getMovimientos(periodo?: string) {
  await ensureDb();
  const userId = await requireUserId();
  if (!periodo) return await db.select().from(movimientos).where(eq(movimientos.userId, userId)).orderBy(desc(movimientos.fecha));
  const [anio, mes] = periodo.split("-").map(Number);
  const desde = `${anio}-${String(mes).padStart(2, "0")}-01`;
  const hasta = `${anio}-${String(mes).padStart(2, "0")}-31`;
  return db
    .select()
    .from(movimientos)
    .where(and(eq(movimientos.userId, userId), gte(movimientos.fecha, desde), lte(movimientos.fecha, hasta)))
    .orderBy(desc(movimientos.fecha))
    ;
}

export async function getIngresosParaPresupuesto(periodo: string) {
  await ensureDb();
  const userId = await requireUserId();
  const row = await db
    .select({ total: sql<number>`coalesce(sum(${movimientos.monto}), 0)`.mapWith(Number) })
    .from(movimientos)
    .where(and(
      eq(movimientos.tipo, "ingreso"),
      eq(movimientos.userId, userId),
      sql`coalesce(${movimientos.periodoPresupuesto}, substr(${movimientos.fecha}, 1, 7)) = ${periodo}`
    ))
    .limit(1).then((rows) => rows[0]);
  return row?.total ?? 0;
}

export async function getCategorias() {
  await ensureDb();
  const userId = await requireUserId();
  return cachedUserQuery("categorias", userId, () =>
    db.select().from(categorias).where(eq(categorias.userId, userId))
  );
}

export async function crearGastoRecurrente(data: {
  titulo: string;
  monto: number;
  categoriaId?: number | null;
  frecuenciaMeses: number;
  diaCobro: number;
  fechaInicio: string;
  nota?: string | null;
}) {
  await ensureDb();
  const userId = await requireUserId();
  if (!data.titulo.trim() || data.monto <= 0) throw new Error("El gasto recurrente necesita un título y un monto.");
  await db.insert(gastosRecurrentes).values({
    ...data, userId,
    titulo: data.titulo.trim(),
    frecuenciaMeses: Math.max(1, data.frecuenciaMeses),
    diaCobro: Math.min(31, Math.max(1, data.diaCobro)),
    activa: true,
  });
  invalidateUserCache(userId);
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

function aplicaGastoRecurrente(regla: typeof gastosRecurrentes.$inferSelect, periodo: string) {
  const [anio, mes] = periodo.split("-").map(Number);
  const [inicioAnio, inicioMes] = regla.fechaInicio.slice(0, 7).split("-").map(Number);
  const diferenciaMeses = (anio - inicioAnio) * 12 + mes - inicioMes;
  return diferenciaMeses >= 0 && diferenciaMeses % regla.frecuenciaMeses === 0;
}

export async function getGastosFijosPeriodo(periodo: string) {
  await ensureDb();
  const userId = await requireUserId();
  const todasLasReglas = await db.select().from(gastosRecurrentes).where(and(eq(gastosRecurrentes.userId, userId), eq(gastosRecurrentes.activa, true)));
  const reglas = todasLasReglas.filter((regla) => aplicaGastoRecurrente(regla, periodo));
  return Promise.all(reglas.map(async (regla) => {
    let pago = await db.select().from(pagosGastoRecurrente).where(and(eq(pagosGastoRecurrente.userId, userId), eq(pagosGastoRecurrente.gastoRecurrenteId, regla.id), eq(pagosGastoRecurrente.periodo, periodo))).limit(1).then((rows) => rows[0]);
    if (!pago) {
      const [creado] = await db.insert(pagosGastoRecurrente)
        .values({ userId, gastoRecurrenteId: regla.id, periodo, estado: "pendiente" })
        .returning();
      pago = creado;
    }
    return { regla, pago };
  }));
}

export async function confirmarGastoFijo(pagoId: number) {
  await ensureDb();
  const userId = await requireUserId();
  const pago = await db.select().from(pagosGastoRecurrente).where(and(eq(pagosGastoRecurrente.userId, userId), eq(pagosGastoRecurrente.id, pagoId))).limit(1).then((rows) => rows[0]);
  if (!pago || pago.estado === "pagado") return;
  const regla = await db.select().from(gastosRecurrentes).where(and(eq(gastosRecurrentes.userId, userId), eq(gastosRecurrentes.id, pago.gastoRecurrenteId))).limit(1).then((rows) => rows[0]);
  if (!regla) throw new Error("No encontramos la regla de este gasto fijo.");
  const fecha = new Date().toISOString().slice(0, 10);
  await db.transaction(async (tx) => {
    const [movimiento] = await tx.insert(movimientos)
      .values({ userId, fecha, tipo: "gasto", monto: regla.monto, categoriaId: regla.categoriaId, titulo: regla.titulo, nota: regla.nota })
      .returning({ id: movimientos.id });
    await tx.update(pagosGastoRecurrente).set({ estado: "pagado", fechaPago: fecha, movimientoId: movimiento.id }).where(and(eq(pagosGastoRecurrente.userId, userId), eq(pagosGastoRecurrente.id, pagoId)));
  });
  invalidateUserCache(userId);
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function deshacerConfirmacionGastoFijo(pagoId: number) {
  await ensureDb();
  const userId = await requireUserId();
  const pago = await db.select().from(pagosGastoRecurrente).where(and(eq(pagosGastoRecurrente.userId, userId), eq(pagosGastoRecurrente.id, pagoId))).limit(1).then((rows) => rows[0]);
  if (!pago || pago.estado !== "pagado") return;

  await db.transaction(async (tx) => {
    if (pago.movimientoId) await tx.delete(movimientos).where(and(eq(movimientos.userId, userId), eq(movimientos.id, pago.movimientoId)));
    await tx.update(pagosGastoRecurrente).set({ estado: "pendiente", fechaPago: null, movimientoId: null }).where(and(eq(pagosGastoRecurrente.userId, userId), eq(pagosGastoRecurrente.id, pagoId)));
  });
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function actualizarGastoRecurrente(id: number, data: {
  titulo: string;
  monto: number;
  categoriaId?: number | null;
  frecuenciaMeses: number;
  diaCobro: number;
  fechaInicio: string;
  nota?: string | null;
}) {
  await ensureDb();
  const userId = await requireUserId();
  if (!data.titulo.trim() || data.monto <= 0) throw new Error("El gasto recurrente necesita un título y un monto.");
  await db.update(gastosRecurrentes).set({
    ...data,
    titulo: data.titulo.trim(),
    frecuenciaMeses: Math.max(1, data.frecuenciaMeses),
    diaCobro: Math.min(31, Math.max(1, data.diaCobro)),
  }).where(and(eq(gastosRecurrentes.userId, userId), eq(gastosRecurrentes.id, id)));
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function eliminarGastoRecurrente(id: number) {
  await ensureDb();
  const userId = await requireUserId();
  await db.update(gastosRecurrentes).set({ activa: false }).where(and(eq(gastosRecurrentes.userId, userId), eq(gastosRecurrentes.id, id)));
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function getMovimientosRango(desde: string, hasta: string) {
  await ensureDb();
  const userId = await requireUserId();
  return db
    .select()
    .from(movimientos)
    .where(and(eq(movimientos.userId, userId), gte(movimientos.fecha, desde), lte(movimientos.fecha, hasta)))
    .orderBy(desc(movimientos.fecha))
    ;
}

export async function crearMovimiento(data: {
  fecha: string;
  tipo: "ingreso" | "gasto";
  monto: number;
  categoriaId?: number | null;
  fuenteIngresoId?: number | null;
  periodoIngreso?: string | null;
  periodoPresupuesto?: string | null;
  titulo?: string | null;
  esAhorro?: boolean;
  nota?: string | null;
}) {
  await ensureDb();
  const userId = await requireUserId();
  await db.insert(movimientos).values({ ...data, userId });
  revalidatePath("/gastos");
  revalidatePath("/ingresos");
  revalidatePath("/presupuesto");
  revalidatePath("/");
}

export async function actualizarMovimiento(
  id: number,
  data: {
    fecha: string;
    tipo: "ingreso" | "gasto";
    monto: number;
    categoriaId?: number | null;
    periodoIngreso?: string | null;
    periodoPresupuesto?: string | null;
    titulo?: string | null;
    esAhorro?: boolean;
    nota?: string | null;
  }
) {
  await ensureDb();
  const userId = await requireUserId();
  const movimiento = await db.select({ id: movimientos.id }).from(movimientos).where(and(eq(movimientos.userId, userId), eq(movimientos.id, id))).limit(1).then((rows) => rows[0]);
  if (!movimiento) throw new Error("No encontramos el movimiento.");
  const movimientoAhorro = await db.select().from(movimientosAhorro).where(and(eq(movimientosAhorro.userId, userId), eq(movimientosAhorro.movimientoId, id))).limit(1).then((rows) => rows[0]);
  const compraUsd = await db.select().from(comprasUsd).where(and(eq(comprasUsd.userId, userId), eq(comprasUsd.movimientoId, id))).limit(1).then((rows) => rows[0]);
  const pagoDeuda = await db.select().from(pagosDeuda).where(and(eq(pagosDeuda.userId, userId), eq(pagosDeuda.movimientoId, id))).limit(1).then((rows) => rows[0]);
  await db.transaction(async (tx) => {
    if (movimientoAhorro) {
      const cuenta = await tx.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, movimientoAhorro.cuentaId))).limit(1).then((rows) => rows[0]);
      if (!cuenta) throw new Error("No encontramos la cuenta vinculada a este movimiento.");
      const esEntrada = ["deposito", "rendimiento", "transferencia_entrada", "ajuste_entrada"].includes(movimientoAhorro.tipo);
      const diferenciaFirmada = (data.monto - movimientoAhorro.monto) * (esEntrada ? 1 : -1);
      if (cuenta.saldo + diferenciaFirmada < 0) throw new Error("El cambio dejaría la cuenta con saldo negativo.");
      await tx.update(cuentasAhorro).set({ saldo: cuenta.saldo + diferenciaFirmada }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, cuenta.id)));
      await tx.update(movimientosAhorro).set({ fecha: data.fecha, monto: data.monto, nota: data.nota ?? movimientoAhorro.nota }).where(and(eq(movimientosAhorro.userId, userId), eq(movimientosAhorro.id, movimientoAhorro.id)));
    }
    if (compraUsd) {
      await tx.update(comprasUsd).set({
        fecha: data.fecha,
        trmCompra: compraUsd.cantidadUsd > 0 ? data.monto / compraUsd.cantidadUsd : compraUsd.trmCompra,
        nota: data.nota ?? compraUsd.nota,
      }).where(and(eq(comprasUsd.userId, userId), eq(comprasUsd.id, compraUsd.id)));
    }
    if (pagoDeuda) {
      const deuda = await tx.select().from(deudas).where(and(eq(deudas.userId, userId), eq(deudas.id, pagoDeuda.deudaId))).limit(1).then((rows) => rows[0]);
      if (!deuda) throw new Error("No encontramos la deuda vinculada a este pago.");
      const nuevoSaldo = deuda.saldoActual - (data.monto - pagoDeuda.monto);
      if (nuevoSaldo < 0) throw new Error("El nuevo pago supera el saldo pendiente de la deuda.");
      await tx.update(deudas).set({ saldoActual: nuevoSaldo, activa: nuevoSaldo > 0 }).where(and(eq(deudas.userId, userId), eq(deudas.id, deuda.id)));
      await tx.update(pagosDeuda).set({
        fecha: data.fecha,
        monto: data.monto,
        esAbonoExtra: data.monto > deuda.cuotaMinima,
        nota: data.nota ?? pagoDeuda.nota,
      }).where(and(eq(pagosDeuda.userId, userId), eq(pagosDeuda.id, pagoDeuda.id)));
    }
    await tx.update(movimientos).set({
      ...data,
      tipo: compraUsd || pagoDeuda || movimientoAhorro?.tipo === "deposito" ? "gasto" : movimientoAhorro ? "ingreso" : data.tipo,
      esAhorro: pagoDeuda ? false : movimientoAhorro || compraUsd ? true : data.esAhorro,
    }).where(and(eq(movimientos.userId, userId), eq(movimientos.id, id)));
  });
  revalidatePath("/gastos");
  revalidatePath("/gastos/semanal");
  revalidatePath("/ingresos");
  revalidatePath("/presupuesto");
  revalidatePath("/ahorros");
  revalidatePath("/ahorros/cuentas");
  revalidatePath("/ahorros/dolares");
  revalidatePath("/deudas");
  revalidatePath("/");
}

export async function eliminarMovimiento(id: number) {
  await ensureDb();
  const userId = await requireUserId();
  const movimiento = await db.select({ id: movimientos.id }).from(movimientos).where(and(eq(movimientos.userId, userId), eq(movimientos.id, id))).limit(1).then((rows) => rows[0]);
  if (!movimiento) return;
  const movimientoAhorro = await db.select().from(movimientosAhorro).where(and(eq(movimientosAhorro.userId, userId), eq(movimientosAhorro.movimientoId, id))).limit(1).then((rows) => rows[0]);
  const pagoDeuda = await db.select().from(pagosDeuda).where(and(eq(pagosDeuda.userId, userId), eq(pagosDeuda.movimientoId, id))).limit(1).then((rows) => rows[0]);
  await db.transaction(async (tx) => {
    if (movimientoAhorro) {
      const cuenta = await tx.select().from(cuentasAhorro).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, movimientoAhorro.cuentaId))).limit(1).then((rows) => rows[0]);
      if (cuenta) {
        const esEntrada = ["deposito", "rendimiento", "transferencia_entrada", "ajuste_entrada"].includes(movimientoAhorro.tipo);
        await tx.update(cuentasAhorro).set({ saldo: Math.max(0, cuenta.saldo + (esEntrada ? -movimientoAhorro.monto : movimientoAhorro.monto)) }).where(and(eq(cuentasAhorro.userId, userId), eq(cuentasAhorro.id, cuenta.id)));
      }
      await tx.delete(movimientosAhorro).where(and(eq(movimientosAhorro.userId, userId), eq(movimientosAhorro.id, movimientoAhorro.id)));
    }
    if (pagoDeuda) {
      const deuda = await tx.select().from(deudas).where(and(eq(deudas.userId, userId), eq(deudas.id, pagoDeuda.deudaId))).limit(1).then((rows) => rows[0]);
      if (deuda) await tx.update(deudas).set({ saldoActual: deuda.saldoActual + pagoDeuda.monto, activa: true }).where(and(eq(deudas.userId, userId), eq(deudas.id, deuda.id)));
      await tx.delete(pagosDeuda).where(and(eq(pagosDeuda.userId, userId), eq(pagosDeuda.id, pagoDeuda.id)));
    }
    await tx.delete(comprasUsd).where(and(eq(comprasUsd.userId, userId), eq(comprasUsd.movimientoId, id)));
    await tx.delete(componentesIngreso).where(and(eq(componentesIngreso.userId, userId), eq(componentesIngreso.movimientoId, id)));
    await tx.delete(movimientos).where(and(eq(movimientos.userId, userId), eq(movimientos.id, id)));
  });
  revalidatePath("/gastos");
  revalidatePath("/ingresos");
  revalidatePath("/presupuesto");
  revalidatePath("/ahorros");
  revalidatePath("/ahorros/cuentas");
  revalidatePath("/ahorros/dolares");
  revalidatePath("/deudas");
  revalidatePath("/");
}

export async function crearCategoria(data: {
  nombre: string;
  padreId?: number | null;
  color: string;
  icono: string;
  grupoMacro?: string;
}) {
  await ensureDb();
  const userId = await requireUserId();
  if (!data.nombre.trim()) throw new Error("La categoría necesita un nombre.");
  await db.insert(categorias).values({ ...data, userId, nombre: data.nombre.trim() });
  invalidateUserCache(userId);
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function actualizarCategoria(id: number, data: {
  nombre: string;
  grupoMacro: string;
}) {
  await ensureDb();
  const userId = await requireUserId();
  if (!data.nombre.trim()) throw new Error("La categoría necesita un nombre.");
  await db.update(categorias).set({ nombre: data.nombre.trim(), grupoMacro: data.grupoMacro }).where(and(eq(categorias.userId, userId), eq(categorias.id, id)));
  invalidateUserCache(userId);
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}

export async function eliminarCategoria(id: number) {
  await ensureDb();
  const userId = await requireUserId();
  const tieneHijas = await db.select().from(categorias).where(and(eq(categorias.userId, userId), eq(categorias.padreId, id))).limit(1).then((rows) => rows[0]);
  const tieneMovimientos = await db.select().from(movimientos).where(and(eq(movimientos.userId, userId), eq(movimientos.categoriaId, id))).limit(1).then((rows) => rows[0]);
  if (tieneHijas || tieneMovimientos) throw new Error("No puedes eliminar una categoría que ya tiene subcategorías o movimientos.");
  await db.delete(categorias).where(and(eq(categorias.userId, userId), eq(categorias.id, id)));
  invalidateUserCache(userId);
  revalidatePath("/gastos");
  revalidatePath("/presupuesto");
}
