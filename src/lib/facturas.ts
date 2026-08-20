export interface CicloFactura {
  mesReferencia: string;
  frecuenciaMeses: number;
}

function mesesEntre(desde: string, hasta: string): number {
  const [aD, mD] = desde.split("-").map(Number);
  const [aH, mH] = hasta.split("-").map(Number);
  return (aH * 12 + mH) - (aD * 12 + mD);
}

/** ¿Este periodo cae dentro del ciclo de facturación de la factura? */
export function esMesDeFactura(factura: CicloFactura, periodo: string): boolean {
  const diff = mesesEntre(factura.mesReferencia, periodo);
  const freq = Math.max(1, factura.frecuenciaMeses);
  return ((diff % freq) + freq) % freq === 0;
}

export function labelFrecuencia(frecuenciaMeses: number): string {
  if (frecuenciaMeses === 1) return "Mensual";
  if (frecuenciaMeses === 2) return "Bimestral";
  if (frecuenciaMeses === 3) return "Trimestral";
  if (frecuenciaMeses === 6) return "Semestral";
  if (frecuenciaMeses === 12) return "Anual";
  return `Cada ${frecuenciaMeses} meses`;
}
