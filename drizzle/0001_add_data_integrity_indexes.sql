CREATE UNIQUE INDEX "idx_compras_usd_movimiento" ON "compras_usd" USING btree ("movimiento_id") WHERE "compras_usd"."movimiento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_factura_pago_periodo" ON "factura_pagos" USING btree ("factura_id","periodo");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_movimientos_ahorro_movimiento" ON "movimientos_ahorro" USING btree ("movimiento_id") WHERE "movimientos_ahorro"."movimiento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_pagos_deuda_movimiento" ON "pagos_deuda" USING btree ("movimiento_id") WHERE "pagos_deuda"."movimiento_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_pago_gasto_recurrente_periodo" ON "pagos_gasto_recurrente" USING btree ("gasto_recurrente_id","periodo");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_presupuesto_categoria_periodo" ON "presupuestos" USING btree ("categoria_id","periodo");--> statement-breakpoint
ALTER TABLE "acciones" ADD CONSTRAINT "acciones_ticker_unique" UNIQUE("ticker");