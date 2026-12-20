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
import { claveCliente, error, json, LimitePeticiones, leerPeticionJson, sha256 } from './http';
import { detectarPublicidad, textoParaPublicidad } from './publicidad';
import { descargarPagina, esDireccionPublica, extraerDatosEstructurados, htmlATexto, limpiarEnlace, pareceTienda } from './pagina';

export interface EnvProducto {
  AI?: ServicioIA;
}

const CACHE_SEGUNDOS = 6 * 60 * 60;
// Leer una página gasta cuota de IA: 12 por minuto y persona.
const limite = new LimitePeticiones(12, 60_000);

export async function analizarProducto(
  request: Request,
  env: EnvProducto,
  ctx: Pick<ExecutionContext, 'waitUntil'>,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  const espera = limite.comprobar(claveCliente(request));
  if (espera > 0) return error(429, 'demasiadas peticiones', { 'Retry-After': String(espera) });

  const datos = await leerPeticionJson(request, 4096);
  if (datos instanceof Response) return datos;

  let enlace: URL;
  try {
    if (typeof datos.enlace !== 'string' || datos.enlace.length > 4096) throw new Error();
    enlace = limpiarEnlace(new URL(datos.enlace));
  } catch {
    return error(400, 'enlace no válido');
  }
  if (!esDireccionPublica(enlace)) return responder({ estadoPagina: 'no_valida', estadoIA: 'no_usada', datos: null });

  const huella = await sha256(enlace.href);
  const enMemoria = recuperar(huella);
  if (enMemoria) return responder(enMemoria);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const claveCache = new Request(`https://cache.defensa.invalid/producto/${huella}`);
  const guardado = await cache?.match(claveCache);
  if (guardado) return responder(await guardado.json<InformeProducto>());

  const guardar = (informe: InformeProducto) => {
    recordar(huella, informe);
    if (cache) {
      const copia = new Response(JSON.stringify(informe), { headers: { 'Cache-Control': `max-age=${CACHE_SEGUNDOS}` } });
      ctx.waitUntil(cache.put(claveCache, copia));
    }
  };

  const pagina = await descargarPagina(enlace, { fetcher });
  if (pagina.estado !== 'ok') return responder({ estadoPagina: pagina.estado, estadoIA: 'no_usada', datos: null });

  const estructurados = extraerDatosEstructurados(pagina.html);
  const publicidad = detectarPublicidad(textoParaPublicidad(pagina.html));

  // Si no es una tienda (una noticia, un banco, una web pública…), no se gasta la IA.
  // Las pistas de publicidad sí se devuelven: una falsa noticia que vende algo no parece tienda.
  if (!pareceTienda(pagina.html, estructurados)) {
    const informe: InformeProducto = { estadoPagina: 'no_es_tienda', estadoIA: 'no_usada', datos: null, publicidad };
    guardar(informe);
    return responder(informe);
  }

  let estadoIA: InformeProducto['estadoIA'] = 'no_configurada';
  let datosIA = null;
  if (env.AI) {
    datosIA = await pedirDatosIA(env.AI, htmlATexto(pagina.html));
    estadoIA = datosIA ? 'ok' : 'no_disponible';
  }

  const informe: InformeProducto = { estadoPagina: 'leida', estadoIA, datos: combinarDatos(estructurados, datosIA), publicidad };

  // Solo se guarda si la IA respondió (o no hacía falta): así un fallo puntual no se repite.
  if (estadoIA !== 'no_disponible') guardar(informe);
  return responder(informe);
}

function responder(informe: InformeProducto): Response {
  return json(informe);
}

/**
 * Copia en memoria de los últimos resultados. La caché de Cloudflare no funciona
 * en direcciones *.workers.dev; esta sí, aunque solo dentro de cada copia del Worker.
 */
const memoria = new Map<string, { informe: InformeProducto; caduca: number }>();
const MAX_MEMORIA = 300;

function recordar(clave: string, informe: InformeProducto): void {
  if (memoria.size >= MAX_MEMORIA) memoria.delete(memoria.keys().next().value!);
  memoria.set(clave, { informe, caduca: Date.now() + CACHE_SEGUNDOS * 1000 });
}

function recuperar(clave: string): InformeProducto | null {
  const guardado = memoria.get(clave);
  if (!guardado) return null;
  if (guardado.caduca < Date.now()) {
    memoria.delete(clave);
    return null;
  }
  return guardado.informe;
}

/**
 * POST /api/producto-texto — cuando una tienda no deja leer su página, la persona
 * puede enviar una captura. El móvil saca el texto (OCR) y aquí solo llega ese
 * texto: se buscan pistas de publicidad y la IA saca los datos. No se guarda nada.
 */
const limiteTexto = new LimitePeticiones(6, 60_000);
const MAX_TEXTO_CAPTURA = 9000;

export async function analizarTextoProducto(request: Request, env: EnvProducto): Promise<Response> {
  const espera = limiteTexto.comprobar(claveCliente(request));
  if (espera > 0) return error(429, 'demasiadas peticiones', { 'Retry-After': String(espera) });

  const datos = await leerPeticionJson(request, 40_000);
  if (datos instanceof Response) return datos;
  if (typeof datos.texto !== 'string' || datos.texto.trim().length < 20) return error(400, 'texto no válido');
  const texto = datos.texto.slice(0, MAX_TEXTO_CAPTURA);

  const publicidad = detectarPublicidad(texto);
  if (!env.AI) return responder({ estadoPagina: 'leida', estadoIA: 'no_configurada', datos: null, publicidad });
  const datosIA = await pedirDatosIA(env.AI, texto);
  return responder({
    estadoPagina: 'leida',
    estadoIA: datosIA ? 'ok' : 'no_disponible',
    datos: datosIA ? combinarDatos({}, datosIA) : null,
    publicidad,
  });
}

/** Solo para las pruebas. */
export function olvidarMemoriaProductos(): void {
  memoria.clear();
}
