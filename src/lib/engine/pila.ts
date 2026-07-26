export interface PilaConfig {
  smmlv: number;
  // Independiente
  pctSaludInd: number;
  pctPensionInd: number;
  pctArl: number;
  pctIbc: number;
  // Dependiente (empleado)
  pctSaludEmp: number;
  pctPensionEmp: number;
}

export interface PilaResult {
  ibc: number;
  salud: number;
  pension: number;
  arl: number;
  total: number;
  /** Solo para empleados: lo que paga el empleador (informativo) */
  saludEmpleador?: number;
  pensionEmpleador?: number;
}

/**
 * Calcula el aporte PILA según el esquema laboral.
 *
 * Dependiente: el empleado aporta 4% salud + 4% pensión sobre el salario base.
 * El empleador paga el resto (8.5% salud + 12% pensión) — se muestra informativo.
 *
 * Independiente: el trabajador paga todo (12.5% salud + 16% pensión)
 * sobre IBC = 40% del ingreso (mínimo 1 SMMLV).
 */
export function calcularPila(
  ingresoMensual: number,
  config: PilaConfig,
  esquema: "empleado" | "independiente",
  incluyeArl = false
): PilaResult {
  if (esquema === "empleado") {
    // IBC = salario base completo (no aplica el 40% — eso es solo para independientes)
    const ibc = ingresoMensual;
    const salud = Math.round(ibc * config.pctSaludEmp);       // 4%
    const pension = Math.round(ibc * config.pctPensionEmp);   // 4%
    // El empleador paga la diferencia (informativo)
    const saludEmpleador = Math.round(ibc * 0.085);
    const pensionEmpleador = Math.round(ibc * 0.12);
    return {
      ibc,
      salud,
      pension,
      arl: 0,
      total: salud + pension,
      saludEmpleador,
      pensionEmpleador,
    };
  }

  // Independiente
  const ibcBruto = Math.round(ingresoMensual * config.pctIbc);
  const ibc = Math.max(ibcBruto, config.smmlv);
  const salud = Math.round(ibc * config.pctSaludInd);
  const pension = Math.round(ibc * config.pctPensionInd);
  const arl = incluyeArl ? Math.round(ibc * config.pctArl) : 0;
  return { ibc, salud, pension, arl, total: salud + pension + arl };
}
