"use client";

import { useState } from "react";
import type { CuentaAhorro, Movimiento } from "@/db/schema";
import { clasificarAhorroPendiente } from "@/server/ahorros";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { formatCOP } from "@/lib/money";
import { ArrowRight, PiggyBank } from "lucide-react";
import { useRouter } from "next/navigation";

type CategoriaPresupuesto = { id: number; nombre: string; grupoMacro: string };
type GrupoMacro = { id: number; clave: string; nombre: string; color: string };

export function AhorrosPendientes({ pendientes, cuentas, categorias, gruposMacro }: { pendientes: Movimiento[]; cuentas: CuentaAhorro[]; categorias: CategoriaPresupuesto[]; gruposMacro: GrupoMacro[] }) {
  const router = useRouter();
  const [destinos, setDestinos] = useState<Record<number, string>>({});
  const [macros, setMacros] = useState<Record<number, string>>({});
  const [sobres, setSobres] = useState<Record<number, string>>({});
  const [periodos, setPeriodos] = useState<Record<number, string>>({});
  const [cargando, setCargando] = useState<number | null>(null);
  if (pendientes.length === 0) return null;
  const total = pendientes.reduce((suma, item) => suma + item.monto, 0);
  const macroAhorro = gruposMacro.find((grupo) => grupo.clave === "ahorro")?.clave ?? gruposMacro[0]?.clave ?? "";
  return <div className="space-y-3">{pendientes.map((item) => { const macro = macros[item.id] ?? macroAhorro; const opciones = categorias.filter((categoria) => categoria.grupoMacro === macro); const periodo = periodos[item.id] ?? item.fecha.slice(0, 7); return <div key={item.id} className="space-y-3 rounded-lg border border-sky-200 bg-sky-50/60 p-3 dark:border-sky-900 dark:bg-sky-950/30"><div><p className="flex items-center gap-1.5 text-sm font-medium"><PiggyBank size={14} className="text-sky-600" /> {item.titulo || item.nota || "Ahorro pendiente"}</p><p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{formatCOP(item.monto)} · salió el {item.fecha}</p></div>{cuentas.length > 0 ? <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-5"><Select value={destinos[item.id] ?? ""} onChange={(event) => setDestinos((actual) => ({ ...actual, [item.id]: event.target.value }))} className="h-9 text-sm"><option value="">Cuenta destino…</option>{cuentas.map((cuenta) => <option key={cuenta.id} value={cuenta.id}>{cuenta.nombre}</option>)}</Select><Select value={macro} onChange={(event) => { setMacros((actual) => ({ ...actual, [item.id]: event.target.value })); setSobres((actual) => ({ ...actual, [item.id]: "" })); }} className="h-9 text-sm">{gruposMacro.map((grupo) => <option key={grupo.id} value={grupo.clave}>{grupo.nombre}</option>)}</Select><Select value={sobres[item.id] ?? ""} onChange={(event) => setSobres((actual) => ({ ...actual, [item.id]: event.target.value }))} className="h-9 text-sm"><option value="">Sobre…</option>{opciones.map((categoria) => <option key={categoria.id} value={categoria.id}>{categoria.nombre}</option>)}</Select><Input type="month" value={periodo} onChange={(event) => setPeriodos((actual) => ({ ...actual, [item.id]: event.target.value }))} className="h-9" /><Button size="sm" disabled={!destinos[item.id] || !sobres[item.id] || cargando === item.id} onClick={async () => { setCargando(item.id); await clasificarAhorroPendiente(item.id, Number(destinos[item.id]), Number(sobres[item.id]), periodo); router.refresh(); setCargando(null); }}><ArrowRight size={14} className="mr-1" /> {cargando === item.id ? "..." : "Clasificar"}</Button></div> : <p className="text-xs text-[var(--muted-foreground)]">Crea una cuenta para clasificarlo.</p>}</div>; })}<p className="text-sm font-medium text-sky-700 dark:text-sky-300">Total pendiente de clasificar: {formatCOP(total)}</p></div>;
}
