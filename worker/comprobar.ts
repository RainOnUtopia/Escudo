/**
 * POST /api/comprobar — se ejecuta en el Worker de Cloudflare (ver worker/index.ts).
 *
 * Recibe { enlace } y lo contrasta con Google Safe Browsing y URLhaus, y
 * consulta la fecha de alta del dominio por RDAP. Reglas de privacidad:
 *   - Nunca visita el enlace (evita SSRF y no expone a nadie a la web).
 *   - No guarda ni registra enlaces: solo una caché temporal por huella SHA-256.
 *   - Las claves de API viven en secretos de Cloudflare, nunca en el navegador.
 */
import { parse } from 'tldts';
import { HOSTING_GRATUITO } from '../src/lib/enlaces/listas';
import { desacortar, esAcortador } from './desacortar';
import { claveCliente, error, json, LimitePeticiones, leerPeticionJson, sha256 } from './http';
import { consultarListas, type EstadoListas } from './listas';
import { primeraCopiaArchivada } from './archivo';
import { consultarInversion, type EstadoInversion } from './inversion';
import { esPopular } from './popularidad';
import { consultarRdap } from './rdap';
import { consultarVirusTotal, type EstadoVirusTotal } from './virustotal';

export interface EnvComprobar {
  SAFE_BROWSING_API_KEY?: string;
  URLHAUS_AUTH_KEY?: string;
  VIRUSTOTAL_API_KEY?: string;
  /** Archivos de la app: incluyen las listas de webs de engaño (dist/listas). */
  ASSETS?: { fetch(input: Request | string): Promise<Response> };
}

type EstadoSafeBrowsing = 'peligroso' | 'limpio' | 'no_configurado' | 'error';
type EstadoUrlhaus = 'malware' | 'limpio' | 'no_configurado' | 'error';

interface Informe {
  safeBrowsing: EstadoSafeBrowsing;
  urlhaus: EstadoUrlhaus;
  dominioCreado: string | null;
  /** Si el enlace era acortado: adónde lleva de verdad. */
  destino: string | null;
  /** Listas públicas de webs de engaño (Phishing.Database), consultadas dentro del servidor. */
  listas: EstadoListas;
  /** Entre las 100.000 webs más visitadas (lista Tranco); null si no se sabe. */
  popular: boolean | null;
  /** Primera copia en el archivo de Internet (solo en terminaciones sin RDAP, como .es). */
  archivadaDesde: string | null;
  /** Advertida por un supervisor financiero (lista de ASIC). */
  inversion: EstadoInversion;
  virustotal: EstadoVirusTotal;
  virustotalMotores?: number;
}

const ANIOS_SIN_SEGUNDA_OPINION = 5;
/** Terminaciones cuyo registro no ofrece RDAP (se consulta el archivo de Internet). */
const SIN_RDAP = new Set(['es']);

const TAMANO_MAXIMO = 4096;
// Tiempos pensados para que la respuesta llegue en menos de 9 s en el peor caso:
// acortador 2,5 s + listas, RDAP y archivo de Internet 3,5 s + VirusTotal 2,5 s.
const TIEMPO_MAXIMO_MS = 3000;
// Google no permite tratar una web como peligrosa con datos de más de 30 minutos.
const CACHE_SEGUNDOS = 30 * 60;
// 30 comprobaciones por minuto y persona: de sobra para un uso normal.
const limite = new LimitePeticiones(30, 60_000);

export async function comprobar(
  request: Request,
  env: EnvComprobar,
  ctx: Pick<ExecutionContext, 'waitUntil'>,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  const espera = limite.comprobar(claveCliente(request));
  if (espera > 0) return error(429, 'demasiadas peticiones', { 'Retry-After': String(espera) });

  const datos = await leerPeticionJson(request, TAMANO_MAXIMO);
  if (datos instanceof Response) return datos;

  let enlace: URL;
  try {
    if (typeof datos.enlace !== 'string' || datos.enlace.length > 2048) throw new Error();
    enlace = new URL(datos.enlace);
    if (enlace.protocol !== 'https:' && enlace.protocol !== 'http:') throw new Error();
  } catch {
    return error(400, 'enlace no válido');
  }

  // Caché temporal: la clave es una huella del enlace, no el enlace en sí.
  // (En subdominios *.workers.dev la caché no tiene efecto; no rompe nada.)
  const huella = await sha256(enlace.href);
  const claveCache = new Request(`https://cache.defensa.invalid/${huella}`);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const guardado = await cache?.match(claveCache);
  if (guardado) return json(await guardado.json<Informe>());

  // Enlace acortado: se pregunta al acortador adónde lleva y se revisa el destino.
  const destino = esAcortador(enlace) ? await desacortar(enlace, { fetcher }) : null;
  const revisar = destino ? new URL(destino) : enlace;

  const dominio = parse(revisar.hostname).domain;
  // En servicios de webs gratuitas (netlify.app, pages.dev…) la fecha de alta sería la del
  // servicio, no la de la web: daría una falsa sensación de antigüedad. No se consulta.
  const esHostingGratuito = dominio !== null && HOSTING_GRATUITO.has(dominio) && revisar.hostname !== dominio;
  const direcciones = destino ? [enlace.href, destino] : [enlace.href];
  // Sin RDAP (como en .es) se mira desde cuándo aparece la web en el archivo de Internet.
  const consultarFecha = dominio !== null && !esHostingGratuito && !esAcortador(revisar);
  const sinRdap = dominio !== null && SIN_RDAP.has(dominio.split('.').pop() ?? '');
  const [safeBrowsing, urlhaus, dominioCreado, listas, popular, archivadaDesde, inversion] = await Promise.all([
    consultarSafeBrowsing(direcciones, env.SAFE_BROWSING_API_KEY, fetcher),
    consultarUrlhausVarias(direcciones, env.URLHAUS_AUTH_KEY, fetcher),
    consultarFecha && !sinRdap ? consultarRdap(dominio) : Promise.resolve(null),
    // Si no se pudo saber el destino de un acortador, no se busca el acortador entero en las listas.
    esAcortador(revisar) ? Promise.resolve('no_disponible' as const) : consultarListas(env.ASSETS, revisar.hostname),
    esHostingGratuito ? Promise.resolve(null) : esPopular(env.ASSETS, revisar.hostname),
    consultarFecha && sinRdap ? primeraCopiaArchivada(dominio, fetcher) : Promise.resolve(null),
    consultarInversion(env.ASSETS, revisar.hostname),
  ]);

  // Segunda opinión de VirusTotal solo en los casos dudosos: si nada lo ha marcado ya
  // y la web no es antigua. Así la cuota gratuita (pequeña) rinde más.
  const yaMarcada = safeBrowsing === 'peligroso' || urlhaus === 'malware' || listas === 'listada' || inversion === 'advertida';
  const desde = dominioCreado ?? archivadaDesde;
  const anios = desde ? (Date.now() - Date.parse(desde)) / (365.25 * 24 * 3600 * 1000) : 0;
  const vt =
    yaMarcada || anios >= ANIOS_SIN_SEGUNDA_OPINION
      ? { estado: env.VIRUSTOTAL_API_KEY ? ('no_consultado' as const) : ('no_configurado' as const) }
      : await consultarVirusTotal(revisar.hostname, env.VIRUSTOTAL_API_KEY, fetcher);

  const informe: Informe = {
    safeBrowsing,
    urlhaus,
    dominioCreado,
    destino,
    listas,
    popular,
    archivadaDesde,
    inversion,
    virustotal: vt.estado,
    ...(vt.motores !== undefined ? { virustotalMotores: vt.motores } : {}),
  };
  const huboErrores = safeBrowsing === 'error' || urlhaus === 'error';
  if (!huboErrores && cache) {
    ctx.waitUntil(
      cache.put(
        claveCache,
        new Response(JSON.stringify(informe), {
          headers: { 'Cache-Control': `max-age=${CACHE_SEGUNDOS}` },
        }),
      ),
    );
  }
  return json(informe);
}

/** URLhaus solo admite un enlace por consulta: se consultan todos y gana el peor. */
async function consultarUrlhausVarias(urls: string[], clave: string | undefined, fetcher: typeof fetch): Promise<EstadoUrlhaus> {
  const estados = await Promise.all(urls.map((url) => consultarUrlhaus(url, clave, fetcher)));
  for (const estado of ['malware', 'error', 'no_configurado'] as const) {
    if (estados.includes(estado)) return estado;
  }
  return 'limpio';
}

async function consultarSafeBrowsing(urls: string[], clave: string | undefined, fetcher: typeof fetch): Promise<EstadoSafeBrowsing> {
  if (!clave) return 'no_configurado';
  try {
    const r = await fetcher(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(clave)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client: { clientId: 'defensa', clientVersion: '0.2.0' },
        threatInfo: {
          threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: urls.map((url) => ({ url })),
        },
      }),
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    });
    if (!r.ok) return 'error';
    const datos = await r.json<{ matches?: unknown[] }>();
    return datos.matches && datos.matches.length > 0 ? 'peligroso' : 'limpio';
  } catch {
    return 'error';
  }
}

async function consultarUrlhaus(url: string, clave: string | undefined, fetcher: typeof fetch): Promise<EstadoUrlhaus> {
  if (!clave) return 'no_configurado';
  try {
    const r = await fetcher('https://urlhaus-api.abuse.ch/v1/url/', {
      method: 'POST',
      headers: { 'Auth-Key': clave, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ url }),
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    });
    if (!r.ok) return 'error';
    const datos = await r.json<{ query_status?: string }>();
    if (datos.query_status === 'ok') return 'malware';
    if (datos.query_status === 'no_results') return 'limpio';
    return 'error';
  } catch {
    return 'error';
  }
}
