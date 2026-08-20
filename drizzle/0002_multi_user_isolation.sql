CREATE TABLE "user_workspaces" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "acciones" DROP CONSTRAINT "acciones_ticker_unique";--> statement-breakpoint
ALTER TABLE "aportes" DROP CONSTRAINT "aportes_periodo_unique";--> statement-breakpoint
ALTER TABLE "config_legal" DROP CONSTRAINT "config_legal_anio_unique";--> statement-breakpoint
ALTER TABLE "grupos_presupuesto" DROP CONSTRAINT "grupos_presupuesto_clave_unique";--> statement-breakpoint
DROP INDEX "idx_compras_usd_movimiento";--> statement-breakpoint
DROP INDEX "idx_factura_pago_periodo";--> statement-breakpoint
DROP INDEX "idx_movimientos_ahorro_movimiento";--> statement-breakpoint
DROP INDEX "idx_pagos_deuda_movimiento";--> statement-breakpoint
DROP INDEX "idx_pago_gasto_recurrente_periodo";--> statement-breakpoint
DROP INDEX "idx_presupuesto_categoria_periodo";--> statement-breakpoint
ALTER TABLE "acciones" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "aportes" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "categorias" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "componentes_ingreso" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "compras_accion" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "compras_usd" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "config_legal" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_ahorro" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "deudas" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "factura_pagos" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "facturas" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "fuentes_ingreso" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "gastos_recurrentes" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "grupos_presupuesto" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "movimientos" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "movimientos_ahorro" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "pagos_deuda" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "pagos_gasto_recurrente" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "perfil" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "presupuestos" ADD COLUMN "user_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_accion_usuario_ticker" ON "acciones" USING btree ("user_id","ticker");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_aporte_usuario_periodo" ON "aportes" USING btree ("user_id","periodo");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_config_legal_usuario_anio" ON "config_legal" USING btree ("user_id","anio");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_grupo_usuario_clave" ON "grupos_presupuesto" USING btree ("user_id","clave");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_compras_usd_movimiento" ON "compras_usd" USING btree ("user_id","movimiento_id") WHERE "compras_usd"."movimiento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_factura_pago_periodo" ON "factura_pagos" USING btree ("user_id","factura_id","periodo");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_movimientos_ahorro_movimiento" ON "movimientos_ahorro" USING btree ("user_id","movimiento_id") WHERE "movimientos_ahorro"."movimiento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_pagos_deuda_movimiento" ON "pagos_deuda" USING btree ("user_id","movimiento_id") WHERE "pagos_deuda"."movimiento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_pago_gasto_recurrente_periodo" ON "pagos_gasto_recurrente" USING btree ("user_id","gasto_recurrente_id","periodo");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_presupuesto_categoria_periodo" ON "presupuestos" USING btree ("user_id","categoria_id","periodo");
--> statement-breakpoint
ALTER TABLE "user_workspaces" ADD CONSTRAINT "user_workspaces_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "acciones" ADD CONSTRAINT "acciones_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "aportes" ADD CONSTRAINT "aportes_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "categorias" ADD CONSTRAINT "categorias_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "componentes_ingreso" ADD CONSTRAINT "componentes_ingreso_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "compras_accion" ADD CONSTRAINT "compras_accion_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "compras_usd" ADD CONSTRAINT "compras_usd_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "config_legal" ADD CONSTRAINT "config_legal_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "cuentas_ahorro" ADD CONSTRAINT "cuentas_ahorro_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "deudas" ADD CONSTRAINT "deudas_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "factura_pagos" ADD CONSTRAINT "factura_pagos_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "facturas" ADD CONSTRAINT "facturas_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "fuentes_ingreso" ADD CONSTRAINT "fuentes_ingreso_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "gastos_recurrentes" ADD CONSTRAINT "gastos_recurrentes_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "grupos_presupuesto" ADD CONSTRAINT "grupos_presupuesto_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "movimientos_ahorro" ADD CONSTRAINT "movimientos_ahorro_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "pagos_deuda" ADD CONSTRAINT "pagos_deuda_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "pagos_gasto_recurrente" ADD CONSTRAINT "pagos_gasto_recurrente_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "perfil" ADD CONSTRAINT "perfil_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "presupuestos" ADD CONSTRAINT "presupuestos_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'user_workspaces', 'acciones', 'aportes', 'categorias',
    'componentes_ingreso', 'compras_accion', 'compras_usd', 'config_legal',
    'cuentas_ahorro', 'deudas', 'factura_pagos', 'facturas',
    'fuentes_ingreso', 'gastos_recurrentes', 'grupos_presupuesto',
    'movimientos', 'movimientos_ahorro', 'pagos_deuda',
    'pagos_gasto_recurrente', 'perfil', 'presupuestos'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY owner_access ON public.%I FOR ALL TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id)',
      table_name
    );
  END LOOP;
END $$;
