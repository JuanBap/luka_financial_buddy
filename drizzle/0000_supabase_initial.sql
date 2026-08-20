CREATE TABLE "acciones" (
	"id" serial PRIMARY KEY NOT NULL,
	"ticker" text NOT NULL,
	"nombre" text DEFAULT '' NOT NULL,
	"activa" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "aportes" (
	"id" serial PRIMARY KEY NOT NULL,
	"periodo" text NOT NULL,
	"ibc" integer NOT NULL,
	"valor_salud" integer NOT NULL,
	"valor_pension" integer NOT NULL,
	"valor_arl" integer DEFAULT 0 NOT NULL,
	"total" integer NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"fecha_limite" text NOT NULL,
	"fecha_pago" text,
	"movimiento_id" integer,
	CONSTRAINT "aportes_periodo_unique" UNIQUE("periodo")
);
--> statement-breakpoint
CREATE TABLE "categorias" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"padre_id" integer,
	"color" text DEFAULT '#64748b' NOT NULL,
	"icono" text DEFAULT 'circle' NOT NULL,
	"grupo_macro" text DEFAULT 'gusto' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "componentes_ingreso" (
	"id" serial PRIMARY KEY NOT NULL,
	"movimiento_id" integer NOT NULL,
	"tipo" text NOT NULL,
	"nombre" text NOT NULL,
	"monto" integer NOT NULL,
	"genera_prestaciones" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "compras_accion" (
	"id" serial PRIMARY KEY NOT NULL,
	"accion_id" integer NOT NULL,
	"fecha" text NOT NULL,
	"cantidad" double precision NOT NULL,
	"precio_compra" double precision NOT NULL,
	"nota" text
);
--> statement-breakpoint
CREATE TABLE "compras_usd" (
	"id" serial PRIMARY KEY NOT NULL,
	"fecha" text NOT NULL,
	"cantidad_usd" double precision NOT NULL,
	"trm_compra" double precision NOT NULL,
	"nota" text,
	"movimiento_id" integer
);
--> statement-breakpoint
CREATE TABLE "config_legal" (
	"id" serial PRIMARY KEY NOT NULL,
	"anio" integer NOT NULL,
	"smmlv" integer NOT NULL,
	"aux_transporte" integer NOT NULL,
	"pct_salud_emp" double precision NOT NULL,
	"pct_pension_emp" double precision NOT NULL,
	"pct_salud_ind" double precision NOT NULL,
	"pct_pension_ind" double precision NOT NULL,
	"pct_ibc" double precision NOT NULL,
	"pct_arl" double precision NOT NULL,
	CONSTRAINT "config_legal_anio_unique" UNIQUE("anio")
);
--> statement-breakpoint
CREATE TABLE "cuentas_ahorro" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"entidad" text DEFAULT '' NOT NULL,
	"tasa_ea" double precision DEFAULT 0 NOT NULL,
	"saldo" integer DEFAULT 0 NOT NULL,
	"color" text DEFAULT '#8b5cf6' NOT NULL,
	"tipo" text DEFAULT 'liquidez' NOT NULL,
	"meta_monto" integer DEFAULT 0 NOT NULL,
	"categoria_presupuesto_id" integer,
	"disponibilidad_dias" integer DEFAULT 0 NOT NULL,
	"activa" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deudas" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"monto_original" integer NOT NULL,
	"saldo_actual" integer NOT NULL,
	"tasa_valor" double precision NOT NULL,
	"tasa_tipo" text DEFAULT 'EA' NOT NULL,
	"cuota_minima" integer NOT NULL,
	"dia_pago" integer DEFAULT 1 NOT NULL,
	"activa" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "factura_pagos" (
	"id" serial PRIMARY KEY NOT NULL,
	"factura_id" integer NOT NULL,
	"periodo" text NOT NULL,
	"monto_total" integer NOT NULL,
	"monto_mi_parte" integer NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"fecha_vencimiento" text NOT NULL,
	"fecha_pago" text,
	"movimiento_id" integer
);
--> statement-breakpoint
CREATE TABLE "facturas" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"categoria_id" integer,
	"frecuencia_meses" integer DEFAULT 1 NOT NULL,
	"mes_referencia" text NOT NULL,
	"dia_vencimiento" integer DEFAULT 10 NOT NULL,
	"monto_estimado" integer DEFAULT 0 NOT NULL,
	"compartida" boolean DEFAULT false NOT NULL,
	"pct_mi_parte" double precision DEFAULT 100 NOT NULL,
	"activa" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fuentes_ingreso" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"tipo" text NOT NULL,
	"contrato_tipo" text DEFAULT 'otro' NOT NULL,
	"contrato_otro" text,
	"monto_mensual" integer NOT NULL,
	"monto_bruto_mensual" integer DEFAULT 0 NOT NULL,
	"monto_salarial_neto" integer DEFAULT 0 NOT NULL,
	"monto_bono_neto" integer DEFAULT 0 NOT NULL,
	"pct_prestacional" double precision DEFAULT 1 NOT NULL,
	"financia_mes_siguiente" boolean DEFAULT false NOT NULL,
	"incluye_en_ibc" boolean DEFAULT false NOT NULL,
	"recurrente" boolean DEFAULT true NOT NULL,
	"prorratear_primer_mes" boolean DEFAULT true NOT NULL,
	"fecha_fin" text,
	"dia_pago" integer DEFAULT 31 NOT NULL,
	"activa" boolean DEFAULT true NOT NULL,
	"fecha_inicio" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gastos_recurrentes" (
	"id" serial PRIMARY KEY NOT NULL,
	"titulo" text NOT NULL,
	"monto" integer NOT NULL,
	"categoria_id" integer,
	"frecuencia_meses" integer DEFAULT 1 NOT NULL,
	"dia_cobro" integer DEFAULT 1 NOT NULL,
	"fecha_inicio" text NOT NULL,
	"nota" text,
	"activa" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "grupos_presupuesto" (
	"id" serial PRIMARY KEY NOT NULL,
	"clave" text NOT NULL,
	"nombre" text NOT NULL,
	"color" text NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "grupos_presupuesto_clave_unique" UNIQUE("clave")
);
--> statement-breakpoint
CREATE TABLE "movimientos" (
	"id" serial PRIMARY KEY NOT NULL,
	"fecha" text NOT NULL,
	"tipo" text NOT NULL,
	"monto" integer NOT NULL,
	"categoria_id" integer,
	"fuente_ingreso_id" integer,
	"periodo_ingreso" text,
	"periodo_presupuesto" text,
	"titulo" text,
	"es_ahorro" boolean DEFAULT false NOT NULL,
	"es_transferencia" boolean DEFAULT false NOT NULL,
	"cuenta_ahorro_id" integer,
	"nota" text
);
--> statement-breakpoint
CREATE TABLE "movimientos_ahorro" (
	"id" serial PRIMARY KEY NOT NULL,
	"cuenta_id" integer NOT NULL,
	"fecha" text NOT NULL,
	"tipo" text NOT NULL,
	"monto" integer NOT NULL,
	"nota" text,
	"movimiento_id" integer
);
--> statement-breakpoint
CREATE TABLE "pagos_deuda" (
	"id" serial PRIMARY KEY NOT NULL,
	"deuda_id" integer NOT NULL,
	"fecha" text NOT NULL,
	"tipo" text DEFAULT 'pago' NOT NULL,
	"monto" integer NOT NULL,
	"es_abono_extra" boolean DEFAULT false NOT NULL,
	"nota" text,
	"movimiento_id" integer
);
--> statement-breakpoint
CREATE TABLE "pagos_gasto_recurrente" (
	"id" serial PRIMARY KEY NOT NULL,
	"gasto_recurrente_id" integer NOT NULL,
	"periodo" text NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"fecha_pago" text,
	"movimiento_id" integer
);
--> statement-breakpoint
CREATE TABLE "perfil" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"esquema_aportes" text DEFAULT 'independiente' NOT NULL,
	"dia_limite_planilla" integer DEFAULT 10 NOT NULL,
	"nivel_riesgo_arl" integer DEFAULT 1 NOT NULL,
	"ingreso_neto_manual" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "presupuestos" (
	"id" serial PRIMARY KEY NOT NULL,
	"categoria_id" integer NOT NULL,
	"periodo" text NOT NULL,
	"monto" integer NOT NULL
);
--> statement-breakpoint
INSERT INTO "config_legal" ("anio", "smmlv", "aux_transporte", "pct_salud_emp", "pct_pension_emp", "pct_salud_ind", "pct_pension_ind", "pct_ibc", "pct_arl")
VALUES (2026, 1423500, 200000, 0.04, 0.04, 0.125, 0.16, 0.40, 0.00522)
ON CONFLICT ("anio") DO NOTHING;
--> statement-breakpoint
INSERT INTO "perfil" ("nombre", "esquema_aportes", "dia_limite_planilla", "nivel_riesgo_arl")
SELECT 'Mi perfil', 'empleado', 10, 1
WHERE NOT EXISTS (SELECT 1 FROM "perfil");
--> statement-breakpoint
INSERT INTO "grupos_presupuesto" ("clave", "nombre", "color", "orden") VALUES
  ('necesidad', 'Necesidades básicas', '#38bdf8', 1),
  ('gusto', 'Gustos', '#ec4899', 2),
  ('ahorro', 'Ahorro', '#10b981', 3)
ON CONFLICT ("clave") DO NOTHING;
--> statement-breakpoint
INSERT INTO "categorias" ("nombre", "padre_id", "color", "icono", "grupo_macro") VALUES
  ('Vivienda', NULL, '#3b82f6', 'home', 'necesidad'),
  ('Alimentación', NULL, '#22c55e', 'utensils', 'necesidad'),
  ('Transporte', NULL, '#f59e0b', 'car', 'necesidad'),
  ('Salud', NULL, '#ef4444', 'heart', 'necesidad'),
  ('Educación', NULL, '#8b5cf6', 'book-open', 'necesidad'),
  ('Entretenimiento', NULL, '#ec4899', 'tv', 'gusto'),
  ('Ropa', NULL, '#14b8a6', 'shopping-bag', 'gusto'),
  ('Tecnología', NULL, '#6366f1', 'laptop', 'gusto'),
  ('Ayudas', NULL, '#0ea5e9', 'hand-heart', 'gusto'),
  ('Deudas', NULL, '#f97316', 'credit-card', 'necesidad'),
  ('Otros', NULL, '#64748b', 'more-horizontal', 'gusto'),
  ('Liquidez', NULL, '#10b981', 'wallet', 'ahorro'),
  ('Inversión', NULL, '#8b5cf6', 'chart-no-axes-combined', 'ahorro');
--> statement-breakpoint
INSERT INTO "categorias" ("nombre", "padre_id", "color", "icono", "grupo_macro")
SELECT data.nombre, padre.id, data.color, data.icono, padre.grupo_macro
FROM (VALUES
  ('Arriendo', 'Vivienda', '#3b82f6', 'home'),
  ('Hipoteca', 'Vivienda', '#3b82f6', 'landmark'),
  ('Servicios públicos', 'Vivienda', '#3b82f6', 'zap'),
  ('Internet', 'Vivienda', '#3b82f6', 'wifi'),
  ('TV', 'Vivienda', '#3b82f6', 'tv'),
  ('Pospago móvil', 'Vivienda', '#3b82f6', 'smartphone'),
  ('Mercado', 'Alimentación', '#22c55e', 'shopping-cart'),
  ('Suplementos', 'Alimentación', '#22c55e', 'package-plus'),
  ('Gasolina', 'Transporte', '#f59e0b', 'fuel'),
  ('Transporte público', 'Transporte', '#f59e0b', 'bus'),
  ('Movilidad on-demand', 'Transporte', '#f59e0b', 'car-front'),
  ('Cita médica', 'Salud', '#ef4444', 'stethoscope'),
  ('Medicamentos', 'Salud', '#ef4444', 'pill'),
  ('Tratamientos', 'Salud', '#ef4444', 'heart-pulse'),
  ('Suscripciones', 'Entretenimiento', '#ec4899', 'play'),
  ('Salidas con amigos', 'Entretenimiento', '#ec4899', 'utensils'),
  ('Ropa interior', 'Ropa', '#14b8a6', 'shirt'),
  ('Zapatos', 'Ropa', '#14b8a6', 'footprints'),
  ('Hardware y periféricos', 'Tecnología', '#6366f1', 'monitor'),
  ('Software y apps', 'Tecnología', '#6366f1', 'app-window')
) AS data(nombre, padre_nombre, color, icono)
JOIN "categorias" padre ON padre.nombre = data.padre_nombre AND padre.padre_id IS NULL;
