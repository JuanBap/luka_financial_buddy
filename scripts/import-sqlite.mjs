import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import postgres from "postgres";

const databaseUrl = process.env.DATABASE_URL;
const sourcePath = process.env.SQLITE_PATH ?? "luka.db";
const replace = process.argv.includes("--replace");

if (!databaseUrl) throw new Error("Falta DATABASE_URL.");
if (!existsSync(sourcePath)) throw new Error(`No existe la base SQLite: ${sourcePath}`);
if (!replace) {
  throw new Error(
    "Este comando reemplaza los datos de negocio en Supabase. Confirma con: npm run db:import-sqlite -- --replace"
  );
}

const tables = [
  "user_workspaces", "config_legal", "perfil", "fuentes_ingreso", "categorias",
  "grupos_presupuesto", "movimientos", "componentes_ingreso",
  "gastos_recurrentes", "pagos_gasto_recurrente", "presupuestos",
  "deudas", "pagos_deuda", "aportes", "cuentas_ahorro",
  "movimientos_ahorro", "facturas", "factura_pagos", "compras_usd",
  "acciones", "compras_accion",
];

const booleanColumns = new Set([
  "fuentes_ingreso.financia_mes_siguiente", "fuentes_ingreso.incluye_en_ibc",
  "fuentes_ingreso.recurrente", "fuentes_ingreso.prorratear_primer_mes",
  "fuentes_ingreso.activa", "movimientos.es_ahorro",
  "movimientos.es_transferencia", "componentes_ingreso.genera_prestaciones",
  "gastos_recurrentes.activa", "deudas.activa", "pagos_deuda.es_abono_extra",
  "cuentas_ahorro.activa", "facturas.compartida", "facturas.activa",
  "acciones.activa",
]);

const sqlite = new DatabaseSync(sourcePath, { readOnly: true });
const pg = postgres(databaseUrl, { prepare: false, max: 1 });

try {
  await pg.begin(async (tx) => {
    for (const table of [...tables].reverse()) {
      await tx`TRUNCATE TABLE ${tx(table)} RESTART IDENTITY CASCADE`;
    }

    for (const table of tables) {
      const exists = sqlite.prepare(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?"
      ).get(table);
      if (!exists) continue;

      const rows = sqlite.prepare(`SELECT * FROM "${table}"`).all().map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([column, value]) => [
            column,
            booleanColumns.has(`${table}.${column}`) ? Boolean(value) : value,
          ])
        )
      );

      if (rows.length > 0) await tx`INSERT INTO ${tx(table)} ${tx(rows)}`;
      process.stdout.write(`${table}: ${rows.length} filas\n`);
    }

    for (const table of tables) {
      const hasId = sqlite.prepare(`PRAGMA table_info("${table}")`).all()
        .some((column) => column.name === "id");
      if (hasId) {
        await tx`SELECT setval(pg_get_serial_sequence(${table}, 'id'), COALESCE((SELECT MAX(id) FROM ${tx(table)}), 1), (SELECT COUNT(*) > 0 FROM ${tx(table)}))`;
      }
    }
  });
} finally {
  sqlite.close();
  await pg.end();
}

process.stdout.write("Importación terminada.\n");
