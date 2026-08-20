export interface PrestacionesResult {
  primaAnticipada: number;
  primaCausada: number;
  cesantiasCausadas: number;
  interesesCesantias: number;
  vacacionesCausadas: number;
  fechaPrimaSemestre1: string;
  fechaPrimaSemestre2: string;
  fechaCesantiasConsignacion: string;
  diasTrabajados: number;
}

function diasEntre(desde: string, hasta: string): number {
  const d1 = new Date(desde + "T00:00:00");
  const d2 = new Date(hasta + "T00:00:00");
  return Math.max(0, Math.floor((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)));
}

export function calcularPrestaciones(
  salarioBase: number,
  fechaInicio: string,
  fechaCalculo?: string
): PrestacionesResult {
  const hoy = fechaCalculo ?? new Date().toISOString().split("T")[0];
  const [anio, mes] = hoy.split("-").map(Number);

  const diasTrabajados = diasEntre(fechaInicio, hoy);

  const inicioSemestre = mes <= 6 ? `${anio}-01-01` : `${anio}-07-01`;
  const desdeParaSemestre = inicioSemestre > fechaInicio ? inicioSemestre : fechaInicio;
  const diasSemestre = diasEntre(desdeParaSemestre, hoy);
  const primaCausada = Math.round((salarioBase / 2) * (diasSemestre / 180));

  const inicioAnio = `${anio}-01-01`;
  const desdeParaAnio = inicioAnio > fechaInicio ? inicioAnio : fechaInicio;
  const diasAnio = diasEntre(desdeParaAnio, hoy);
  const cesantiasCausadas = Math.round(salarioBase * (diasAnio / 360));
  const interesesCesantias = Math.round(cesantiasCausadas * 0.12 * (diasAnio / 360));
  const vacacionesCausadas = Math.round(salarioBase * (diasTrabajados / 720));

  return {
    primaAnticipada: Math.round(salarioBase / 2),
    primaCausada,
    cesantiasCausadas,
    interesesCesantias,
    vacacionesCausadas,
    fechaPrimaSemestre1: `${anio}-06-30`,
    fechaPrimaSemestre2: `${anio}-12-20`,
    fechaCesantiasConsignacion: `${anio + 1}-02-14`,
    diasTrabajados,
  };
}
