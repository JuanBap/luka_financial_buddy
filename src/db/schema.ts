import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const configLegal = sqliteTable("config_legal", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  anio: integer("anio").notNull().unique(),
  smmlv: integer("smmlv").notNull(),
  auxTransporte: integer("aux_transporte").notNull(),
  pctSaludEmp: real("pct_salud_emp").notNull(),
  pctPensionEmp: real("pct_pension_emp").notNull(),
  pctSaludInd: real("pct_salud_ind").notNull(),
  pctPensionInd: real("pct_pension_ind").notNull(),
  pctIbc: real("pct_ibc").notNull(),
  pctArl: real("pct_arl").notNull(),
});

export const perfil = sqliteTable("perfil", {
  id: integer("id").primaryKey({ autoIncrement: true }),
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

export const fuentesIngreso = sqliteTable("fuentes_ingreso", {
  id: integer("id").primaryKey({ autoIncrement: true }),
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
  pctPrestacional: real("pct_prestacional").notNull().default(1),
  financiaMesSiguiente: integer("financia_mes_siguiente", { mode: "boolean" })
    .notNull()
    .default(false),
  incluyeEnIbc: integer("incluye_en_ibc", { mode: "boolean" })
    .notNull()
    .default(false),
  recurrente: integer("recurrente", { mode: "boolean" }).notNull().default(true),
  prorratearPrimerMes: integer("prorratear_primer_mes", { mode: "boolean" })
    .notNull()
    .default(true),
  fechaFin: text("fecha_fin"),
  diaPago: integer("dia_pago").notNull().default(31),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
  fechaInicio: text("fecha_inicio").notNull(),
});

export const categorias = sqliteTable("categorias", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nombre: text("nombre").notNull(),
  padreId: integer("padre_id"),
  color: text("color").notNull().default("#64748b"),
  icono: text("icono").notNull().default("circle"),
  grupoMacro: text("grupo_macro").notNull().default("gusto"),
});

export const gruposPresupuesto = sqliteTable("grupos_presupuesto", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clave: text("clave").notNull().unique(),
  nombre: text("nombre").notNull(),
  color: text("color").notNull(),
  orden: integer("orden").notNull().default(0),
});

export const movimientos = sqliteTable("movimientos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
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
  esAhorro: integer("es_ahorro", { mode: "boolean" }).notNull().default(false),
  esTransferencia: integer("es_transferencia", { mode: "boolean" }).notNull().default(false),
  cuentaAhorroId: integer("cuenta_ahorro_id"),
  nota: text("nota"),
});

export const componentesIngreso = sqliteTable("componentes_ingreso", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  movimientoId: integer("movimiento_id").notNull(),
  tipo: text("tipo", { enum: ["salario", "bono", "prima", "otro"] }).notNull(),
  nombre: text("nombre").notNull(),
  monto: integer("monto").notNull(),
  generaPrestaciones: integer("genera_prestaciones", { mode: "boolean" })
    .notNull()
    .default(false),
});

export const gastosRecurrentes = sqliteTable("gastos_recurrentes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  titulo: text("titulo").notNull(),
  monto: integer("monto").notNull(),
  categoriaId: integer("categoria_id"),
  frecuenciaMeses: integer("frecuencia_meses").notNull().default(1),
  diaCobro: integer("dia_cobro").notNull().default(1),
  fechaInicio: text("fecha_inicio").notNull(),
  nota: text("nota"),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
});

export const pagosGastoRecurrente = sqliteTable("pagos_gasto_recurrente", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  gastoRecurrenteId: integer("gasto_recurrente_id").notNull(),
  periodo: text("periodo").notNull(),
  estado: text("estado", { enum: ["pendiente", "pagado"] }).notNull().default("pendiente"),
  fechaPago: text("fecha_pago"),
  movimientoId: integer("movimiento_id"),
});

export const presupuestos = sqliteTable("presupuestos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoriaId: integer("categoria_id").notNull(),
  periodo: text("periodo").notNull(),
  monto: integer("monto").notNull(),
});

export const deudas = sqliteTable("deudas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nombre: text("nombre").notNull(),
  montoOriginal: integer("monto_original").notNull(),
  saldoActual: integer("saldo_actual").notNull(),
  tasaValor: real("tasa_valor").notNull(),
  tasaTipo: text("tasa_tipo", { enum: ["EA", "MV", "NAMV"] })
    .notNull()
    .default("EA"),
  cuotaMinima: integer("cuota_minima").notNull(),
  diaPago: integer("dia_pago").notNull().default(1),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
});

export const pagosDeuda = sqliteTable("pagos_deuda", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  deudaId: integer("deuda_id").notNull(),
  fecha: text("fecha").notNull(),
  tipo: text("tipo", { enum: ["pago", "ajuste_aumento", "ajuste_disminucion"] }).notNull().default("pago"),
  monto: integer("monto").notNull(),
  esAbonoExtra: integer("es_abono_extra", { mode: "boolean" })
    .notNull()
    .default(false),
  nota: text("nota"),
  movimientoId: integer("movimiento_id"),
});

export const aportes = sqliteTable("aportes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  periodo: text("periodo").notNull().unique(),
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
});

export const cuentasAhorro = sqliteTable("cuentas_ahorro", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nombre: text("nombre").notNull(),
  entidad: text("entidad").notNull().default(""),
  tasaEa: real("tasa_ea").notNull().default(0),
  saldo: integer("saldo").notNull().default(0),
  color: text("color").notNull().default("#8b5cf6"),
  tipo: text("tipo", { enum: ["liquidez", "emergencia", "meta", "otro"] }).notNull().default("liquidez"),
  metaMonto: integer("meta_monto").notNull().default(0),
  categoriaPresupuestoId: integer("categoria_presupuesto_id"),
  disponibilidadDias: integer("disponibilidad_dias").notNull().default(0),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
});

export const movimientosAhorro = sqliteTable("movimientos_ahorro", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cuentaId: integer("cuenta_id").notNull(),
  fecha: text("fecha").notNull(),
  tipo: text("tipo", { enum: ["deposito", "retiro", "rendimiento", "transferencia_entrada", "transferencia_salida", "ajuste_entrada", "ajuste_salida"] }).notNull(),
  monto: integer("monto").notNull(),
  nota: text("nota"),
  movimientoId: integer("movimiento_id"),
});

export const facturas = sqliteTable("facturas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nombre: text("nombre").notNull(),
  categoriaId: integer("categoria_id"),
  // 1 = mensual, 2 = bimestral, 3 = trimestral, etc.
  frecuenciaMeses: integer("frecuencia_meses").notNull().default(1),
  // Mes ancla ("YYYY-MM") que sí factura; define el ciclo junto con frecuenciaMeses
  mesReferencia: text("mes_referencia").notNull(),
  diaVencimiento: integer("dia_vencimiento").notNull().default(10),
  montoEstimado: integer("monto_estimado").notNull().default(0),
  compartida: integer("compartida", { mode: "boolean" }).notNull().default(false),
  // % del total que le corresponde a él cuando la factura es compartida
  pctMiParte: real("pct_mi_parte").notNull().default(100),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
});

export const facturaPagos = sqliteTable("factura_pagos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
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
});

export const comprasUsd = sqliteTable("compras_usd", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  fecha: text("fecha").notNull(),
  cantidadUsd: real("cantidad_usd").notNull(),
  // TRM (COP por USD) vigente el día de la compra
  trmCompra: real("trm_compra").notNull(),
  nota: text("nota"),
  movimientoId: integer("movimiento_id"),
});

export const acciones = sqliteTable("acciones", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  ticker: text("ticker").notNull(),
  nombre: text("nombre").notNull().default(""),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
});

export const comprasAccion = sqliteTable("compras_accion", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accionId: integer("accion_id").notNull(),
  fecha: text("fecha").notNull(),
  cantidad: real("cantidad").notNull(),
  // Precio por acción en la moneda nativa del ticker (usualmente USD)
  precioCompra: real("precio_compra").notNull(),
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
