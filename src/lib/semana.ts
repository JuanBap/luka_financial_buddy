const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIA_MS = 24 * 60 * 60 * 1000;

function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Lunes de la semana que contiene `fechaISO` (o el lunes de hoy si se omite) */
export function inicioSemana(fechaISO?: string): string {
  const d = fechaISO ? new Date(fechaISO + "T00:00:00") : new Date();
  const diaSemana = d.getDay(); // 0=domingo..6=sábado
  const offset = diaSemana === 0 ? -6 : 1 - diaSemana; // retrocede hasta el lunes
  const lunes = new Date(d.getTime() + offset * DIA_MS);
  return toISO(lunes);
}

export function finDeSemana(inicioISO: string): string {
  const d = new Date(inicioISO + "T00:00:00");
  return toISO(new Date(d.getTime() + 6 * DIA_MS));
}

export function semanaVecina(inicioISO: string, deltaSemanas: number): string {
  const d = new Date(inicioISO + "T00:00:00");
  return toISO(new Date(d.getTime() + deltaSemanas * 7 * DIA_MS));
}

export function semanaLabel(inicioISO: string): string {
  const inicio = new Date(inicioISO + "T00:00:00");
  const fin = new Date(inicio.getTime() + 6 * DIA_MS);
  const mismoMes = inicio.getMonth() === fin.getMonth();
  const diaIni = inicio.getDate();
  const diaFin = fin.getDate();
  const mesFin = MESES_CORTOS[fin.getMonth()];
  if (mismoMes) return `${diaIni}-${diaFin} ${mesFin}`;
  const mesIni = MESES_CORTOS[inicio.getMonth()];
  return `${diaIni} ${mesIni} - ${diaFin} ${mesFin}`;
}

/** Etiqueta corta para ejes de gráfica, ej: "21 jul" */
export function semanaLabelCorto(inicioISO: string): string {
  const inicio = new Date(inicioISO + "T00:00:00");
  return `${inicio.getDate()} ${MESES_CORTOS[inicio.getMonth()]}`;
}
