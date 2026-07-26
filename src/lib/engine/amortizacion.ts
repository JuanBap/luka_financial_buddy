export type TasaTipo = "EA" | "MV" | "NAMV";

export function tasaMensual(valor: number, tipo: TasaTipo): number {
  switch (tipo) {
    case "EA":
      return Math.pow(1 + valor / 100, 1 / 12) - 1;
    case "MV":
      return valor / 100;
    case "NAMV":
      return valor / 100 / 12;
  }
}

export interface EscenarioDeuda {
  saldoInicial: number;
  tasaTipo: TasaTipo;
  tasaValor: number;
  cuotaMensual: number;
  abonoExtra?: number;
}

export interface FilaAmortizacion {
  mes: number;
  cuota: number;
  interes: number;
  capital: number;
  saldo: number;
}

export interface ResultadoSimulacion {
  meses: number;
  totalPagado: number;
  totalIntereses: number;
  tabla: FilaAmortizacion[];
  error?: string;
}

export function simularAmortizacion(escenario: EscenarioDeuda): ResultadoSimulacion {
  const im = tasaMensual(escenario.tasaValor, escenario.tasaTipo);
  const cuota = escenario.cuotaMensual + (escenario.abonoExtra ?? 0);
  let saldo = escenario.saldoInicial;

  if (cuota <= saldo * im) {
    return {
      meses: 0,
      totalPagado: 0,
      totalIntereses: 0,
      tabla: [],
      error: "La cuota no cubre los intereses. Aumenta el valor de la cuota.",
    };
  }

  const tabla: FilaAmortizacion[] = [];
  let totalPagado = 0;
  let totalIntereses = 0;

  while (saldo > 0 && tabla.length < 600) {
    const interes = Math.round(saldo * im);
    const pagoCapital = Math.min(Math.round(cuota - interes), saldo);
    const cuotaReal = interes + pagoCapital;
    saldo -= pagoCapital;
    totalPagado += cuotaReal;
    totalIntereses += interes;

    tabla.push({
      mes: tabla.length + 1,
      cuota: cuotaReal,
      interes,
      capital: pagoCapital,
      saldo: Math.max(0, saldo),
    });

    if (saldo <= 0) break;
  }

  return { meses: tabla.length, totalPagado, totalIntereses, tabla };
}
