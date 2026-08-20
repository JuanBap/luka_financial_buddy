import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("Falta DATABASE_URL. Usa la cadena del pooler de Supabase (puerto 6543).");
}

const configuredPoolSize = Number(process.env.DATABASE_POOL_MAX ?? 3);
const poolSize = Number.isInteger(configuredPoolSize)
  ? Math.min(5, Math.max(1, configuredPoolSize))
  : 3;

const client = postgres(connectionString, {
  prepare: false,
  // Transaction poolers are designed for short-lived serverless queries. A
  // small pool lets the Promise.all calls in each screen run concurrently
  // without creating an unbounded number of connections per function.
  max: poolSize,
  idle_timeout: 20,
  connect_timeout: 10,
});

export const db = drizzle(client, { schema });
export type DB = typeof db;
