"use client";

import { createContext, useContext, useState } from "react";

const GastosPrivacidadContext = createContext<{
  ocultarValores: boolean;
  alternarValores: () => void;
} | null>(null);

export function GastosPrivacidadProvider({ children }: { children: React.ReactNode }) {
  const [ocultarValores, setOcultarValores] = useState(false);

  return (
    <GastosPrivacidadContext.Provider value={{ ocultarValores, alternarValores: () => setOcultarValores((actual) => !actual) }}>
      {children}
    </GastosPrivacidadContext.Provider>
  );
}

export function useGastosPrivacidad() {
  const contexto = useContext(GastosPrivacidadContext);
  return contexto ?? { ocultarValores: false, alternarValores: () => undefined };
}

export function TextoProtegido({ visible, oculto = "••••••", className }: { visible: React.ReactNode; oculto?: React.ReactNode; className?: string }) {
  const { ocultarValores } = useGastosPrivacidad();
  return <span className={className}>{ocultarValores ? oculto : visible}</span>;
}
