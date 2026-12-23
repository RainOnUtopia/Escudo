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
import { combinarDatos, pagosEnTexto, pedirDatosIA, soloLoQueDice, type ServicioIA } from './ia';
import { claveCliente, error, json, LimitePeticiones, leerPeticionJson, sha256 } from './http';
import {
  buscarPaginasCondiciones,
  buscarSelloConfianza,
  detectarPlataforma,
  detectarTecnicas,
  etiquetasDeCodigo,
  nombresDelSitio,
} from './condiciones';
import { detectarPublicidad, textoParaPublicidad } from './publicidad';
import { descargarPagina, esDireccionPublica, extraerDatosEstructurados, fotoProducto, hayPrecio, htmlATexto, limpiarEnlace, opinionesSospechosas, pareceTienda } from './pagina';

export interface EnvProducto {
  AI?: ServicioIA;
  VERSION?: { id: string };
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

  const huella = await sha256(`${env.VERSION?.id ?? ''} ${enlace.href}`);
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
  // Principio y final de la página: ahí están los scripts de la cabecera y los enlaces del pie.
  const recorte = pagina.html.length <= 300_000 ? pagina.html : `${pagina.html.slice(0, 150_000)}\n${pagina.html.slice(-150_000)}`;
  const bajo = recorte.toLowerCase();
  const codigo = etiquetasDeCodigo(bajo);
  const plataforma = detectarPlataforma(pagina.html, codigo);
  const extra = {
    publicidad,
    plataforma,
    tecnicas: detectarTecnicas(pagina.html, codigo),
    urlFinal: pagina.url.href,
    paginasCondiciones: buscarPaginasCondiciones(recorte, pagina.url, plataforma, bajo),
    selloConfianzaOnline: buscarSelloConfianza(recorte, bajo),
    nombresSitio: nombresDelSitio(pagina.html),
    opiniones: opinionesSospechosas(pagina.html),
    imagen: fotoProducto(pagina.html, pagina.url),
  };

  // Si no es una tienda (una noticia, un banco, una web pública…), no se gasta la IA.
  // Las pistas de publicidad sí se devuelven: una falsa noticia que vende algo no parece tienda.
  // Y si además enseña un precio, está vendiendo: se lee el producto igual que en cualquier tienda.
  if (!pareceTienda(pagina.html, estructurados) && !(publicidad.length > 0 && hayPrecio(pagina.html))) {
    const informe: InformeProducto = { estadoPagina: 'no_es_tienda', estadoIA: 'no_usada', datos: null, ...extra };
    guardar(informe);
    return responder(informe);
  }

  let estadoIA: InformeProducto['estadoIA'] = 'no_configurada';
  let datosIA = null;
  if (env.AI) {
    const texto = htmlATexto(pagina.html);
    datosIA = await pedirDatosIA(env.AI, texto);
    estadoIA = datosIA ? 'ok' : 'no_disponible';
    if (datosIA) datosIA = soloLoQueDice(datosIA, texto);
  }

  const datosProducto = combinarDatos(estructurados, datosIA);
  if (datosProducto) datosProducto.formasPago = [...new Set([...datosProducto.formasPago, ...pagosEnTexto(htmlATexto(pagina.html, 30000))])];
  const informe: InformeProducto = { estadoPagina: 'leida', estadoIA, datos: datosProducto, ...extra };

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

/** Solo para las pruebas. */
export function olvidarMemoriaProductos(): void {
  memoria.clear();
}
