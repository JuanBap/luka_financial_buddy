export interface PilaConfig {
  smmlv: number;
  pctSaludInd: number;
  pctPensionInd: number;
  pctArl: number;
  pctIbc: number;
}

export interface PilaResult {
  ibc: number;
  salud: number;
  pension: number;
  arl: number;
  total: number;
}

export function calcularPila(
  ingresoMensual: number,
  config: PilaConfig,
  incluyeArl = false
): PilaResult {
  const ibcBruto = Math.round(ingresoMensual * config.pctIbc);
  const ibc = Math.max(ibcBruto, config.smmlv);
  const salud = Math.round(ibc * config.pctSaludInd);
  const pension = Math.round(ibc * config.pctPensionInd);
  const arl = incluyeArl ? Math.round(ibc * config.pctArl) : 0;
  return { ibc, salud, pension, arl, total: salud + pension + arl };
}
