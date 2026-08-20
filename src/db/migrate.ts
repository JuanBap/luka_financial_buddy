import { db } from "./index";
import * as schema from "./schema";
import { eq, sql } from "drizzle-orm";

let ran = false;

export function ensureDb() {
  if (ran) return;
  ran = true;

  db.run(sql`CREATE TABLE IF NOT EXISTS config_legal (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    anio INTEGER NOT NULL UNIQUE,
    smmlv INTEGER NOT NULL,
    aux_transporte INTEGER NOT NULL,
    pct_salud_emp REAL NOT NULL,
    pct_pension_emp REAL NOT NULL,
    pct_salud_ind REAL NOT NULL,
    pct_pension_ind REAL NOT NULL,
    pct_ibc REAL NOT NULL,
    pct_arl REAL NOT NULL
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS perfil (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    esquema_aportes TEXT NOT NULL DEFAULT 'independiente',
    dia_limite_planilla INTEGER NOT NULL DEFAULT 10,
    nivel_riesgo_arl INTEGER NOT NULL DEFAULT 1,
    ingreso_neto_manual INTEGER NOT NULL DEFAULT 0
  )`);

  // Migración ligera para bases de datos creadas antes de este campo
  const columnasPerfil = db.all(sql`PRAGMA table_info(perfil)`) as { name: string }[];
  if (!columnasPerfil.some((c) => c.name === "ingreso_neto_manual")) {
    db.run(sql`ALTER TABLE perfil ADD COLUMN ingreso_neto_manual INTEGER NOT NULL DEFAULT 0`);
  }

  db.run(sql`CREATE TABLE IF NOT EXISTS fuentes_ingreso (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    tipo TEXT NOT NULL,
    contrato_tipo TEXT NOT NULL DEFAULT 'otro',
    contrato_otro TEXT,
    monto_mensual INTEGER NOT NULL,
    monto_bruto_mensual INTEGER NOT NULL DEFAULT 0,
    monto_salarial_neto INTEGER NOT NULL DEFAULT 0,
    monto_bono_neto INTEGER NOT NULL DEFAULT 0,
    pct_prestacional REAL NOT NULL DEFAULT 1,
    financia_mes_siguiente INTEGER NOT NULL DEFAULT 0,
    incluye_en_ibc INTEGER NOT NULL DEFAULT 0,
    recurrente INTEGER NOT NULL DEFAULT 1,
    prorratear_primer_mes INTEGER NOT NULL DEFAULT 1,
    fecha_fin TEXT,
    dia_pago INTEGER NOT NULL DEFAULT 31,
    activa INTEGER NOT NULL DEFAULT 1,
    fecha_inicio TEXT NOT NULL
  )`);

  // Campos introducidos cuando las fuentes pasaron a modelar reglas de ingreso
  // recurrente, no solo una cifra mensual.
  const columnasFuentes = db.all(sql`PRAGMA table_info(fuentes_ingreso)`) as { name: string }[];
  const agregarColumnaFuente = (nombre: string, definicion: ReturnType<typeof sql>) => {
    if (!columnasFuentes.some((c) => c.name === nombre)) db.run(definicion);
  };
  agregarColumnaFuente("contrato_tipo", sql`ALTER TABLE fuentes_ingreso ADD COLUMN contrato_tipo TEXT NOT NULL DEFAULT 'otro'`);
  agregarColumnaFuente("contrato_otro", sql`ALTER TABLE fuentes_ingreso ADD COLUMN contrato_otro TEXT`);
  agregarColumnaFuente("monto_bruto_mensual", sql`ALTER TABLE fuentes_ingreso ADD COLUMN monto_bruto_mensual INTEGER NOT NULL DEFAULT 0`);
  agregarColumnaFuente("monto_salarial_neto", sql`ALTER TABLE fuentes_ingreso ADD COLUMN monto_salarial_neto INTEGER NOT NULL DEFAULT 0`);
  agregarColumnaFuente("monto_bono_neto", sql`ALTER TABLE fuentes_ingreso ADD COLUMN monto_bono_neto INTEGER NOT NULL DEFAULT 0`);
  agregarColumnaFuente("pct_prestacional", sql`ALTER TABLE fuentes_ingreso ADD COLUMN pct_prestacional REAL NOT NULL DEFAULT 1`);
  agregarColumnaFuente("financia_mes_siguiente", sql`ALTER TABLE fuentes_ingreso ADD COLUMN financia_mes_siguiente INTEGER NOT NULL DEFAULT 0`);
  agregarColumnaFuente("recurrente", sql`ALTER TABLE fuentes_ingreso ADD COLUMN recurrente INTEGER NOT NULL DEFAULT 1`);
  agregarColumnaFuente("prorratear_primer_mes", sql`ALTER TABLE fuentes_ingreso ADD COLUMN prorratear_primer_mes INTEGER NOT NULL DEFAULT 1`);
  agregarColumnaFuente("fecha_fin", sql`ALTER TABLE fuentes_ingreso ADD COLUMN fecha_fin TEXT`);
  agregarColumnaFuente("dia_pago", sql`ALTER TABLE fuentes_ingreso ADD COLUMN dia_pago INTEGER NOT NULL DEFAULT 31`);

  db.run(sql`CREATE TABLE IF NOT EXISTS categorias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    padre_id INTEGER,
    color TEXT NOT NULL DEFAULT '#64748b',
    icono TEXT NOT NULL DEFAULT 'circle',
    grupo_macro TEXT NOT NULL DEFAULT 'gusto'
  )`);
  const columnasCategorias = db.all(sql`PRAGMA table_info(categorias)`) as { name: string }[];
  const necesitaMigrarGrupos = !columnasCategorias.some((c) => c.name === "grupo_macro");
  if (necesitaMigrarGrupos) {
    db.run(sql`ALTER TABLE categorias ADD COLUMN grupo_macro TEXT NOT NULL DEFAULT 'gusto'`);
    db.run(sql`UPDATE categorias SET grupo_macro = 'necesidad' WHERE padre_id IS NULL AND nombre IN ('Vivienda', 'Alimentación', 'Transporte', 'Salud', 'Educación')`);
    db.run(sql`UPDATE categorias SET grupo_macro = 'ahorro' WHERE padre_id IS NULL AND nombre IN ('Ahorro', 'Inversión')`);
  }

  db.run(sql`CREATE TABLE IF NOT EXISTS grupos_presupuesto (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    clave TEXT NOT NULL UNIQUE,
    nombre TEXT NOT NULL,
    color TEXT NOT NULL,
    orden INTEGER NOT NULL DEFAULT 0
  )`);
  db.run(sql`INSERT OR IGNORE INTO grupos_presupuesto (clave, nombre, color, orden) VALUES ('necesidad', 'Necesidades básicas', '#38bdf8', 1)`);
  db.run(sql`INSERT OR IGNORE INTO grupos_presupuesto (clave, nombre, color, orden) VALUES ('gusto', 'Gustos', '#ec4899', 2)`);
  db.run(sql`INSERT OR IGNORE INTO grupos_presupuesto (clave, nombre, color, orden) VALUES ('ahorro', 'Ahorro', '#10b981', 3)`);

  db.run(sql`CREATE TABLE IF NOT EXISTS movimientos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha TEXT NOT NULL,
    tipo TEXT NOT NULL,
    monto INTEGER NOT NULL,
    categoria_id INTEGER,
    fuente_ingreso_id INTEGER,
    periodo_ingreso TEXT,
    periodo_presupuesto TEXT,
    titulo TEXT,
    es_ahorro INTEGER NOT NULL DEFAULT 0,
    es_transferencia INTEGER NOT NULL DEFAULT 0,
    cuenta_ahorro_id INTEGER,
    nota TEXT
  )`);

  const columnasMovimientos = db.all(sql`PRAGMA table_info(movimientos)`) as { name: string }[];
  if (!columnasMovimientos.some((c) => c.name === "periodo_ingreso")) {
    db.run(sql`ALTER TABLE movimientos ADD COLUMN periodo_ingreso TEXT`);
  }
  if (!columnasMovimientos.some((c) => c.name === "periodo_presupuesto")) {
    db.run(sql`ALTER TABLE movimientos ADD COLUMN periodo_presupuesto TEXT`);
  }
  if (!columnasMovimientos.some((c) => c.name === "titulo")) {
    db.run(sql`ALTER TABLE movimientos ADD COLUMN titulo TEXT`);
  }
  if (!columnasMovimientos.some((c) => c.name === "es_ahorro")) {
    db.run(sql`ALTER TABLE movimientos ADD COLUMN es_ahorro INTEGER NOT NULL DEFAULT 0`);
  }
  if (!columnasMovimientos.some((c) => c.name === "es_transferencia")) {
    db.run(sql`ALTER TABLE movimientos ADD COLUMN es_transferencia INTEGER NOT NULL DEFAULT 0`);
  }
  if (!columnasMovimientos.some((c) => c.name === "cuenta_ahorro_id")) {
    db.run(sql`ALTER TABLE movimientos ADD COLUMN cuenta_ahorro_id INTEGER`);
  }

  db.run(sql`CREATE TABLE IF NOT EXISTS componentes_ingreso (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    movimiento_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    nombre TEXT NOT NULL,
    monto INTEGER NOT NULL,
    genera_prestaciones INTEGER NOT NULL DEFAULT 0
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS gastos_recurrentes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    monto INTEGER NOT NULL,
    categoria_id INTEGER,
    frecuencia_meses INTEGER NOT NULL DEFAULT 1,
    dia_cobro INTEGER NOT NULL DEFAULT 1,
    fecha_inicio TEXT NOT NULL,
    nota TEXT,
    activa INTEGER NOT NULL DEFAULT 1
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS pagos_gasto_recurrente (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    gasto_recurrente_id INTEGER NOT NULL,
    periodo TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'pendiente',
    fecha_pago TEXT,
    movimiento_id INTEGER
  )`);
  db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_pago_gasto_recurrente_periodo ON pagos_gasto_recurrente(gasto_recurrente_id, periodo)`);

  db.run(sql`CREATE TABLE IF NOT EXISTS presupuestos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    categoria_id INTEGER NOT NULL,
    periodo TEXT NOT NULL,
    monto INTEGER NOT NULL
  )`);
  db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_presupuesto_categoria_periodo ON presupuestos(categoria_id, periodo)`);

  db.run(sql`CREATE TABLE IF NOT EXISTS deudas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    monto_original INTEGER NOT NULL,
    saldo_actual INTEGER NOT NULL,
    tasa_valor REAL NOT NULL,
    tasa_tipo TEXT NOT NULL DEFAULT 'EA',
    cuota_minima INTEGER NOT NULL,
    dia_pago INTEGER NOT NULL DEFAULT 1,
    activa INTEGER NOT NULL DEFAULT 1
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS pagos_deuda (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    deuda_id INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    tipo TEXT NOT NULL DEFAULT 'pago',
    monto INTEGER NOT NULL,
    es_abono_extra INTEGER NOT NULL DEFAULT 0,
    nota TEXT,
    movimiento_id INTEGER
  )`);
  const columnasPagosDeuda = db.all(sql`PRAGMA table_info(pagos_deuda)`) as { name: string }[];
  if (!columnasPagosDeuda.some((c) => c.name === "tipo")) db.run(sql`ALTER TABLE pagos_deuda ADD COLUMN tipo TEXT NOT NULL DEFAULT 'pago'`);
  if (!columnasPagosDeuda.some((c) => c.name === "nota")) db.run(sql`ALTER TABLE pagos_deuda ADD COLUMN nota TEXT`);
  if (!columnasPagosDeuda.some((c) => c.name === "movimiento_id")) db.run(sql`ALTER TABLE pagos_deuda ADD COLUMN movimiento_id INTEGER`);
  db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_pagos_deuda_movimiento ON pagos_deuda(movimiento_id) WHERE movimiento_id IS NOT NULL`);

  db.run(sql`CREATE TABLE IF NOT EXISTS aportes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    periodo TEXT NOT NULL UNIQUE,
    ibc INTEGER NOT NULL,
    valor_salud INTEGER NOT NULL,
    valor_pension INTEGER NOT NULL,
    valor_arl INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL,
    estado TEXT NOT NULL DEFAULT 'pendiente',
    fecha_limite TEXT NOT NULL,
    fecha_pago TEXT,
    movimiento_id INTEGER
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS cuentas_ahorro (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    entidad TEXT NOT NULL DEFAULT '',
    tasa_ea REAL NOT NULL DEFAULT 0,
    saldo INTEGER NOT NULL DEFAULT 0,
    color TEXT NOT NULL DEFAULT '#8b5cf6',
    tipo TEXT NOT NULL DEFAULT 'liquidez',
    meta_monto INTEGER NOT NULL DEFAULT 0,
    categoria_presupuesto_id INTEGER,
    disponibilidad_dias INTEGER NOT NULL DEFAULT 0,
    activa INTEGER NOT NULL DEFAULT 1
  )`);
  const columnasCuentasAhorro = db.all(sql`PRAGMA table_info(cuentas_ahorro)`) as { name: string }[];
  if (!columnasCuentasAhorro.some((c) => c.name === "tipo")) db.run(sql`ALTER TABLE cuentas_ahorro ADD COLUMN tipo TEXT NOT NULL DEFAULT 'liquidez'`);
  if (!columnasCuentasAhorro.some((c) => c.name === "meta_monto")) db.run(sql`ALTER TABLE cuentas_ahorro ADD COLUMN meta_monto INTEGER NOT NULL DEFAULT 0`);
  if (!columnasCuentasAhorro.some((c) => c.name === "categoria_presupuesto_id")) db.run(sql`ALTER TABLE cuentas_ahorro ADD COLUMN categoria_presupuesto_id INTEGER`);
  if (!columnasCuentasAhorro.some((c) => c.name === "disponibilidad_dias")) db.run(sql`ALTER TABLE cuentas_ahorro ADD COLUMN disponibilidad_dias INTEGER NOT NULL DEFAULT 0`);

  db.run(sql`CREATE TABLE IF NOT EXISTS movimientos_ahorro (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cuenta_id INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    tipo TEXT NOT NULL,
    monto INTEGER NOT NULL,
    nota TEXT,
    movimiento_id INTEGER
  )`);
  const columnasMovimientosAhorro = db.all(sql`PRAGMA table_info(movimientos_ahorro)`) as { name: string }[];
  if (!columnasMovimientosAhorro.some((c) => c.name === "movimiento_id")) db.run(sql`ALTER TABLE movimientos_ahorro ADD COLUMN movimiento_id INTEGER`);

  db.run(sql`CREATE TABLE IF NOT EXISTS facturas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    categoria_id INTEGER,
    frecuencia_meses INTEGER NOT NULL DEFAULT 1,
    mes_referencia TEXT NOT NULL,
    dia_vencimiento INTEGER NOT NULL DEFAULT 10,
    monto_estimado INTEGER NOT NULL DEFAULT 0,
    compartida INTEGER NOT NULL DEFAULT 0,
    pct_mi_parte REAL NOT NULL DEFAULT 100,
    activa INTEGER NOT NULL DEFAULT 1
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS factura_pagos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    factura_id INTEGER NOT NULL,
    periodo TEXT NOT NULL,
    monto_total INTEGER NOT NULL,
    monto_mi_parte INTEGER NOT NULL,
    estado TEXT NOT NULL DEFAULT 'pendiente',
    fecha_vencimiento TEXT NOT NULL,
    fecha_pago TEXT,
    movimiento_id INTEGER
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS compras_usd (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha TEXT NOT NULL,
    cantidad_usd REAL NOT NULL,
    trm_compra REAL NOT NULL,
    nota TEXT,
    movimiento_id INTEGER
  )`);
  const columnasComprasUsd = db.all(sql`PRAGMA table_info(compras_usd)`) as { name: string }[];
  if (!columnasComprasUsd.some((c) => c.name === "movimiento_id")) db.run(sql`ALTER TABLE compras_usd ADD COLUMN movimiento_id INTEGER`);

  db.run(sql`CREATE TABLE IF NOT EXISTS acciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticker TEXT NOT NULL,
    nombre TEXT NOT NULL DEFAULT '',
    activa INTEGER NOT NULL DEFAULT 1
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS compras_accion (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    accion_id INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    cantidad REAL NOT NULL,
    precio_compra REAL NOT NULL,
    nota TEXT
  )`);

  // Seed config legal if empty
  const existingConfig = db.select().from(schema.configLegal).all();
  if (existingConfig.length === 0) {
    db.insert(schema.configLegal).values({
      anio: 2026,
      smmlv: 1423500,
      auxTransporte: 200000,
      pctSaludEmp: 0.04,
      pctPensionEmp: 0.04,
      pctSaludInd: 0.125,
      pctPensionInd: 0.16,
      pctIbc: 0.40,
      pctArl: 0.00522,
    }).run();
  }

  // Seed perfil if empty
  const existingPerfil = db.select().from(schema.perfil).all();
  if (existingPerfil.length === 0) {
    db.insert(schema.perfil).values({
      nombre: "Mi perfil",
      esquemaAportes: "empleado",
      diaLimitePlanilla: 10,
      nivelRiesgoArl: 1,
    }).run();
  }

  // Seed default categories if empty
  const existingCats = db.select().from(schema.categorias).all();
  if (existingCats.length === 0) {
    const rootCats = [
      { nombre: "Vivienda", color: "#3b82f6", icono: "home", grupoMacro: "necesidad" },
      { nombre: "Alimentación", color: "#22c55e", icono: "utensils", grupoMacro: "necesidad" },
      { nombre: "Transporte", color: "#f59e0b", icono: "car", grupoMacro: "necesidad" },
      { nombre: "Salud", color: "#ef4444", icono: "heart", grupoMacro: "necesidad" },
      { nombre: "Educación", color: "#8b5cf6", icono: "book-open", grupoMacro: "necesidad" },
      { nombre: "Entretenimiento", color: "#ec4899", icono: "tv", grupoMacro: "gusto" },
      { nombre: "Ropa", color: "#14b8a6", icono: "shopping-bag", grupoMacro: "gusto" },
      { nombre: "Aportes", color: "#6366f1", icono: "shield", grupoMacro: "gusto" },
      { nombre: "Deudas", color: "#f97316", icono: "credit-card", grupoMacro: "gusto" },
      { nombre: "Otros", color: "#64748b", icono: "more-horizontal", grupoMacro: "gusto" },
    ] as const;

    for (const cat of rootCats) {
      db.insert(schema.categorias).values({ ...cat, padreId: null }).run();
    }

    const cats = db.select().from(schema.categorias).all();
    const getId = (nombre: string) => cats.find((c) => c.nombre === nombre)?.id;

    const subcats: Array<{ nombre: string; padre: string; color: string; icono: string }> = [
      { nombre: "Arriendo/Hipoteca", padre: "Vivienda", color: "#3b82f6", icono: "home" },
      { nombre: "Servicios públicos", padre: "Vivienda", color: "#3b82f6", icono: "zap" },
      { nombre: "Internet/TV", padre: "Vivienda", color: "#3b82f6", icono: "wifi" },
      { nombre: "Mercado", padre: "Alimentación", color: "#22c55e", icono: "shopping-cart" },
      { nombre: "Restaurantes", padre: "Alimentación", color: "#22c55e", icono: "utensils" },
      { nombre: "Gasolina", padre: "Transporte", color: "#f59e0b", icono: "fuel" },
      { nombre: "Transporte público", padre: "Transporte", color: "#f59e0b", icono: "bus" },
      { nombre: "Médico/Clínica", padre: "Salud", color: "#ef4444", icono: "stethoscope" },
      { nombre: "Medicamentos", padre: "Salud", color: "#ef4444", icono: "pill" },
    ];

    for (const sub of subcats) {
      const padreId = getId(sub.padre);
      if (padreId) {
        db.insert(schema.categorias).values({
          nombre: sub.nombre,
          padreId,
          color: sub.color,
          icono: sub.icono,
        }).run();
      }
    }
  }

  // Mantiene el catálogo inicial útil también para bases creadas antes de que
  // existiera la taxonomía detallada. No borra categorías ni movimientos.
  const asegurarRaiz = (nombre: string, color: string, icono: string, grupoMacro = "gusto") => {
    const existente = db.select().from(schema.categorias)
      .where(sql`${schema.categorias.nombre} = ${nombre} AND ${schema.categorias.padreId} IS NULL`).get();
    if (existente) return existente.id;
    return Number(db.insert(schema.categorias).values({ nombre, color, icono, padreId: null, grupoMacro }).run().lastInsertRowid);
  };
  const viviendaId = asegurarRaiz("Vivienda", "#3b82f6", "home", "necesidad");
  const alimentacionId = asegurarRaiz("Alimentación", "#22c55e", "utensils", "necesidad");
  const transporteId = asegurarRaiz("Transporte", "#f59e0b", "car", "necesidad");
  const saludId = asegurarRaiz("Salud", "#ef4444", "heart", "necesidad");
  const entretenimientoId = asegurarRaiz("Entretenimiento", "#ec4899", "tv");
  const ropaId = asegurarRaiz("Ropa", "#14b8a6", "shopping-bag");
  const tecnologiaId = asegurarRaiz("Tecnología", "#6366f1", "laptop");
  asegurarRaiz("Ayudas", "#0ea5e9", "hand-heart");

  const renombrarSubcategoria = (anterior: string, siguiente: string, padreId: number, nuevoPadreId = padreId) => {
    const categoria = db.select().from(schema.categorias).where(sql`${schema.categorias.nombre} = ${anterior} AND ${schema.categorias.padreId} = ${padreId}`).get();
    if (categoria) db.update(schema.categorias).set({ nombre: siguiente, padreId: nuevoPadreId }).where(eq(schema.categorias.id, categoria.id)).run();
  };
  renombrarSubcategoria("Arriendo/Hipoteca", "Arriendo", viviendaId);
  renombrarSubcategoria("Internet/TV", "Internet", viviendaId);
  renombrarSubcategoria("Médico/Clínica", "Cita médica", saludId);
  renombrarSubcategoria("Restaurantes", "Salidas con amigos", alimentacionId, entretenimientoId);

  const asegurarSubcategoria = (nombre: string, padreId: number, color: string, icono: string) => {
    const existente = db.select().from(schema.categorias).where(sql`${schema.categorias.nombre} = ${nombre} AND ${schema.categorias.padreId} = ${padreId}`).get();
    if (!existente) db.insert(schema.categorias).values({ nombre, padreId, color, icono }).run();
  };
  const subcategorias = [
    ["Arriendo", viviendaId, "#3b82f6", "home"], ["Hipoteca", viviendaId, "#3b82f6", "landmark"], ["Servicios públicos", viviendaId, "#3b82f6", "zap"], ["Internet", viviendaId, "#3b82f6", "wifi"], ["TV", viviendaId, "#3b82f6", "tv"], ["Pospago móvil", viviendaId, "#3b82f6", "smartphone"],
    ["Mercado", alimentacionId, "#22c55e", "shopping-cart"], ["Suplementos", alimentacionId, "#22c55e", "package-plus"],
    ["Gasolina", transporteId, "#f59e0b", "fuel"], ["Transporte público", transporteId, "#f59e0b", "bus"], ["Movilidad on-demand", transporteId, "#f59e0b", "car-front"],
    ["Cita médica", saludId, "#ef4444", "stethoscope"], ["Medicamentos", saludId, "#ef4444", "pill"], ["Tratamientos", saludId, "#ef4444", "heart-pulse"], ["Plan complementario de salud", saludId, "#ef4444", "shield-plus"],
    ["Suscripciones", entretenimientoId, "#ec4899", "play"], ["Salidas con amigos", entretenimientoId, "#ec4899", "utensils"],
    ["Ropa interior", ropaId, "#14b8a6", "shirt"], ["Ropa", ropaId, "#14b8a6", "shirt"], ["Zapatos", ropaId, "#14b8a6", "footprints"],
    ["Hardware y periféricos", tecnologiaId, "#6366f1", "monitor"], ["Software y apps", tecnologiaId, "#6366f1", "app-window"], ["Videojuegos", tecnologiaId, "#6366f1", "gamepad-2"], ["Reparaciones y soporte", tecnologiaId, "#6366f1", "wrench"], ["Cursos y herramientas digitales", tecnologiaId, "#6366f1", "graduation-cap"],
  ] as const;
  for (const [nombre, padreId, color, icono] of subcategorias) asegurarSubcategoria(nombre, padreId, color, icono);

  // La antigua categoría genérica "Ahorro" dejó de ser útil cuando el plan
  // se separó en Liquidez e Inversión. Solo se retira si está completamente
  // vacía para nunca borrar información diligenciada por el usuario.
  db.run(sql`DELETE FROM categorias
    WHERE nombre = 'Ahorro' AND padre_id IS NULL AND grupo_macro = 'ahorro'
      AND NOT EXISTS (SELECT 1 FROM categorias hijas WHERE hijas.padre_id = categorias.id)
      AND NOT EXISTS (SELECT 1 FROM presupuestos WHERE presupuestos.categoria_id = categorias.id)
      AND NOT EXISTS (SELECT 1 FROM movimientos WHERE movimientos.categoria_id = categorias.id)`);

  // Enriquece las cuentas históricas sin cambiar sus saldos. La categoría
  // vinculada permite clasificar aportes desde el presupuesto sin pedirle al
  // usuario que entienda la estructura interna de categorías.
  const liquidez = db.select().from(schema.categorias)
    .where(sql`${schema.categorias.nombre} = 'Liquidez' AND ${schema.categorias.grupoMacro} = 'ahorro'`).get();
  db.run(sql`UPDATE cuentas_ahorro
    SET tipo = 'emergencia', meta_monto = CASE WHEN meta_monto = 0 THEN 3000000 ELSE meta_monto END
    WHERE lower(nombre) LIKE '%emergen%'`);
  if (liquidez) {
    db.run(sql`UPDATE cuentas_ahorro
      SET categoria_presupuesto_id = ${liquidez.id}
      WHERE categoria_presupuesto_id IS NULL AND tipo IN ('liquidez', 'emergencia')`);
  }

  // Bases antiguas podían editar el saldo directamente, por lo que el libro
  // de movimientos no siempre coincide. Registramos una sola conciliación
  // trazable por la diferencia y preservamos el saldo que ya veía el usuario.
  const cuentasPorConciliar = db.all(sql`
    SELECT c.id, c.saldo,
      coalesce(sum(CASE
        WHEN ma.tipo IN ('deposito', 'rendimiento', 'transferencia_entrada', 'ajuste_entrada') THEN ma.monto
        WHEN ma.tipo IN ('retiro', 'transferencia_salida', 'ajuste_salida') THEN -ma.monto
        ELSE 0
      END), 0) AS saldo_movimientos
    FROM cuentas_ahorro c
    LEFT JOIN movimientos_ahorro ma ON ma.cuenta_id = c.id
    GROUP BY c.id, c.saldo
  `) as { id: number; saldo: number; saldo_movimientos: number }[];
  for (const cuenta of cuentasPorConciliar) {
    const diferencia = cuenta.saldo - cuenta.saldo_movimientos;
    if (diferencia === 0) continue;
    db.run(sql`INSERT INTO movimientos_ahorro (cuenta_id, fecha, tipo, monto, nota)
      VALUES (${cuenta.id}, date('now', 'localtime'), ${diferencia > 0 ? "ajuste_entrada" : "ajuste_salida"}, ${Math.abs(diferencia)}, 'Ajuste de conciliación del saldo histórico')`);
  }

  // Conserva saldos históricos de deuda y explica cualquier diferencia entre
  // el monto original, los pagos registrados y el saldo que ya veía el usuario.
  const deudasPorConciliar = db.all(sql`
    SELECT d.id, d.monto_original, d.saldo_actual,
      coalesce(sum(CASE
        WHEN pd.tipo IN ('pago', 'ajuste_disminucion') THEN pd.monto
        WHEN pd.tipo = 'ajuste_aumento' THEN -pd.monto
        ELSE 0
      END), 0) AS reduccion_registrada
    FROM deudas d
    LEFT JOIN pagos_deuda pd ON pd.deuda_id = d.id
    GROUP BY d.id, d.monto_original, d.saldo_actual
  `) as { id: number; monto_original: number; saldo_actual: number; reduccion_registrada: number }[];
  for (const deuda of deudasPorConciliar) {
    const saldoSegunMovimientos = deuda.monto_original - deuda.reduccion_registrada;
    const diferencia = deuda.saldo_actual - saldoSegunMovimientos;
    if (diferencia === 0) continue;
    db.run(sql`INSERT INTO pagos_deuda (deuda_id, fecha, tipo, monto, es_abono_extra, nota)
      VALUES (${deuda.id}, date('now', '-5 hours'), ${diferencia > 0 ? "ajuste_aumento" : "ajuste_disminucion"}, ${Math.abs(diferencia)}, 0, 'Ajuste de conciliación del saldo histórico')`);
  }
}
