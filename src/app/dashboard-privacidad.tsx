"use client";

import { createContext, useContext, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { DonutPresupuesto, type MacroPresupuestoSlice } from "@/components/charts/donut-presupuesto";

const DashboardPrivacidadContext = createContext<{
  ocultarValores: boolean;
  alternarValores: () => void;
} | null>(null);

export function DashboardPrivacidadProvider({ children }: { children: React.ReactNode }) {
  const [ocultarValores, setOcultarValores] = useState(false);

  return (
    <DashboardPrivacidadContext.Provider
      value={{ ocultarValores, alternarValores: () => setOcultarValores((actual) => !actual) }}
    >
      {children}
    </DashboardPrivacidadContext.Provider>
  );
}

export function useDashboardPrivacidad() {
  return useContext(DashboardPrivacidadContext) ?? {
    ocultarValores: false,
    alternarValores: () => undefined,
  };
}

export function DashboardPrivacidadButton() {
  const { ocultarValores, alternarValores } = useDashboardPrivacidad();
  return (
    <button
      type="button"
      onClick={alternarValores}
      className="flex h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
      aria-label={ocultarValores ? "Mostrar valores financieros" : "Ocultar valores financieros"}
      title={ocultarValores ? "Mostrar valores" : "Ocultar valores"}
    >
      {ocultarValores ? <EyeOff size={16} /> : <Eye size={16} />}
      <span className="hidden sm:inline">{ocultarValores ? "Mostrar" : "Ocultar"}</span>
    </button>
  );
}

export function DashboardValor({
  children,
  className,
  oculto = "••••••",
}: {
  children: React.ReactNode;
  className?: string;
  oculto?: React.ReactNode;
}) {
  const { ocultarValores } = useDashboardPrivacidad();
  return <span className={className}>{ocultarValores ? oculto : children}</span>;
}

export function DashboardDonutPresupuesto({
  data,
  total,
  posible,
  size,
}: {
  data: MacroPresupuestoSlice[];
  total: number;
  posible: number;
  size?: number;
}) {
  const { ocultarValores } = useDashboardPrivacidad();
  return (
    <DonutPresupuesto
      data={data}
      total={total}
      posible={posible}
      size={size}
      ocultarValores={ocultarValores}
    />
  );
}
