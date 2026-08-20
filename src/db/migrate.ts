/**
 * Compatibility hook kept while server actions are migrated from the former
 * local SQLite bootstrap. PostgreSQL migrations are now applied by Drizzle
 * (`npm run db:migrate`) before the app starts or during a Vercel build.
 */
export async function ensureDb() {
  return Promise.resolve();
}
