import { db } from "./index";
import * as schema from "./schema";
import { sql } from "drizzle-orm";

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
    icono TEXT NOT NULL DEFAULT 'circle'
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS movimientos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha TEXT NOT NULL,
    tipo TEXT NOT NULL,
    monto INTEGER NOT NULL,
    categoria_id INTEGER,
    fuente_ingreso_id INTEGER,
    periodo_ingreso TEXT,
    periodo_presupuesto TEXT,
    nota TEXT
  )`);

  const columnasMovimientos = db.all(sql`PRAGMA table_info(movimientos)`) as { name: string }[];
  if (!columnasMovimientos.some((c) => c.name === "periodo_ingreso")) {
    db.run(sql`ALTER TABLE movimientos ADD COLUMN periodo_ingreso TEXT`);
  }
  if (!columnasMovimientos.some((c) => c.name === "periodo_presupuesto")) {
    db.run(sql`ALTER TABLE movimientos ADD COLUMN periodo_presupuesto TEXT`);
  }

  db.run(sql`CREATE TABLE IF NOT EXISTS componentes_ingreso (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    movimiento_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    nombre TEXT NOT NULL,
    monto INTEGER NOT NULL,
    genera_prestaciones INTEGER NOT NULL DEFAULT 0
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS presupuestos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    categoria_id INTEGER NOT NULL,
    periodo TEXT NOT NULL,
    monto INTEGER NOT NULL
  )`);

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
    monto INTEGER NOT NULL,
    es_abono_extra INTEGER NOT NULL DEFAULT 0
  )`);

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
    activa INTEGER NOT NULL DEFAULT 1
  )`);

  db.run(sql`CREATE TABLE IF NOT EXISTS movimientos_ahorro (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cuenta_id INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    tipo TEXT NOT NULL,
    monto INTEGER NOT NULL,
    nota TEXT
  )`);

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
    nota TEXT
  )`);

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
      { nombre: "Vivienda", color: "#3b82f6", icono: "home" },
      { nombre: "Alimentación", color: "#22c55e", icono: "utensils" },
      { nombre: "Transporte", color: "#f59e0b", icono: "car" },
      { nombre: "Salud", color: "#ef4444", icono: "heart" },
      { nombre: "Educación", color: "#8b5cf6", icono: "book-open" },
      { nombre: "Entretenimiento", color: "#ec4899", icono: "tv" },
      { nombre: "Ropa", color: "#14b8a6", icono: "shopping-bag" },
      { nombre: "Aportes", color: "#6366f1", icono: "shield" },
      { nombre: "Deudas", color: "#f97316", icono: "credit-card" },
      { nombre: "Otros", color: "#64748b", icono: "more-horizontal" },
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
}
