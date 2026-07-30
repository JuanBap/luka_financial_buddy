"use server";
import { db } from "@/db";
import { fuentesIngreso } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ensureDb } from "@/db/migrate";
import { revalidatePath } from "next/cache";

export async function getFuentes() {
  ensureDb();
  return db.select().from(fuentesIngreso).all();
}

export async function crearFuente(data: {
  nombre: string;
  tipo: "salarial" | "bono" | "otro";
  montoMensual: number;
  incluyeEnIbc: boolean;
  fechaInicio: string;
}) {
  ensureDb();
  db.insert(fuentesIngreso).values({ ...data, activa: true }).run();
  revalidatePath("/ingresos");
  revalidatePath("/");
}

export async function actualizarFuente(
  id: number,
  data: {
    nombre?: string;
    tipo?: "salarial" | "bono" | "otro";
    montoMensual?: number;
    incluyeEnIbc?: boolean;
    fechaInicio?: string;
    activa?: boolean;
  }
) {
  ensureDb();
  db.update(fuentesIngreso).set(data).where(eq(fuentesIngreso.id, id)).run();
  revalidatePath("/ingresos");
  revalidatePath("/");
}

export async function eliminarFuente(id: number) {
  ensureDb();
  db.delete(fuentesIngreso).where(eq(fuentesIngreso.id, id)).run();
  revalidatePath("/ingresos");
  revalidatePath("/");
}
