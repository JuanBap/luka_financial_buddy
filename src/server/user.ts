import "server-only";

import { cache } from "react";
import { eq, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { createClient } from "@/lib/supabase/server";

const ownedTables = [
  schema.configLegal, schema.perfil, schema.fuentesIngreso, schema.categorias,
  schema.gruposPresupuesto, schema.movimientos, schema.componentesIngreso,
  schema.gastosRecurrentes, schema.pagosGastoRecurrente, schema.presupuestos,
  schema.deudas, schema.pagosDeuda, schema.aportes, schema.cuentasAhorro,
  schema.movimientosAhorro, schema.facturas, schema.facturaPagos,
  schema.comprasUsd, schema.acciones, schema.comprasAccion,
] as const;

async function crearWorkspace(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], userId: string) {
  await tx.insert(schema.configLegal).values({
    userId, anio: 2026, smmlv: 1423500, auxTransporte: 200000,
    pctSaludEmp: 0.04, pctPensionEmp: 0.04, pctSaludInd: 0.125,
    pctPensionInd: 0.16, pctIbc: 0.40, pctArl: 0.00522,
  });
  await tx.insert(schema.perfil).values({
    userId, nombre: "Mi perfil", esquemaAportes: "empleado",
    diaLimitePlanilla: 10, nivelRiesgoArl: 1,
  });
  await tx.insert(schema.gruposPresupuesto).values([
    { userId, clave: "necesidad", nombre: "Necesidades básicas", color: "#38bdf8", orden: 1 },
    { userId, clave: "gusto", nombre: "Gustos", color: "#ec4899", orden: 2 },
    { userId, clave: "ahorro", nombre: "Ahorro", color: "#10b981", orden: 3 },
  ]);
  const roots = await tx.insert(schema.categorias).values([
    { userId, nombre: "Vivienda", color: "#3b82f6", icono: "home", grupoMacro: "necesidad" },
    { userId, nombre: "Alimentación", color: "#22c55e", icono: "utensils", grupoMacro: "necesidad" },
    { userId, nombre: "Transporte", color: "#f59e0b", icono: "car", grupoMacro: "necesidad" },
    { userId, nombre: "Salud", color: "#ef4444", icono: "heart", grupoMacro: "necesidad" },
    { userId, nombre: "Educación", color: "#8b5cf6", icono: "book-open", grupoMacro: "necesidad" },
    { userId, nombre: "Entretenimiento", color: "#ec4899", icono: "tv", grupoMacro: "gusto" },
    { userId, nombre: "Ropa", color: "#14b8a6", icono: "shopping-bag", grupoMacro: "gusto" },
    { userId, nombre: "Tecnología", color: "#6366f1", icono: "laptop", grupoMacro: "gusto" },
    { userId, nombre: "Ayudas", color: "#0ea5e9", icono: "hand-heart", grupoMacro: "gusto" },
    { userId, nombre: "Deudas", color: "#f97316", icono: "credit-card", grupoMacro: "necesidad" },
    { userId, nombre: "Otros", color: "#64748b", icono: "more-horizontal", grupoMacro: "gusto" },
    { userId, nombre: "Liquidez", color: "#10b981", icono: "wallet", grupoMacro: "ahorro" },
    { userId, nombre: "Inversión", color: "#8b5cf6", icono: "chart-no-axes-combined", grupoMacro: "ahorro" },
  ]).returning({ id: schema.categorias.id, nombre: schema.categorias.nombre, color: schema.categorias.color, grupoMacro: schema.categorias.grupoMacro });

  const root = new Map(roots.map((category) => [category.nombre, category]));
  const children = [
    ["Arriendo", "Vivienda", "home"], ["Hipoteca", "Vivienda", "landmark"],
    ["Servicios públicos", "Vivienda", "zap"], ["Internet", "Vivienda", "wifi"],
    ["TV", "Vivienda", "tv"], ["Pospago móvil", "Vivienda", "smartphone"],
    ["Mercado", "Alimentación", "shopping-cart"], ["Suplementos", "Alimentación", "package-plus"],
    ["Gasolina", "Transporte", "fuel"], ["Transporte público", "Transporte", "bus"],
    ["Movilidad on-demand", "Transporte", "car-front"],
    ["Cita médica", "Salud", "stethoscope"], ["Medicamentos", "Salud", "pill"],
    ["Tratamientos", "Salud", "heart-pulse"], ["Suscripciones", "Entretenimiento", "play"],
    ["Salidas con amigos", "Entretenimiento", "utensils"],
    ["Ropa interior", "Ropa", "shirt"], ["Zapatos", "Ropa", "footprints"],
    ["Hardware y periféricos", "Tecnología", "monitor"], ["Software y apps", "Tecnología", "app-window"],
  ] as const;
  await tx.insert(schema.categorias).values(children.map(([nombre, parentName, icono]) => {
    const parent = root.get(parentName)!;
    return { userId, nombre, padreId: parent.id, color: parent.color, icono, grupoMacro: parent.grupoMacro };
  }));
}

async function ensureUserWorkspace(userId: string, email: string) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('luka-user-bootstrap'))`);
    const existing = await tx.select({ userId: schema.userWorkspaces.userId })
      .from(schema.userWorkspaces)
      .where(eq(schema.userWorkspaces.userId, userId))
      .limit(1);
    if (existing[0]) return;

    const legacyProfile = await tx.select({ id: schema.perfil.id })
      .from(schema.perfil).where(isNull(schema.perfil.userId)).limit(1);

    const ownerEmail = process.env.LUKA_OWNER_EMAIL?.trim().toLowerCase();
    const canClaimLegacy = Boolean(ownerEmail && email.toLowerCase() === ownerEmail);

    if (legacyProfile[0] && canClaimLegacy) {
      for (const table of ownedTables) {
        await tx.update(table).set({ userId }).where(isNull(table.userId));
      }
    } else {
      await crearWorkspace(tx, userId);
    }

    await tx.insert(schema.userWorkspaces).values({
      userId,
      email,
      createdAt: new Date().toISOString(),
    });
  });
}

export const requireUser = cache(async () => {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  await ensureUserWorkspace(user.id, user.email ?? "sin-correo");
  return user;
});

export async function requireUserId() {
  return (await requireUser()).id;
}
