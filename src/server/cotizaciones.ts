"use server";

const TRM_ACTUAL_TTL_MS = 30 * 60 * 1000; // 30 min
const STOCK_TTL_MS = 10 * 60 * 1000; // 10 min

let cacheTrmActual: { valor: number; obtenidoEn: number } | null = null;
const cacheAcciones = new Map<string, { precio: number; nombre: string; moneda: string; obtenidoEn: number }>();

interface TrmRow {
  valor: string;
  vigenciadesde: string;
}

/** TRM oficial más reciente publicada por la Superintendencia Financiera (datos.gov.co) */
export async function getTRMActual(): Promise<number | null> {
  if (cacheTrmActual && Date.now() - cacheTrmActual.obtenidoEn < TRM_ACTUAL_TTL_MS) {
    return cacheTrmActual.valor;
  }
  try {
    const res = await fetch(
      "https://www.datos.gov.co/resource/32sa-8pi3.json?$order=vigenciadesde DESC&$limit=1",
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return cacheTrmActual?.valor ?? null;
    const data = (await res.json()) as TrmRow[];
    const valor = parseFloat(data[0]?.valor);
    if (!valor || Number.isNaN(valor)) return cacheTrmActual?.valor ?? null;
    cacheTrmActual = { valor, obtenidoEn: Date.now() };
    return valor;
  } catch {
    return cacheTrmActual?.valor ?? null;
  }
}

export interface PuntoTrm {
  fecha: string;
  valor: number;
}

/** Histórico diario de TRM de los últimos `dias` días, para graficar la tendencia */
export async function getTRMHistorico(dias = 90): Promise<PuntoTrm[]> {
  try {
    const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const res = await fetch(
      `https://www.datos.gov.co/resource/32sa-8pi3.json?$where=vigenciadesde > '${desde}T00:00:00.000'&$order=vigenciadesde ASC&$limit=200`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as TrmRow[];
    return data
      .map((r) => ({ fecha: r.vigenciadesde.split("T")[0], valor: parseFloat(r.valor) }))
      .filter((p) => !Number.isNaN(p.valor));
  } catch {
    return [];
  }
}

export interface CotizacionAccion {
  precio: number;
  nombre: string;
  moneda: string;
}

function normalizarTicker(ticker: string): string {
  return ticker.trim().toUpperCase();
}

/** Cotización en vivo de una acción (Yahoo Finance, sin llave de API) */
export async function getPrecioAccion(ticker: string): Promise<CotizacionAccion | null> {
  const key = normalizarTicker(ticker);
  const cached = cacheAcciones.get(key);
  if (cached && Date.now() - cached.obtenidoEn < STOCK_TTL_MS) {
    return { precio: cached.precio, nombre: cached.nombre, moneda: cached.moneda };
  }

  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(key)}?interval=1d&range=1d`,
      {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; LukaFinancialBuddy/1.0)" },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!res.ok) return cached ? { precio: cached.precio, nombre: cached.nombre, moneda: cached.moneda } : null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta?.regularMarketPrice) {
      return cached ? { precio: cached.precio, nombre: cached.nombre, moneda: cached.moneda } : null;
    }
    const cotizacion = {
      precio: meta.regularMarketPrice as number,
      nombre: (meta.longName ?? meta.shortName ?? key) as string,
      moneda: (meta.currency ?? "USD") as string,
    };
    cacheAcciones.set(key, { ...cotizacion, obtenidoEn: Date.now() });
    return cotizacion;
  } catch {
    return cached ? { precio: cached.precio, nombre: cached.nombre, moneda: cached.moneda } : null;
  }
}
