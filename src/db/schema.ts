import { pgTable, text, integer, serial, doublePrecision, boolean, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { isNotNull } from "drizzle-orm";

export const configLegal = pgTable("config_legal", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  anio: integer("anio").notNull(),
  smmlv: integer("smmlv").notNull(),
  auxTransporte: integer("aux_transporte").notNull(),
  pctSaludEmp: doublePrecision("pct_salud_emp").notNull(),
  pctPensionEmp: doublePrecision("pct_pension_emp").notNull(),
  pctSaludInd: doublePrecision("pct_salud_ind").notNull(),
  pctPensionInd: doublePrecision("pct_pension_ind").notNull(),
  pctIbc: doublePrecision("pct_ibc").notNull(),
  pctArl: doublePrecision("pct_arl").notNull(),
}, (table) => [uniqueIndex("idx_config_legal_usuario_anio").on(table.userId, table.anio)]);

export const userWorkspaces = pgTable("user_workspaces", {
  userId: uuid("user_id").primaryKey(),
  email: text("email").notNull(),
  createdAt: text("created_at").notNull(),
});

export const perfil = pgTable("perfil", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  nombre: text("nombre").notNull(),
  esquemaAportes: text("esquema_aportes", {
    enum: ["empleado", "independiente"],
  })
    .notNull()
    .default("independiente"),
  diaLimitePlanilla: integer("dia_limite_planilla").notNull().default(10),
  nivelRiesgoArl: integer("nivel_riesgo_arl").notNull().default(1),
  // Si es > 0, reemplaza el cálculo automático (suma de fuentes) como
  // ingreso disponible para presupuestar. Útil cuando el neto real
  // (después de descuentos de nómina) difiere del bruto registrado.
  ingresoNetoManual: integer("ingreso_neto_manual").notNull().default(0),
});

export const fuentesIngreso = pgTable("fuentes_ingreso", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  nombre: text("nombre").notNull(),
  tipo: text("tipo", { enum: ["salarial", "bono", "otro"] }).notNull(),
  contratoTipo: text("contrato_tipo", {
    enum: ["indefinido", "fijo", "prestacion_servicios", "otro"],
  })
    .notNull()
    .default("otro"),
  contratoOtro: text("contrato_otro"),
  montoMensual: integer("monto_mensual").notNull(),
  // Base contractual para calcular prestaciones. El monto mensual sigue siendo
  // el neto esperado que llega a la cuenta.
  montoBrutoMensual: integer("monto_bruto_mensual").notNull().default(0),
  montoSalarialNeto: integer("monto_salarial_neto").notNull().default(0),
  montoBonoNeto: integer("monto_bono_neto").notNull().default(0),
  pctPrestacional: doublePrecision("pct_prestacional").notNull().default(1),
  financiaMesSiguiente: boolean("financia_mes_siguiente")
    .notNull()
    .default(false),
  incluyeEnIbc: boolean("incluye_en_ibc")
    .notNull()
    .default(false),
  recurrente: boolean("recurrente").notNull().default(true),
  prorratearPrimerMes: boolean("prorratear_primer_mes")
    .notNull()
    .default(true),
  fechaFin: text("fecha_fin"),
  diaPago: integer("dia_pago").notNull().default(31),
  activa: boolean("activa").notNull().default(true),
  fechaInicio: text("fecha_inicio").notNull(),
});

export const categorias = pgTable("categorias", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  nombre: text("nombre").notNull(),
  padreId: integer("padre_id"),
  color: text("color").notNull().default("#64748b"),
  icono: text("icono").notNull().default("circle"),
  grupoMacro: text("grupo_macro").notNull().default("gusto"),
});

export const gruposPresupuesto = pgTable("grupos_presupuesto", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  clave: text("clave").notNull(),
  nombre: text("nombre").notNull(),
  color: text("color").notNull(),
  orden: integer("orden").notNull().default(0),
}, (table) => [uniqueIndex("idx_grupo_usuario_clave").on(table.userId, table.clave)]);

export const movimientos = pgTable("movimientos", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  fecha: text("fecha").notNull(),
  tipo: text("tipo", { enum: ["ingreso", "gasto"] }).notNull(),
  monto: integer("monto").notNull(),
  categoriaId: integer("categoria_id"),
  fuenteIngresoId: integer("fuente_ingreso_id"),
  // Mes económico al que corresponde un ingreso. Puede ser distinto a la fecha
  // de llegada: una nómina de julio se puede registrar el 3 de agosto.
  periodoIngreso: text("periodo_ingreso"),
  periodoPresupuesto: text("periodo_presupuesto"),
  titulo: text("titulo"),
  esAhorro: boolean("es_ahorro").notNull().default(false),
  esTransferencia: boolean("es_transferencia").notNull().default(false),
  cuentaAhorroId: integer("cuenta_ahorro_id"),
  nota: text("nota"),
});

export const componentesIngreso = pgTable("componentes_ingreso", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  movimientoId: integer("movimiento_id").notNull(),
  tipo: text("tipo", { enum: ["salario", "bono", "prima", "otro"] }).notNull(),
  nombre: text("nombre").notNull(),
  monto: integer("monto").notNull(),
  generaPrestaciones: boolean("genera_prestaciones")
    .notNull()
    .default(false),
});

export const gastosRecurrentes = pgTable("gastos_recurrentes", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  titulo: text("titulo").notNull(),
  monto: integer("monto").notNull(),
  categoriaId: integer("categoria_id"),
  frecuenciaMeses: integer("frecuencia_meses").notNull().default(1),
  diaCobro: integer("dia_cobro").notNull().default(1),
  fechaInicio: text("fecha_inicio").notNull(),
  nota: text("nota"),
  activa: boolean("activa").notNull().default(true),
});

export const pagosGastoRecurrente = pgTable("pagos_gasto_recurrente", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  gastoRecurrenteId: integer("gasto_recurrente_id").notNull(),
  periodo: text("periodo").notNull(),
  estado: text("estado", { enum: ["pendiente", "pagado"] }).notNull().default("pendiente"),
  fechaPago: text("fecha_pago"),
  movimientoId: integer("movimiento_id"),
}, (table) => [
  uniqueIndex("idx_pago_gasto_recurrente_periodo").on(table.userId, table.gastoRecurrenteId, table.periodo),
]);

export const presupuestos = pgTable("presupuestos", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  categoriaId: integer("categoria_id").notNull(),
  periodo: text("periodo").notNull(),
  monto: integer("monto").notNull(),
}, (table) => [
  uniqueIndex("idx_presupuesto_categoria_periodo").on(table.userId, table.categoriaId, table.periodo),
]);

export const deudas = pgTable("deudas", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  nombre: text("nombre").notNull(),
  montoOriginal: integer("monto_original").notNull(),
  saldoActual: integer("saldo_actual").notNull(),
  tasaValor: doublePrecision("tasa_valor").notNull(),
  tasaTipo: text("tasa_tipo", { enum: ["EA", "MV", "NAMV"] })
    .notNull()
    .default("EA"),
  cuotaMinima: integer("cuota_minima").notNull(),
  diaPago: integer("dia_pago").notNull().default(1),
  activa: boolean("activa").notNull().default(true),
});

export const pagosDeuda = pgTable("pagos_deuda", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  deudaId: integer("deuda_id").notNull(),
  fecha: text("fecha").notNull(),
  tipo: text("tipo", { enum: ["pago", "ajuste_aumento", "ajuste_disminucion"] }).notNull().default("pago"),
  monto: integer("monto").notNull(),
  esAbonoExtra: boolean("es_abono_extra")
    .notNull()
    .default(false),
  nota: text("nota"),
  movimientoId: integer("movimiento_id"),
}, (table) => [
  uniqueIndex("idx_pagos_deuda_movimiento").on(table.userId, table.movimientoId).where(isNotNull(table.movimientoId)),
]);

export const aportes = pgTable("aportes", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  periodo: text("periodo").notNull(),
  ibc: integer("ibc").notNull(),
  valorSalud: integer("valor_salud").notNull(),
  valorPension: integer("valor_pension").notNull(),
  valorArl: integer("valor_arl").notNull().default(0),
  total: integer("total").notNull(),
  estado: text("estado", { enum: ["pendiente", "pagado"] })
    .notNull()
    .default("pendiente"),
  fechaLimite: text("fecha_limite").notNull(),
  fechaPago: text("fecha_pago"),
  movimientoId: integer("movimiento_id"),
}, (table) => [uniqueIndex("idx_aporte_usuario_periodo").on(table.userId, table.periodo)]);

export const cuentasAhorro = pgTable("cuentas_ahorro", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  nombre: text("nombre").notNull(),
  entidad: text("entidad").notNull().default(""),
  tasaEa: doublePrecision("tasa_ea").notNull().default(0),
  saldo: integer("saldo").notNull().default(0),
  color: text("color").notNull().default("#8b5cf6"),
  tipo: text("tipo", { enum: ["liquidez", "emergencia", "meta", "otro"] }).notNull().default("liquidez"),
  metaMonto: integer("meta_monto").notNull().default(0),
  categoriaPresupuestoId: integer("categoria_presupuesto_id"),
  disponibilidadDias: integer("disponibilidad_dias").notNull().default(0),
  activa: boolean("activa").notNull().default(true),
});

export const movimientosAhorro = pgTable("movimientos_ahorro", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  cuentaId: integer("cuenta_id").notNull(),
  fecha: text("fecha").notNull(),
  tipo: text("tipo", { enum: ["deposito", "retiro", "rendimiento", "transferencia_entrada", "transferencia_salida", "ajuste_entrada", "ajuste_salida"] }).notNull(),
  monto: integer("monto").notNull(),
  nota: text("nota"),
  movimientoId: integer("movimiento_id"),
}, (table) => [
  uniqueIndex("idx_movimientos_ahorro_movimiento").on(table.userId, table.movimientoId).where(isNotNull(table.movimientoId)),
]);

export const facturas = pgTable("facturas", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  nombre: text("nombre").notNull(),
  categoriaId: integer("categoria_id"),
  // 1 = mensual, 2 = bimestral, 3 = trimestral, etc.
  frecuenciaMeses: integer("frecuencia_meses").notNull().default(1),
  // Mes ancla ("YYYY-MM") que sí factura; define el ciclo junto con frecuenciaMeses
  mesReferencia: text("mes_referencia").notNull(),
  diaVencimiento: integer("dia_vencimiento").notNull().default(10),
  montoEstimado: integer("monto_estimado").notNull().default(0),
  compartida: boolean("compartida").notNull().default(false),
  // % del total que le corresponde a él cuando la factura es compartida
  pctMiParte: doublePrecision("pct_mi_parte").notNull().default(100),
  activa: boolean("activa").notNull().default(true),
});

export const facturaPagos = pgTable("factura_pagos", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  facturaId: integer("factura_id").notNull(),
  periodo: text("periodo").notNull(),
  montoTotal: integer("monto_total").notNull(),
  montoMiParte: integer("monto_mi_parte").notNull(),
  estado: text("estado", { enum: ["pendiente", "pagado"] })
    .notNull()
    .default("pendiente"),
  fechaVencimiento: text("fecha_vencimiento").notNull(),
  fechaPago: text("fecha_pago"),
  movimientoId: integer("movimiento_id"),
}, (table) => [
  uniqueIndex("idx_factura_pago_periodo").on(table.userId, table.facturaId, table.periodo),
]);

export const comprasUsd = pgTable("compras_usd", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  fecha: text("fecha").notNull(),
  cantidadUsd: doublePrecision("cantidad_usd").notNull(),
  // TRM (COP por USD) vigente el día de la compra
  trmCompra: doublePrecision("trm_compra").notNull(),
  nota: text("nota"),
  movimientoId: integer("movimiento_id"),
}, (table) => [
  uniqueIndex("idx_compras_usd_movimiento").on(table.userId, table.movimientoId).where(isNotNull(table.movimientoId)),
]);

export const acciones = pgTable("acciones", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  ticker: text("ticker").notNull(),
  nombre: text("nombre").notNull().default(""),
  activa: boolean("activa").notNull().default(true),
}, (table) => [uniqueIndex("idx_accion_usuario_ticker").on(table.userId, table.ticker)]);

export const comprasAccion = pgTable("compras_accion", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id"),
  accionId: integer("accion_id").notNull(),
  fecha: text("fecha").notNull(),
  cantidad: doublePrecision("cantidad").notNull(),
  // Precio por acción en la moneda nativa del ticker (usualmente USD)
  precioCompra: doublePrecision("precio_compra").notNull(),
  nota: text("nota"),
});

export type ConfigLegal = typeof configLegal.$inferSelect;
export type Perfil = typeof perfil.$inferSelect;
export type FuenteIngreso = typeof fuentesIngreso.$inferSelect;
export type Categoria = typeof categorias.$inferSelect;
export type Movimiento = typeof movimientos.$inferSelect;
export type ComponenteIngreso = typeof componentesIngreso.$inferSelect;
export type GastoRecurrente = typeof gastosRecurrentes.$inferSelect;
export type PagoGastoRecurrente = typeof pagosGastoRecurrente.$inferSelect;
export type Presupuesto = typeof presupuestos.$inferSelect;
export type Deuda = typeof deudas.$inferSelect;
export type PagoDeuda = typeof pagosDeuda.$inferSelect;
export type Aporte = typeof aportes.$inferSelect;
export type CuentaAhorro = typeof cuentasAhorro.$inferSelect;
export type MovimientoAhorro = typeof movimientosAhorro.$inferSelect;
export type Factura = typeof facturas.$inferSelect;
export type FacturaPago = typeof facturaPagos.$inferSelect;
export type CompraUsd = typeof comprasUsd.$inferSelect;
export type Accion = typeof acciones.$inferSelect;
export type CompraAccion = typeof comprasAccion.$inferSelect;
