/**
 * Lectura segura de la página de un producto.
 *
 * El servidor visita páginas que elige cualquier persona, así que todo aquí
 * está pensado contra abusos: solo dominios públicos, redirecciones revisadas
 * una a una, límites de tamaño y tiempo, y nada de cookies ni credenciales.
 */
import { parse } from 'tldts';
import type { DatosCompra, IndicioOpiniones } from '../src/lib/compras/tipos';

/** Parámetros de seguimiento que se quitan antes de visitar o guardar un enlace. */
const SEGUIMIENTO = /^(utm_|gad_|gclid$|gclsrc$|gbraid$|wbraid$|dclid$|fbclid$|msclkid$|ttclid$|twclid$|igshid$|yclid$|mc_|_hs|_ga$|_gl$|spm$|scm$|gsattrs$|ref_?$|aff|clickid$|irclickid$)/i;

/** Quita los parámetros de seguimiento y el fragmento (#…) de un enlace. */
export function limpiarEnlace(url: URL): URL {
  const limpio = new URL(url.href);
  limpio.hash = '';
  for (const clave of [...limpio.searchParams.keys()]) {
    if (SEGUIMIENTO.test(clave)) limpio.searchParams.delete(clave);
  }
  return limpio;
}

/**
 * ¿Es una dirección web pública a la que se puede ir sin riesgo?
 * Bloquea IPs, nombres internos y puertos no estándar (protección SSRF).
 */
export function esDireccionPublica(url: URL): boolean {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== '443' && url.port !== '80') return false;
  const datos = parse(url.hostname);
  return Boolean(!datos.isIp && datos.domain && datos.isIcann);
}

export type ResultadoDescarga =
  | { estado: 'ok'; html: string; url: URL }
  | { estado: 'bloqueada' | 'no_valida' | 'error' };

const MAX_REDIRECCIONES = 3;
// 1 MB basta para los datos del producto y mantiene la CPU por debajo del límite gratuito (10 ms).
const MAX_BYTES = 1_000_000;

/** Descarga el HTML de la página, siguiendo como mucho 3 redirecciones revisadas. */
export async function descargarPagina(
  inicial: URL,
  opciones: { tiempoMs?: number; fetcher?: typeof fetch; json?: boolean; maxBytes?: number } = {},
): Promise<ResultadoDescarga> {
  const tiempoMs = opciones.tiempoMs ?? 7000;
  const tipo = opciones.json ? 'json' : 'html';
  const pedir = opciones.fetcher ?? fetch;
  let actual = inicial;

  for (let salto = 0; salto <= MAX_REDIRECCIONES; salto++) {
    if (!esDireccionPublica(actual)) return { estado: 'no_valida' };
    let respuesta: Response;
    try {
      respuesta = await pedir(actual.href, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          // Nos identificamos con honestidad: no nos hacemos pasar por un navegador.
          'User-Agent': 'Mozilla/5.0 (compatible; DefensaBot/0.2; +https://github.com/RainOnUtopia/Escudo)',
          Accept: opciones.json ? 'application/json' : 'text/html,application/xhtml+xml',
          'Accept-Language': 'es-ES,es;q=0.9',
        },
        signal: AbortSignal.timeout(tiempoMs),
      });
    } catch {
      return { estado: 'error' };
    }

    if (respuesta.status >= 300 && respuesta.status < 400) {
      const destino = respuesta.headers.get('Location');
      if (!destino) return { estado: 'error' };
      try {
        actual = new URL(destino, actual);
      } catch {
        return { estado: 'no_valida' };
      }
      continue;
    }

    if (respuesta.status === 401 || respuesta.status === 403 || respuesta.status === 429) {
      return { estado: 'bloqueada' };
    }
    if (!respuesta.ok) return { estado: 'error' };
    if (!(respuesta.headers.get('Content-Type') ?? '').includes(tipo)) return { estado: 'no_valida' };

    const html = await leerConLimite(respuesta, Math.min(opciones.maxBytes ?? MAX_BYTES, MAX_BYTES));
    return html === null ? { estado: 'error' } : { estado: 'ok', html, url: actual };
  }
  return { estado: 'error' };
}

/** Lee el cuerpo como texto sin pasar de un número de bytes. */
async function leerConLimite(respuesta: Response, maxBytes: number): Promise<string | null> {
  if (!respuesta.body) return null;
  const lector = respuesta.body.getReader();
  const decodificador = new TextDecoder();
  let texto = '';
  let total = 0;
  try {
    while (true) {
      const { done, value } = await lector.read();
      if (done) break;
      total += value.byteLength;
      texto += decodificador.decode(value, { stream: true });
      if (total >= maxBytes) {
        await lector.cancel();
        break;
      }
    }
    return texto + decodificador.decode();
  } catch {
    return null;
  }
}

/* ---------- Preparación del HTML (lineal y con topes) ---------- */

/**
 * El plan gratuito de Workers permite unos 10 ms de CPU por petición, y una página
 * puede traer HTML hostil (miles de etiquetas sin cerrar) pensado para bloquear
 * expresiones regulares. Por eso el HTML se recorre UNA vez, con indexOf, y el
 * resto del trabajo se hace sobre trozos pequeños:
 *   - cabeza: hasta </head> (máx. 200 KB), para las etiquetas meta;
 *   - jsonLd: los bloques de datos estructurados (máx. 10, 200 KB cada uno);
 *   - cuerpo: el HTML sin scripts, estilos ni comentarios (máx. 300 KB).
 */
export interface HtmlPreparado {
  cabeza: string;
  jsonLd: string[];
  cuerpo: string;
  /** Texto visible ya calculado (máx. 30.000 caracteres), para no repetir el trabajo. */
  texto?: string;
}

const MAX_CABEZA = 100_000;
const MAX_CUERPO = 150_000;
const MAX_JSONLD = 200_000;
const MAX_ESCANEO = 600_000;
// La cabecera no se salta: dentro suele ir el JSON-LD (los scripts sí se saltan).
const OMITIR = ['script', 'style', 'noscript', 'svg', 'template', 'iframe', 'title'];
const PRIMERAS = new Set(OMITIR.map((t) => t[0]));

let ultimo: { html: string; preparado: HtmlPreparado } | null = null;

export function prepararHtml(html: string): HtmlPreparado {
  if (ultimo && ultimo.html === html) return ultimo.preparado;
  // Solo se pasa a minúsculas el principio: el cuerpo útil está ahí y así no se
  // copia un documento entero de 2 MB.
  const bajo = html.slice(0, MAX_ESCANEO).toLowerCase();
  const finCabeza = bajo.indexOf('</head');
  const cabeza = html.slice(0, Math.min(finCabeza === -1 ? MAX_CABEZA : finCabeza, MAX_CABEZA));

  // 1. Datos estructurados: se salta de «<script» en «<script» por todo el documento
  //    (en minúsculas, que es lo habitual; también se prueba «<SCRIPT»).
  const jsonLd: string[] = [];
  for (const [abre, cierra] of [['<script', '</script'], ['<SCRIPT', '</SCRIPT']] as const) {
    for (let j = html.indexOf(abre); j !== -1 && jsonLd.length < 10; j = html.indexOf(abre, j + 7)) {
      const finApertura = html.indexOf('>', j);
      if (finApertura === -1) break;
      if (finApertura - j > 500 || !html.slice(j, finApertura).toLowerCase().includes('ld+json')) continue;
      const cierre = html.indexOf(cierra, finApertura);
      if (cierre === -1) break;
      if (cierre - finApertura - 1 <= MAX_JSONLD) jsonLd.push(html.slice(finApertura + 1, cierre));
      j = cierre;
    }
  }

  // 2. Cuerpo sin scripts, estilos ni comentarios, hasta un tamaño máximo.
  const cuerpo = cuerpoSinScripts(html, bajo);
  const preparado: HtmlPreparado = { cabeza, jsonLd, cuerpo };
  ultimo = { html, preparado };
  return preparado;
}


/**
 * HTML sin scripts, estilos ni comentarios, hasta MAX_CUERPO caracteres.
 * `bajo` es el mismo trozo de `html` (desde el principio) en minúsculas.
 */
export function cuerpoSinScripts(html: string, bajo = html.slice(0, MAX_ESCANEO).toLowerCase()): string {
  const trozos: string[] = [];
  let tamano = 0;
  let i = 0;
  while (i < bajo.length && tamano < MAX_CUERPO) {
    const abre = bajo.indexOf('<', i);
    if (abre === -1) {
      trozos.push(html.slice(i, bajo.length));
      break;
    }
    if (abre > i) {
      trozos.push(html.slice(i, abre));
      tamano += abre - i;
    }
    if (bajo.startsWith('<!--', abre)) {
      const fin = bajo.indexOf('-->', abre + 4);
      i = fin === -1 ? bajo.length : fin + 3;
      continue;
    }
    const nombre = PRIMERAS.has(bajo[abre + 1] ?? '')
      ? OMITIR.find((t) => bajo.startsWith(t, abre + 1) && ' \t\n\r>/'.includes(bajo[abre + 1 + t.length] ?? '>'))
      : undefined;
    if (nombre) {
      const cierre = bajo.indexOf(`</${nombre}`, abre);
      // Sin cierre: se descarta el resto (así un «<script>» suelto no obliga a buscar mil veces).
      if (cierre === -1) break;
      const finCierre = bajo.indexOf('>', cierre);
      i = finCierre === -1 ? bajo.length : finCierre + 1;
      continue;
    }
    const fin = bajo.indexOf('>', abre);
    if (fin === -1) break;
    trozos.push(html.slice(abre, fin + 1));
    tamano += fin + 1 - abre;
    i = fin + 1;
  }
  return trozos.join('').slice(0, MAX_CUERPO);
}

/* ---------- Datos estructurados (schema.org en JSON-LD y etiquetas meta) ---------- */

type Obj = Record<string, unknown>;

/** Datos fiables que la propia tienda publica en formato estándar para buscadores. */
export function extraerDatosEstructurados(html: string): Partial<DatosCompra> {
  const resultado: Partial<DatosCompra> = {};
  const { cabeza, jsonLd, cuerpo } = prepararHtml(html);
  const producto = buscarProducto(jsonLd);

  if (producto) {
    const nombre = texto(producto.name);
    if (nombre) resultado.producto = nombre;

    const ofertas = lista(producto.offers);
    const oferta = ofertas[0];
    if (oferta) {
      const precio = numero(oferta.price ?? oferta.lowPrice);
      if (precio !== null) resultado.precio = precio;
      const moneda = texto(oferta.priceCurrency);
      if (moneda) resultado.moneda = moneda;
      const vendedor = esObj(oferta.seller) ? texto(oferta.seller.name) : null;
      if (vendedor) resultado.vendedor = vendedor;

      const envio = lista(oferta.shippingDetails)[0];
      if (envio) {
        const coste = esObj(envio.shippingRate) ? numero(envio.shippingRate.value) : null;
        if (coste !== null) resultado.gastosEnvio = coste;
        const plazo = esObj(envio.deliveryTime) ? envio.deliveryTime : null;
        if (plazo) {
          const manipulado = esObj(plazo.handlingTime) ? plazo.handlingTime : {};
          const transporte = esObj(plazo.transitTime) ? plazo.transitTime : {};
          const min = (numero(manipulado.minValue) ?? 0) + (numero(transporte.minValue) ?? 0);
          const max = (numero(manipulado.maxValue) ?? 0) + (numero(transporte.maxValue) ?? 0);
          if (max > 0) {
            resultado.entregaDiasMin = min || null;
            resultado.entregaDiasMax = max;
          }
        }
      }

      const devolucion = esObj(oferta.hasMerchantReturnPolicy) ? oferta.hasMerchantReturnPolicy : null;
      const dias = devolucion ? numero(devolucion.merchantReturnDays) : null;
      if (dias !== null) resultado.devolucionDias = dias;
    }

    const nota = esObj(producto.aggregateRating) ? producto.aggregateRating : null;
    if (nota) {
      const valor = numero(nota.ratingValue);
      const mejor = numero(nota.bestRating) ?? 5;
      if (valor !== null && mejor > 0) resultado.notaProducto = Math.round((valor / mejor) * 5 * 10) / 10;
      const cuantas = numero(nota.reviewCount) ?? numero(nota.ratingCount);
      if (cuantas !== null) resultado.opinionesProducto = cuantas;
    }
  }

  // Etiquetas meta (Open Graph y similares) como respaldo.
  if (resultado.producto === undefined) {
    const titulo = meta(cabeza, 'og:title');
    if (titulo) resultado.producto = titulo;
  }
  if (resultado.precio === undefined) {
    const precio = numero(meta(cabeza, 'product:price:amount') ?? meta(cabeza, 'og:price:amount'));
    if (precio !== null) resultado.precio = precio;
  }
  if (resultado.moneda === undefined) {
    const moneda = meta(cabeza, 'product:price:currency') ?? meta(cabeza, 'og:price:currency');
    if (moneda) resultado.moneda = moneda;
  }

  // Microdatos (itemprop), que usan muchas tiendas hechas con PrestaShop, Magento, etc.
  if (resultado.precio === undefined) {
    const precio = numero(itemprop(cuerpo, 'price') ?? itemprop(cuerpo, 'lowPrice'));
    if (precio !== null) resultado.precio = precio;
  }
  if (resultado.moneda === undefined) {
    const moneda = itemprop(cuerpo, 'priceCurrency');
    if (moneda) resultado.moneda = moneda;
  }
  if (resultado.notaProducto === undefined) {
    const nota = numero(itemprop(cuerpo, 'ratingValue'));
    const mejor = numero(itemprop(cuerpo, 'bestRating')) ?? 5;
    if (nota !== null && mejor > 0) resultado.notaProducto = Math.round((nota / mejor) * 5 * 10) / 10;
  }
  if (resultado.opinionesProducto === undefined) {
    const cuantas = numero(itemprop(cuerpo, 'reviewCount') ?? itemprop(cuerpo, 'ratingCount'));
    if (cuantas !== null) resultado.opinionesProducto = cuantas;
  }
  return resultado;
}

/**
 * Opiniones con aspecto de inventadas, en los datos que la página publica para los
 * buscadores. Las opiniones reales siempre tienen alguna nota baja y fechas variadas.
 */
export function opinionesSospechosas(html: string): IndicioOpiniones[] {
  const producto = buscarProducto(prepararHtml(html).jsonLd);
  if (!producto) return [];
  const indicios: IndicioOpiniones[] = [];

  const opiniones = lista(producto.review).slice(0, 100);
  const notas: number[] = [];
  const fechas: string[] = [];
  for (const o of opiniones) {
    const nota = esObj(o.reviewRating) ? o.reviewRating : null;
    if (nota) {
      const valor = numero(nota.ratingValue);
      const mejor = numero(nota.bestRating) ?? 5;
      if (valor !== null && mejor > 0) notas.push((valor / mejor) * 5);
    }
    const fecha = texto(o.datePublished);
    if (fecha && /^\d{4}-\d{2}-\d{2}/.test(fecha)) fechas.push(fecha.slice(0, 10));
  }
  if (notas.length >= 5 && notas.every((n) => n >= 4.95)) indicios.push('todas-cinco');
  if (fechas.length >= 5) {
    const veces = new Map<string, number>();
    for (const f of fechas) veces.set(f, (veces.get(f) ?? 0) + 1);
    if (Math.max(...veces.values()) / fechas.length >= 0.8) indicios.push('mismo-dia');
  }

  const resumen = esObj(producto.aggregateRating) ? producto.aggregateRating : null;
  if (resumen) {
    const valor = numero(resumen.ratingValue);
    const mejor = numero(resumen.bestRating) ?? 5;
    const cuantas = numero(resumen.reviewCount) ?? numero(resumen.ratingCount);
    if (valor !== null && mejor > 0 && valor / mejor >= 0.999 && cuantas !== null && cuantas >= 50) indicios.push('nota-perfecta');
  }
  return indicios;
}

/** Valor de un microdato: su atributo content o, si no tiene, el texto que contiene. */
function itemprop(html: string, nombre: string): string | null {
  if (!html.includes('itemprop')) return null;
  // Cuantificadores con tope: el tiempo crece en línea recta aunque el HTML sea hostil.
  const etiqueta = html.match(new RegExp(`<[a-z]{1,10}[^>]{0,1000}\\sitemprop=["']${nombre}["'][^>]{0,1000}>([^<]{0,200})`, 'i'));
  if (!etiqueta) return null;
  const contenido = etiqueta[0].match(/\scontent=["']([^"']{0,200})["']/i)?.[1] ?? etiqueta[1] ?? '';
  return decodificarEntidades(contenido).trim() || null;
}

const BOTON_COMPRA =
  /(añadir|agregar|afegir) (al carrito|a la cesta|a la bolsa|a la cistella)|comprar (ahora|ya)|(pedir|pagar|cómpralo|compralo) ahora|(realizar|hacer|completar|finalizar|confirmar) (el |tu |mi |un )?pedido|resumen del pedido|order (now|summary)|place (your )?order|add to (cart|bag|basket)|buy (it )?now|finalizar (la )?compra|ir a la caja|checkout/i;
const PRECIO = /(\d{1,3}([.,\s]\d{3})*[.,]\d{2}|\d+)\s?(€|eur\b)|[€$£]\s?\d/i;

/**
 * ¿Es la página de un producto o de una tienda? Así solo se gasta la IA cuando
 * tiene sentido, sea cual sea la tienda (conocida o no).
 */
export function pareceTienda(html: string, estructurados: Partial<DatosCompra>): boolean {
  if (estructurados.precio !== undefined || estructurados.opinionesProducto !== undefined) return true;
  if (/product/i.test(meta(prepararHtml(html).cabeza, 'og:type') ?? '')) return true;
  const texto = htmlATexto(html, 30000);
  return BOTON_COMPRA.test(texto) && PRECIO.test(texto);
}

/** ¿Enseña algún precio? */
export function hayPrecio(html: string): boolean {
  return PRECIO.test(htmlATexto(html, 30000));
}

/** Foto principal del producto (dirección pública https), para buscarla en otras webs. */
export function fotoProducto(html: string, base: URL): string | null {
  const { cabeza, jsonLd } = prepararHtml(html);
  const imagen = buscarProducto(jsonLd)?.image;
  const primera = Array.isArray(imagen) ? imagen[0] : imagen;
  const candidata = texto(esObj(primera) ? primera.url : primera) ?? meta(cabeza, 'og:image');
  if (!candidata || candidata.length > 1000) return null;
  try {
    const url = new URL(candidata, base);
    return url.protocol === 'https:' && esDireccionPublica(url) ? url.href : null;
  } catch {
    return null;
  }
}

function buscarProducto(bloques: string[]): Obj | null {
  for (const bloque of bloques) {
    let datos: unknown;
    try {
      datos = JSON.parse(decodificarEntidades(bloque).trim());
    } catch {
      continue;
    }
    const encontrado = recorrer(datos, 0);
    if (encontrado) return encontrado;
  }
  return null;
}

function recorrer(valor: unknown, profundidad: number): Obj | null {
  if (profundidad > 6) return null;
  if (Array.isArray(valor)) {
    for (const elemento of valor) {
      const r = recorrer(elemento, profundidad + 1);
      if (r) return r;
    }
    return null;
  }
  if (!esObj(valor)) return null;
  const tipo = valor['@type'];
  const tipos = Array.isArray(tipo) ? tipo : [tipo];
  if (tipos.some((t) => t === 'Product' || t === 'ProductGroup')) return valor;
  for (const clave of ['@graph', 'mainEntity', 'itemListElement', 'item']) {
    if (clave in valor) {
      const r = recorrer(valor[clave], profundidad + 1);
      if (r) return r;
    }
  }
  return null;
}

const MAX_METAS = 400;

/** Contenido de una etiqueta meta. Recorre las etiquetas una vez, en trozos pequeños (también con HTML hostil). */
export function meta(html: string, nombre: string): string | null {
  const buscado = nombre.toLowerCase();
  let vistas = 0;
  for (let i = html.search(/<meta\b/i); i !== -1 && vistas < MAX_METAS; vistas++) {
    const siguiente = html.indexOf('<', i + 1);
    const fin = siguiente === -1 ? html.length : siguiente;
    const etiqueta = html.slice(i, Math.min(fin, i + 1500));
    if (/^<meta\b/i.test(etiqueta) && etiqueta.toLowerCase().includes(buscado)) {
      const clave = etiqueta.match(/\s(?:property|name)\s?=\s?["']([^"']{1,100})["']/i)?.[1];
      const valor = etiqueta.match(/\scontent\s?=\s?(?:"([^"]{0,1000})"|'([^']{0,1000})')/i);
      const contenido = (valor?.[1] ?? valor?.[2] ?? '').slice(0, 500);
      if (clave?.toLowerCase() === buscado && contenido) return decodificarEntidades(contenido).trim() || null;
    }
    i = siguienteMeta(html, fin);
  }
  return null;
}

function siguienteMeta(html: string, desde: number): number {
  const a = html.indexOf('<meta', desde);
  const b = html.indexOf('<META', desde);
  return a === -1 ? b : b === -1 ? a : Math.min(a, b);
}

/* ---------- Texto visible ---------- */

/** Convierte el HTML en texto plano legible, recortado a un máximo de caracteres. */
export function htmlATexto(html: string, maxCaracteres = 9000): string {
  const preparado = prepararHtml(html);
  if (preparado.texto === undefined) {
    const titulo = preparado.cabeza.match(/<title[^>]{0,200}>([^<]{0,300})/i)?.[1] ?? '';
    const descripcion = meta(preparado.cabeza, 'description') ?? meta(preparado.cabeza, 'og:description') ?? '';
    // El cuerpo ya viene sin scripts ni comentarios y con un tamaño máximo.
    const cuerpo = preparado.cuerpo
      .replace(/<\/?(br|p|div|li|ul|ol|h[1-6]|tr|td|th|section|article|nav|header|footer|main|aside|button|label|dd|dt)\b[^>]{0,2000}>/gi, '\n')
      .replace(/<[^>]{0,2000}>/g, ' ');
    const lineas = decodificarEntidades(`${titulo}\n${descripcion}\n${cuerpo}`)
      .split('\n')
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter((l) => l.length > 1);
    // Quita líneas repetidas (menús, pies de página…).
    const vistas = new Set<string>();
    const unicas = lineas.filter((l) => (vistas.has(l) ? false : (vistas.add(l), true)));
    preparado.texto = unicas.join('\n').slice(0, 30000);
  }
  return preparado.texto.slice(0, maxCaracteres);
}

const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ',
  uuml: 'ü', ccedil: 'ç', iexcl: '¡', iquest: '¿', laquo: '«', raquo: '»', middot: '·',
};

export function decodificarEntidades(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entera, codigo: string) => {
    if (codigo[0] === '#') {
      const n = codigo[1]?.toLowerCase() === 'x' ? parseInt(codigo.slice(2), 16) : parseInt(codigo.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : entera;
    }
    return ENTIDADES[codigo] ?? entera;
  });
}

/* ---------- Pequeñas utilidades ---------- */

function esObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function lista(v: unknown): Obj[] {
  return (Array.isArray(v) ? v : [v]).filter(esObj);
}
function texto(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? decodificarEntidades(v).replace(/\s+/g, ' ').trim() : null;
}
export function numero(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  // Acepta «1.234,56», «1,234.56», «35,00 €»…
  let limpio = v.replace(/[^\d.,-]/g, '');
  if (/,\d{1,2}$/.test(limpio)) limpio = limpio.replace(/\./g, '').replace(',', '.');
  else limpio = limpio.replace(/,/g, '');
  const n = Number.parseFloat(limpio);
  return Number.isFinite(n) ? n : null;
}
