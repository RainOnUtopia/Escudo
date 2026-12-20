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

export interface EnvComprobar {
  SAFE_BROWSING_API_KEY?: string;
  URLHAUS_AUTH_KEY?: string;
}

type EstadoSafeBrowsing = 'peligroso' | 'limpio' | 'no_configurado' | 'error';
type EstadoUrlhaus = 'malware' | 'limpio' | 'no_configurado' | 'error';

interface Informe {
  safeBrowsing: EstadoSafeBrowsing;
  urlhaus: EstadoUrlhaus;
  dominioCreado: string | null;
}

const TAMANO_MAXIMO = 4096;
const TIEMPO_MAXIMO_MS = 4000;
// Google no permite tratar una web como peligrosa con datos de más de 30 minutos.
const CACHE_SEGUNDOS = 30 * 60;

export async function comprobar(request: Request, env: EnvComprobar, ctx: ExecutionContext): Promise<Response> {
  // Solo se aceptan peticiones de la propia app.
  const origen = request.headers.get('Origin');
  if (origen && origen !== new URL(request.url).origin) return error(403, 'origen no permitido');
  if (!request.headers.get('Content-Type')?.includes('application/json')) return error(415, 'se espera JSON');

  const cuerpo = await request.text();
  if (cuerpo.length > TAMANO_MAXIMO) return error(413, 'petición demasiado grande');

  let enlace: URL;
  try {
    const datos = JSON.parse(cuerpo) as { enlace?: unknown };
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
  const cache = caches.default;
  const guardado = await cache.match(claveCache);
  if (guardado) return responder(await guardado.json<Informe>());

  const dominio = parse(enlace.hostname).domain;
  const [safeBrowsing, urlhaus, dominioCreado] = await Promise.all([
    consultarSafeBrowsing(enlace.href, env.SAFE_BROWSING_API_KEY),
    consultarUrlhaus(enlace.href, env.URLHAUS_AUTH_KEY),
    dominio ? consultarRdap(dominio) : Promise.resolve(null),
  ]);

  const informe: Informe = { safeBrowsing, urlhaus, dominioCreado };
  const huboErrores = safeBrowsing === 'error' || urlhaus === 'error';
  if (!huboErrores) {
    ctx.waitUntil(
      cache.put(
        claveCache,
        new Response(JSON.stringify(informe), {
          headers: { 'Cache-Control': `max-age=${CACHE_SEGUNDOS}` },
        }),
      ),
    );
  }
  return responder(informe);
}

async function consultarSafeBrowsing(url: string, clave?: string): Promise<EstadoSafeBrowsing> {
  if (!clave) return 'no_configurado';
  try {
    const r = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(clave)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client: { clientId: 'defensa', clientVersion: '0.1.0' },
        threatInfo: {
          threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: [{ url }],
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

async function consultarUrlhaus(url: string, clave?: string): Promise<EstadoUrlhaus> {
  if (!clave) return 'no_configurado';
  try {
    const r = await fetch('https://urlhaus-api.abuse.ch/v1/url/', {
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

/** Fecha de alta del dominio. rdap.org redirige al registro que corresponda. */
async function consultarRdap(dominio: string): Promise<string | null> {
  try {
    const r = await fetch(`https://rdap.org/domain/${encodeURIComponent(dominio)}`, {
      headers: { Accept: 'application/rdap+json' },
      redirect: 'follow',
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    });
    if (!r.ok) return null;
    const datos = await r.json<{ events?: { eventAction?: string; eventDate?: string }[] }>();
    const alta = datos.events?.find((e) => e.eventAction === 'registration')?.eventDate;
    return alta && !Number.isNaN(Date.parse(alta)) ? new Date(alta).toISOString() : null;
  } catch {
    return null;
  }
}

async function sha256(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function responder(informe: Informe): Response {
  return new Response(JSON.stringify(informe), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function error(estado: number, mensaje: string): Response {
  return new Response(JSON.stringify({ error: mensaje }), {
    status: estado,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
