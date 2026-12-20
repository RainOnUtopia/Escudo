/**
 * POST /api/producto — lee la página de un producto y devuelve sus datos clave.
 *
 * 1. Limpia el enlace (sin parámetros de seguimiento) y comprueba que es público.
 * 2. Descarga la página con límites (ver pagina.ts).
 * 3. Toma los datos estándar de la página y completa el resto con la IA.
 * 4. Guarda el resultado un tiempo para ahorrar cuota gratuita de IA.
 * No se registra qué productos consulta nadie.
 */
import type { InformeProducto } from '../src/lib/compras/tipos';
import { combinarDatos, pedirDatosIA, type ServicioIA } from './ia';
import { descargarPagina, esDireccionPublica, extraerDatosEstructurados, htmlATexto, limpiarEnlace, pareceTienda } from './pagina';

export interface EnvProducto {
  AI?: ServicioIA;
}

const CACHE_SEGUNDOS = 6 * 60 * 60;

export async function analizarProducto(
  request: Request,
  env: EnvProducto,
  ctx: Pick<ExecutionContext, 'waitUntil'>,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  const origen = request.headers.get('Origin');
  if (origen && origen !== new URL(request.url).origin) return error(403, 'origen no permitido');
  if (!request.headers.get('Content-Type')?.includes('application/json')) return error(415, 'se espera JSON');
  const cuerpo = await request.text();
  if (cuerpo.length > 4096) return error(413, 'petición demasiado grande');

  let enlace: URL;
  try {
    const datos = JSON.parse(cuerpo) as { enlace?: unknown };
    if (typeof datos.enlace !== 'string' || datos.enlace.length > 4096) throw new Error();
    enlace = limpiarEnlace(new URL(datos.enlace));
  } catch {
    return error(400, 'enlace no válido');
  }
  if (!esDireccionPublica(enlace)) return responder({ estadoPagina: 'no_valida', estadoIA: 'no_usada', datos: null });

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const claveCache = new Request(`https://cache.defensa.invalid/producto/${await sha256(enlace.href)}`);
  const guardado = await cache?.match(claveCache);
  if (guardado) return responder(await guardado.json<InformeProducto>());

  const pagina = await descargarPagina(enlace, { fetcher });
  if (pagina.estado !== 'ok') return responder({ estadoPagina: pagina.estado, estadoIA: 'no_usada', datos: null });

  const estructurados = extraerDatosEstructurados(pagina.html);

  // Si no es una tienda (una noticia, un banco, una web pública…), no se gasta la IA.
  if (!pareceTienda(pagina.html, estructurados)) {
    const informe: InformeProducto = { estadoPagina: 'no_es_tienda', estadoIA: 'no_usada', datos: null };
    if (cache) ctx.waitUntil(cache.put(claveCache, new Response(JSON.stringify(informe), { headers: { 'Cache-Control': `max-age=${CACHE_SEGUNDOS}` } })));
    return responder(informe);
  }

  let estadoIA: InformeProducto['estadoIA'] = 'no_configurada';
  let datosIA = null;
  if (env.AI) {
    datosIA = await pedirDatosIA(env.AI, htmlATexto(pagina.html));
    estadoIA = datosIA ? 'ok' : 'no_disponible';
  }

  const informe: InformeProducto = { estadoPagina: 'leida', estadoIA, datos: combinarDatos(estructurados, datosIA) };

  // Solo se guarda si la IA respondió (o no hacía falta): así un fallo puntual no se repite.
  if (cache && estadoIA !== 'no_disponible') {
    ctx.waitUntil(
      cache.put(claveCache, new Response(JSON.stringify(informe), { headers: { 'Cache-Control': `max-age=${CACHE_SEGUNDOS}` } })),
    );
  }
  return responder(informe);
}

async function sha256(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function responder(informe: InformeProducto): Response {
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
