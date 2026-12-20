/**
 * Segunda opinión de VirusTotal (API pública gratuita, uso no comercial).
 *
 * Privacidad: solo se CONSULTA el informe que VirusTotal ya tiene sobre el nombre
 * de la web (p. ej. «correos-envio.top»). Nunca se envía el enlace completo ni se
 * pide un análisis nuevo, porque lo que se envía a VirusTotal se comparte con su
 * comunidad.
 *
 * Cuota gratuita: 4 consultas por minuto y 500 al día. Por eso solo se pregunta en
 * los casos dudosos y se guardan las respuestas en memoria.
 */
import { parse } from 'tldts';
import { HOSTING_GRATUITO, MARCAS } from '../src/lib/enlaces/listas';

export type EstadoVirusTotal = 'peligroso' | 'sospechoso' | 'limpio' | 'desconocido' | 'no_configurado' | 'no_consultado' | 'error';

export interface ResultadoVirusTotal {
  estado: EstadoVirusTotal;
  /** Cuántos antivirus la marcan como maliciosa. */
  motores?: number;
}

const OFICIALES = new Set(MARCAS.flatMap((m) => m.oficiales));
const CACHE_MS = 6 * 60 * 60 * 1000;
const POR_MINUTO = 4;
const POR_DIA = 480; // Margen bajo las 500 diarias.

const memoria = new Map<string, { resultado: ResultadoVirusTotal; caduca: number }>();
let llamadasMinuto: number[] = [];
let dia = '';
let llamadasDia = 0;
let pausaHasta = 0;

/** Qué nombre se consulta: el dominio, o la web concreta si está en un servicio compartido. */
export function nombreConsulta(servidor: string): string | null {
  const host = servidor.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
  const datos = parse(host);
  if (!datos.domain || datos.isIp) return null;
  if (OFICIALES.has(datos.domain)) return null; // Webs oficiales: no hace falta gastar cuota.
  return HOSTING_GRATUITO.has(datos.domain) ? (host === datos.domain ? null : host) : datos.domain;
}

function hayCuota(ahora: number): boolean {
  if (ahora < pausaHasta) return false;
  const hoy = new Date(ahora).toISOString().slice(0, 10);
  if (hoy !== dia) {
    dia = hoy;
    llamadasDia = 0;
  }
  llamadasMinuto = llamadasMinuto.filter((t) => ahora - t < 60_000);
  return llamadasMinuto.length < POR_MINUTO && llamadasDia < POR_DIA;
}

/** Interpreta el recuento de antivirus. Un solo aviso aislado es habitual en webs legítimas. */
export function interpretar(estadisticas: { malicious?: number; suspicious?: number } | undefined): ResultadoVirusTotal {
  if (!estadisticas) return { estado: 'desconocido' };
  const maliciosos = Number(estadisticas.malicious) || 0;
  const sospechosos = Number(estadisticas.suspicious) || 0;
  if (maliciosos >= 3) return { estado: 'peligroso', motores: maliciosos };
  if (maliciosos === 2 || (maliciosos === 1 && sospechosos >= 2)) return { estado: 'sospechoso', motores: maliciosos };
  return { estado: 'limpio', motores: maliciosos };
}

export async function consultarVirusTotal(
  servidor: string,
  clave: string | undefined,
  fetcher: typeof fetch = fetch,
  ahora: number = Date.now(),
): Promise<ResultadoVirusTotal> {
  if (!clave) return { estado: 'no_configurado' };
  const nombre = nombreConsulta(servidor);
  if (!nombre) return { estado: 'no_consultado' };

  const guardado = memoria.get(nombre);
  if (guardado && guardado.caduca > ahora) return guardado.resultado;
  if (!hayCuota(ahora)) return { estado: 'no_consultado' };

  llamadasMinuto.push(ahora);
  llamadasDia++;
  let resultado: ResultadoVirusTotal;
  try {
    const r = await fetcher(`https://www.virustotal.com/api/v3/domains/${encodeURIComponent(nombre)}`, {
      headers: { 'x-apikey': clave, Accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
    });
    if (r.status === 429) {
      pausaHasta = ahora + 60_000; // Cuota agotada: se deja descansar un minuto.
      return { estado: 'no_consultado' };
    }
    if (r.status === 404) resultado = { estado: 'desconocido' };
    else if (!r.ok) return { estado: 'error' };
    else {
      const datos = (await r.json()) as {
        data?: { attributes?: { last_analysis_stats?: { malicious?: number; suspicious?: number } } };
      };
      resultado = interpretar(datos.data?.attributes?.last_analysis_stats);
    }
  } catch {
    return { estado: 'error' };
  }

  if (memoria.size > 2000) memoria.delete(memoria.keys().next().value!);
  memoria.set(nombre, { resultado, caduca: ahora + CACHE_MS });
  return resultado;
}

/** Solo para las pruebas. */
export function reiniciarVirusTotal(): void {
  memoria.clear();
  llamadasMinuto = [];
  dia = '';
  llamadasDia = 0;
  pausaHasta = 0;
}
