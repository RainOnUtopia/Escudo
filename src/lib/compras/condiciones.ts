/**
 * Lee las condiciones de la tienda (una petición por página, en paralelo) y junta
 * lo encontrado. Las reglas están en worker/condiciones.ts; aquí solo se decide lo
 * que depende de todas las páginas a la vez (plazos y si se sabe qué empresa vende).
 */
import {
  HALLAZGOS_CONDICIONES,
  type HallazgoCondiciones,
  type InformeCondiciones,
  type InformeProducto,
  type ResultadoPaginaCondiciones,
} from './tipos';

export async function consultarCondiciones(informe: InformeProducto, tiempoMaximoMs = 9000): Promise<InformeCondiciones | null> {
  const origen = informe.urlFinal;
  if (!origen) return null;
  const paginas = [...(informe.paginasCondiciones ?? []).slice(0, 5)];
  if (informe.plataforma === 'shopify') {
    try {
      paginas.push(new URL('/meta.json', origen).href);
    } catch {
      /* dirección rara: se ignora */
    }
  }
  if (paginas.length === 0) return combinarCondiciones([]);
  const resultados = await Promise.all(paginas.map((pagina) => pedirPagina(origen, pagina, tiempoMaximoMs)));
  return combinarCondiciones(resultados.filter((r): r is ResultadoPaginaCondiciones => r !== null));
}

async function pedirPagina(origen: string, pagina: string, tiempoMaximoMs: number): Promise<ResultadoPaginaCondiciones | null> {
  try {
    const respuesta = await fetch('/api/condiciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origen, pagina }),
      signal: AbortSignal.timeout(tiempoMaximoMs),
      cache: 'no-store',
    });
    if (!respuesta.ok) return null;
    const d = (await respuesta.json()) as Partial<ResultadoPaginaCondiciones>;
    if (typeof d.leida !== 'boolean') return null;
    return {
      leida: d.leida,
      // Solo se aceptan claves conocidas: los textos que se muestran salen de la app.
      hallazgos: Array.isArray(d.hallazgos) ? d.hallazgos.filter((h) => HALLAZGOS_CONDICIONES.includes(h)) : [],
      devolucionDias: numeroODias(d.devolucionDias),
      entregaDiasMax: numeroODias(d.entregaDiasMax),
      empresa: d.empresa === true,
      esLegal: d.esLegal === true,
    };
  } catch {
    return null;
  }
}

function numeroODias(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 365 ? Math.round(v) : null;
}

/** Junta los resultados de todas las páginas. */
export function combinarCondiciones(resultados: ResultadoPaginaCondiciones[]): InformeCondiciones {
  const leidas = resultados.filter((r) => r.leida);
  const hallazgos = new Set<HallazgoCondiciones>(leidas.flatMap((r) => r.hallazgos));

  const devoluciones = leidas.map((r) => r.devolucionDias).filter((n): n is number => n !== null);
  const devolucionDias = devoluciones.length > 0 ? Math.max(...devoluciones) : null;
  const entregas = leidas.map((r) => r.entregaDiasMax).filter((n): n is number => n !== null);
  const entregaDiasMax = entregas.length > 0 ? Math.max(...entregas) : null;

  if (devolucionDias !== null && !hallazgos.has('sin-devoluciones')) {
    hallazgos.add(devolucionDias < 14 ? 'devolucion-corta' : 'devolucion-ok');
  }
  if (entregaDiasMax !== null && entregaDiasMax > 20) hallazgos.add('envio-muy-largo');
  if (leidas.some((r) => r.empresa)) hallazgos.add('empresa-ok');
  else if (leidas.some((r) => r.esLegal)) hallazgos.add('sin-empresa');
  // Si las condiciones dicen que se envía desde Asia, no se cuenta como envío desde Europa.
  if (hallazgos.has('envio-desde-asia')) hallazgos.delete('envio-europa');

  return {
    leidas: leidas.length,
    hallazgos: HALLAZGOS_CONDICIONES.filter((h) => hallazgos.has(h)),
    devolucionDias,
    entregaDiasMax,
  };
}
