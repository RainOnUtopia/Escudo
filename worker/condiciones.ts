/**
 * Condiciones de la tienda: envíos, devoluciones, cancelación y quién vende.
 *
 * 1. En la página del producto se buscan los enlaces a sus páginas de condiciones
 *    (solo de la misma web) y pistas técnicas en el código (herramientas de reventa,
 *    contadores de prisa automáticos).
 * 2. POST /api/condiciones lee UNA de esas páginas cada vez (así cada lectura tiene
 *    su propio límite de CPU) y busca en ella, con reglas fijas, lo que importa a quien
 *    compra. La app junta los resultados (src/lib/compras/condiciones.ts).
 * No se usa la IA ni se guarda nada. Todas las expresiones tienen tamaño acotado.
 */
import { parse } from 'tldts';
import type { HallazgoCondiciones, IndicioTecnico, ResultadoPaginaCondiciones } from '../src/lib/compras/tipos';
import { esNifValido, pareceNif } from '../src/lib/compras/nif';
import { claveCliente, error, json, LimitePeticiones, leerPeticionJson } from './http';
import { decodificarEntidades, descargarPagina, esDireccionPublica, htmlATexto, meta, prepararHtml } from './pagina';

/* ---------- 1. En la página del producto ---------- */

type TipoCondiciones = 'devoluciones' | 'envios' | 'legal' | 'condiciones' | 'contacto';

const PALABRAS: Record<TipoCondiciones, string[]> = {
  devoluciones: ['devoluci', 'reembols', 'desistimiento', 'return', 'refund', 'devolver', 'cambios'],
  envios: ['envio', 'envios', 'shipping', 'delivery', 'entrega', 'enviament'],
  legal: ['aviso legal', 'aviso-legal', 'avis legal', 'legal notice', 'legal-notice', 'imprint', 'impressum', 'informacion legal', 'datos de la empresa'],
  condiciones: ['condiciones', 'terminos', 'terms', 'condicions'],
  contacto: ['contacto', 'contact', 'quienes somos', 'quienes-somos', 'sobre nosotros', 'about'],
};
const ORDEN: TipoCondiciones[] = ['devoluciones', 'envios', 'legal', 'condiciones', 'contacto'];
const MAX_PAGINAS = 5;
const MAX_ENLACES_REVISADOS = 3000;

/** Rutas estándar de las tiendas Shopify (existen aunque no estén enlazadas). */
const RUTAS_SHOPIFY: Partial<Record<TipoCondiciones, string>> = {
  devoluciones: '/policies/refund-policy',
  envios: '/policies/shipping-policy',
  legal: '/policies/legal-notice',
  condiciones: '/policies/terms-of-service',
};

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
}

function mismaWeb(a: URL, b: URL): boolean {
  const da = parse(a.hostname).domain ?? a.hostname;
  const db = parse(b.hostname).domain ?? b.hostname;
  return da === db;
}

/** Raíces sin tildes para descartar rápido los enlaces que no interesan. */
const RAICES = [
  'devolu', 'reembols', 'desistim', 'return', 'refund', 'devolver', 'cambios', 'env', 'shipping', 'delivery', 'entrega',
  'legal', 'imprint', 'impressum', 'condic', 'termin', 'térmi', 'terms', 'contact', 'quien', 'quién', 'nosotros', 'about', 'empresa',
];
// Los enlaces de condiciones suelen estar en el pie: se mira primero el final y luego el principio.
const ZONA = 150_000;

/** Enlaces a las páginas de condiciones de la misma web (máx. 5, uno por tipo). */
export function buscarPaginasCondiciones(html: string, base: URL, plataforma: string | null, bajo = html.toLowerCase()): string[] {
  const elegidas = new Map<TipoCondiciones, string>();
  const zonas: [number, number][] =
    bajo.length <= ZONA * 2 ? [[0, bajo.length]] : [[bajo.length - ZONA, bajo.length], [0, ZONA]];
  let revisados = 0;
  for (const [desde, hasta] of zonas) {
    for (let i = bajo.indexOf('<a', desde); i !== -1 && i < hasta && revisados < MAX_ENLACES_REVISADOS; i = bajo.indexOf('<a', i + 2)) {
      const siguiente = bajo[i + 2];
      if (siguiente !== ' ' && siguiente !== '\n' && siguiente !== '\t') continue;
      revisados++;
      const fin = bajo.indexOf('>', i);
      if (fin === -1 || fin - i > 1500) continue;
      const cierre = bajo.indexOf('</a', fin);
      const finTexto = cierre === -1 || cierre - fin > 400 ? fin : cierre;
      // Descarte rápido, antes de trabajar con el enlace.
      const trozo = bajo.slice(i, finTexto);
      if (!RAICES.some((r) => trozo.includes(r))) continue;
      const href = html.slice(i, fin).match(/href\s*=\s*["']([^"'\s>]{1,500})["']/i)?.[1];
      if (!href || href.startsWith('#') || /^(mailto|tel|javascript):/i.test(href)) continue;
      const texto = html.slice(fin + 1, finTexto).replace(/<[^>]{0,300}>/g, ' ');
      let url: URL;
      try {
        url = new URL(decodificarEntidades(href), base);
      } catch {
        continue;
      }
      if ((url.protocol !== 'https:' && url.protocol !== 'http:') || !mismaWeb(url, base)) continue;
      const pista = normalizar(`${decodeURIComponentSeguro(url.pathname)} ${decodificarEntidades(texto)}`);
      if (/privac|cookie/.test(pista)) continue;
      const tipo = ORDEN.find((t) => !elegidas.has(t) && PALABRAS[t].some((p) => pista.includes(p)));
      if (!tipo) continue;
      url.hash = '';
      elegidas.set(tipo, url.href);
      if (elegidas.size === ORDEN.length) break;
    }
  }
  if (plataforma === 'shopify') {
    for (const [tipo, ruta] of Object.entries(RUTAS_SHOPIFY) as [TipoCondiciones, string][]) {
      if (!elegidas.has(tipo)) elegidas.set(tipo, new URL(ruta, base).href);
    }
  }
  return ORDEN.filter((t) => elegidas.has(t))
    .map((t) => elegidas.get(t)!)
    .filter((v, i, todas) => todas.indexOf(v) === i)
    .slice(0, MAX_PAGINAS);
}

function decodeURIComponentSeguro(texto: string): string {
  try {
    return decodeURIComponent(texto);
  } catch {
    return texto;
  }
}

/**
 * Las etiquetas <script> y <link> de la página (y el principio de los scripts en línea):
 * ahí se cargan la plataforma y sus aplicaciones. Buscar solo ahí es mucho más rápido
 * que recorrer todo el documento una vez por cada nombre.
 */
export function etiquetasDeCodigo(bajo: string): string {
  const trozos: string[] = [];
  let tamano = 0;
  for (const etiqueta of ['<script', '<link']) {
    for (let i = bajo.indexOf(etiqueta); i !== -1 && tamano < 200_000; i = bajo.indexOf(etiqueta, i + etiqueta.length)) {
      const fin = bajo.indexOf('>', i);
      if (fin === -1) break;
      const trozo = bajo.slice(i, Math.min(fin + 300, i + 2000));
      trozos.push(trozo);
      tamano += trozo.length;
    }
  }
  return trozos.join('\n');
}

/** Plataforma de la tienda, por su código. */
export function detectarPlataforma(html: string, codigo = etiquetasDeCodigo(html.toLowerCase())): 'shopify' | 'woocommerce' | null {
  // Solo es una pista para elegir qué páginas leer, no una comprobación de seguridad.
  if (/\/\/cdn\.shopify\.com\/|shopify\.theme|[a-z0-9-]\.myshopify\.com\b/.test(codigo)) return 'shopify';
  if (codigo.includes('woocommerce')) return 'woocommerce';
  return null;
}

/**
 * Herramientas que delatan una tienda de reventa (importan productos y opiniones
 * de AliExpress y similares) o que generan avisos de prisa automáticos.
 */
const HERRAMIENTAS_REVENTA = [
  'alireviews', 'ali-reviews', 'ali_reviews', 'opinew', 'rivyo', 'ryviu', 'dsers', 'zendrop', 'cjdropshipping',
  'spocket', 'oberlo', 'autods', 'sellthetrend', 'syncee', 'aliorders', 'dropified',
];
const HERRAMIENTAS_PRISA = [
  'hurrify', 'sales-pop', 'salespop', 'sales_pop', 'fomo.com', 'nudgify', 'stock-countdown', 'stock_countdown',
  'countdown-timer-bar', 'hextom', 'essential-countdown', 'fake-order', 'recent-sales-notification', 'vitals.app',
];

export function detectarTecnicas(html: string, codigo = etiquetasDeCodigo(html.toLowerCase())): IndicioTecnico[] {
  const tecnicas: IndicioTecnico[] = [];
  if (HERRAMIENTAS_REVENTA.some((h) => codigo.includes(h))) tecnicas.push('dropshipping');
  if (HERRAMIENTAS_PRISA.some((h) => codigo.includes(h))) tecnicas.push('urgencia-automatica');
  return tecnicas;
}

/* ---------- Nombre con el que se presenta la web ---------- */

/**
 * Cómo se llama la web a sí misma: nombre del sitio (og:site_name, application-name),
 * la última parte del título («Producto | Tienda») y el texto del logotipo.
 * La app compara estos nombres con las marcas conocidas: una tienda falsa de Lidl se
 * llama «Lidl» aunque su dirección no lo diga.
 */
export function nombresDelSitio(html: string, bajo = html.slice(0, 150_000).toLowerCase()): string[] {
  const { cabeza } = prepararHtml(html);
  const nombres: string[] = [];
  const anadir = (valor: string | null | undefined) => {
    const limpio = decodificarEntidades(valor ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (limpio.length >= 2 && !nombres.includes(limpio)) nombres.push(limpio);
  };
  anadir(meta(cabeza, 'og:site_name'));
  anadir(meta(cabeza, 'application-name'));
  const titulo = cabeza.match(/<title[^>]{0,200}>([^<]{1,300})/i)?.[1] ?? '';
  const partes = decodificarEntidades(titulo).split(/\s[|\-–—·:]\s/);
  if (partes.length > 1) anadir(partes[partes.length - 1]);
  // Logotipo: las dos primeras imágenes cuyo nombre, clase o id dicen «logo».
  let vistos = 0;
  for (let i = bajo.indexOf('<img'); i !== -1 && i < 150_000 && vistos < 2; i = bajo.indexOf('<img', i + 4)) {
    const fin = bajo.indexOf('>', i);
    if (fin === -1 || fin - i > 1500) continue;
    const etiqueta = html.slice(i, fin);
    if (!/logo/i.test(etiqueta)) continue;
    vistos++;
    anadir(etiqueta.match(/\balt\s*=\s*["']([^"']{1,120})["']/i)?.[1]?.replace(/\blogo(tipo)?\b/gi, ''));
  }
  return nombres.slice(0, 4);
}

/* ---------- Sello de Confianza Online ---------- */

const FICHA_SELLO = /^https:\/\/www\.confianzaonline\.es\/empresas\/[a-z0-9._-]{1,80}(\/[a-z0-9._-]{1,80})?\.htm$/i;

/** ¿Muestra la página el sello de Confianza Online? Devuelve el enlace a su ficha, si lo tiene. */
export function buscarSelloConfianza(html: string, bajo = html.toLowerCase()): { enlace: string | null } | null {
  const i = bajo.indexOf('confianzaonline');
  if (i === -1) return null;
  const enlace = html.match(/https?:\/\/(www\.)?confianzaonline\.es\/empresas\/[A-Za-z0-9._\/-]{1,160}?\.htm/i)?.[0] ?? null;
  const normalizado = enlace ? enlace.replace(/^http:/i, 'https:').replace('//confianzaonline', '//www.confianzaonline') : null;
  return { enlace: normalizado && FICHA_SELLO.test(normalizado) ? normalizado : null };
}

/**
 * Comprueba la adhesión en el buscador público de Confianza Online (por dominio) y,
 * si la tienda enlaza a una ficha, que esa ficha exista.
 */
export async function comprobarSello(request: Request, fetcher: typeof fetch = fetch): Promise<Response> {
  const espera = limite.comprobar(claveCliente(request));
  if (espera > 0) return error(429, 'demasiadas peticiones', { 'Retry-After': String(espera) });
  const datos = await leerPeticionJson(request, 2048);
  if (datos instanceof Response) return datos;
  let origen: URL;
  try {
    if (typeof datos.origen !== 'string') throw new Error();
    origen = new URL(datos.origen);
  } catch {
    return error(400, 'enlace no válido');
  }
  const ficha = typeof datos.enlace === 'string' && FICHA_SELLO.test(datos.enlace) ? new URL(datos.enlace) : null;
  const dominio = parse(origen.hostname).domain;
  if (!dominio) return error(400, 'enlace no válido');

  const busqueda = new URL('https://www.confianzaonline.es/quienes-somos/empresas-adheridas/');
  busqueda.searchParams.set('categoria', 'Todos');
  busqueda.searchParams.set('url', dominio);
  const [resultado, pagFicha] = await Promise.all([
    descargarPagina(busqueda, { fetcher, tiempoMs: 5000, maxBytes: 400_000 }),
    ficha ? descargarPagina(ficha, { fetcher, tiempoMs: 5000, maxBytes: 200_000 }) : Promise.resolve(null),
  ]);
  if (resultado.estado !== 'ok') return json(VACIO);
  const encontrada = /confianzaonline\.es\/empresas\/[a-z0-9._\/-]{1,160}\.htm/i.test(resultado.html.split('Listado de adheridos')[1] ?? '');
  const sinResultados = /no hay resultados/i.test(resultado.html);
  // La ficha enlazada existe si carga y no nos manda a otra página.
  const fichaValida = pagFicha?.estado === 'ok' && pagFicha.url.pathname === ficha?.pathname;

  let hallazgos: HallazgoCondiciones[] = [];
  if (encontrada || fichaValida) hallazgos = ['sello-ok'];
  else if (sinResultados && (!ficha || pagFicha?.estado === 'error' || (pagFicha?.estado === 'ok' && !fichaValida))) hallazgos = ['sello-falso'];
  return json({ ...VACIO, leida: true, hallazgos });
}

/* ---------- 2. Lo que dicen las condiciones ---------- */

const ASIA = '(china|hong ?kong|shenzhen|guangzhou|yiwu|dongguan|shanghai|singapur|singapore|taiwan|vietnam|tailandia|thailand|malasia|malaysia)';
const RE = {
  // «30 días para devolver», «devoluciones en 14 días», «30-day returns»
  diasDevolucion: [
    /(\d{1,3}) dias (naturales |habiles |laborables |hábiles )?(para (devolver|hacer una devolucion|solicitar (una|la) devolucion|desistir)|de (devolucion|desistimiento|garantia de devolucion))/g,
    /(devolucion|devoluciones|devolver|desistimiento|returns?|refunds?)[^.\n]{0,80}?\b(\d{1,3}) ?(dias|days)/g,
    /(\d{1,3})[- ]days? (return|money[- ]back|refund)/g,
  ],
  sinDevoluciones:
    /(no (se )?(aceptan|aceptamos|admiten|admitimos|realizan|realizamos|hacemos) (devoluciones|reembolsos|cambios)|no (se admiten|hay) devoluciones|sin devoluciones|todas las ventas son (finales|definitivas)|venta (final|definitiva)|all sales (are )?final|no (returns|refunds)( or exchanges)?( accepted)?|we (do not|don't) (accept|offer) (returns|refunds))/g,
  excepcionesDevolucion:
    /(personaliz|higien|abiert|precint|desprecint|ropa interior|banador|perecedero|custom|personali[sz]ed|hygien|perishable|underwear|swimwear|digital|descargab|gift card|tarjeta regalo|despues|pasad|transcurrid|fuera del plazo|after|beyond|once the|una vez (pasad|transcurrid)|sale items|rebajad|usad|danad|deteriorad|used|damaged|worn|sin (su )?etiqueta|embalaje original|mal estado)/,
  soloVale:
    /((solo|unicamente|exclusivamente|only)[^.\n]{0,60}(vale|credito (en|de) (la )?tienda|store credit|cupon|coupon)|(reembolso|reembolsamos|refund|refunds)[^.\n]{0,40}(en forma de|como|as|mediante|in the form of) (un |una |a )?(vale|credito|store credit|cupon|coupon|gift card|tarjeta regalo))/g,
  cobranDevolucion:
    /(restocking fee|tasa de reposicion|gastos de reposicion|cargo (de|por) reposicion|gastos de (gestion|tramitacion|manipulacion)[^.\n]{0,50}devoluc|comision[^.\n]{0,30}devoluc|(\d{1,2}) ?% (del (precio|importe|valor|total)[^.\n]{0,30})?(sera|seran|se) (deducid|descontad|retenid|cobrad)|deduct(ed)? (a )?(\d{1,2}) ?%)/g,
  pagasTuDevolucion:
    /((gastos|coste|costes|costos|portes) (de(l)? envio )?(de (la )?)?(devolucion|devolver)[^.\n]{0,70}(cliente|comprador|usted|a tu cargo|a su cargo|correran por tu|correran por su|corren por tu|corren por su|seran por tu|seran por su|asumir)|(customers?|buyers?|you) (is |are |will be )?responsible for (the cost of )?return shipping|return shipping (costs? )?(is|are|will be) (paid by|the responsibility of|at the expense of) the (customer|buyer))/g,
  direccionDevolucion: new RegExp(`(direccion|address|almacen|warehouse|enviar(lo|la|los)? a|send (it |them )?(back )?to|ship (it |them )?back to|return (it |them )?to)[^\\n]{0,150}${ASIA}`, 'g'),
  videoDesembalaje: /((video|grabacion)[^.\n]{0,40}(desembalaje|desempaquetado|unboxing|apertura del paquete|abrir el paquete)|unboxing video|video of (you )?(opening|unboxing))/g,
  sinCancelacion:
    /(no (se )?(puede|pueden|podra|podran|admite|admiten|aceptan|aceptamos) (cancelar|cancelaciones|anular)[^.\n]{0,40}|(orders?|pedidos?) (cannot|can not|can't|no pueden) (be )?(cancell?ed|cancelarse|anularse)[^.\n]{0,40}|no (cancellations|cancelations|cancelaciones)[^.\n]{0,40})/g,
  excepcionesCancelacion: /(una vez|despues de|tras|cuando|ya (ha|haya) sido|once|after|has been|have been|been shipped|enviad|despachad|shipped|dispatched)/,
  envioDesdeAsia: new RegExp(`((enviamos|enviado|enviados|envia|envian|se envian|sale|salen|procede|shipped|ships|dispatched|almacen(es)?|warehouses?|fabrica|factory)[^.\\n]{0,80}${ASIA}|(desde|from) ${ASIA})`, 'g'),
  envioEuropa: /((enviamos|enviado|enviados|se envian|envio|shipped|ships|dispatched|almacen(es)?|warehouses?)[^.\n]{0,60}(desde|from|en|in) (espana|la peninsula|madrid|barcelona|valencia|sevilla|europa|europe|la union europea|the eu|alemania|germany|francia|france|italia|italy|portugal|paises bajos|netherlands))/g,
  rangoDias: /(\d{1,2}) ?(-|a|to|y|and|–) ?(\d{1,2}) (dias|days|business days|working days|dias habiles|dias laborables|semanas|weeks)/g,
  contextoEntrega: /(envio|entrega|delivery|shipping|transit|transito|llega|recib|arriv|deliver)/,
  contextoPreparacion: /(procesamiento|preparacion|processing|handling|preparar|prepara)/,
  plantilla:
    /(\[(nombre|tu |su |your |insert|company|empresa|store|tienda|direccion|address|email|correo|pais|country)[^\]\n]{0,40}\]|your store name|nombre de (la|tu) tienda|lorem ipsum|\{\{ ?shop)/,
  // Identificación de empresas de fuera de España.
  empresaExtranjera:
    /(handelsregister|registergericht|ust-?idnr|company (registration )?(number|no\.?)|registered in (england|ireland|scotland|wales)|\bvat( number| no\.?| id)?[\s:.#-]{0,6}(?!es)[a-z]{2}[\s-]?\d[0-9a-z]{7,11}\b|partita iva|p\.? ?iva|siret|siren|\bkvk\b)/,
  registro: /(registro mercantil|inscrita en el r\.?m\.?|tomo \d{1,6},? (libro \d{1,6},? )?folio)/,
  // «NIF: B-12.345.674», «CIF ESB12345674», «N.I.F. 12345678Z»
  nif: /\b(nif|cif|n\.i\.f\.?|c\.i\.f\.?|nie|nif\/cif|cif\/nif|nif-iva|vat( number)?|iva)[\s:.º#-]{0,8}((es)?[\s-]?[a-z0-9][\s.-]?\d{2}[\s.-]?\d{3}[\s.-]?\d{2,3}[\s.-]?[a-z0-9]?)\b/g,
  // Calle, avenida… con un código postal de 5 cifras cerca.
  domicilio: /((domicilio|direccion|calle|c\/|avda|avenida|plaza|paseo|pol(igono)?\.? ind|carrer|address|registered office)[^\n]{0,120}\b\d{5}\b|\b(0[1-9]|[1-4]\d|5[0-2])\d{3}\b[^\n]{0,40}(madrid|barcelona|valencia|sevilla|zaragoza|malaga|murcia|bilbao|alicante|cordoba|valladolid|vigo|gijon|granada|espana|spain))/,
  empresaAsia: new RegExp(`((co\\.?,? ?ltd|limited|trading co|technology co|e-?commerce co)[^\\n]{0,80}${ASIA}|${ASIA}[^\\n]{0,80}(co\\.?,? ?ltd|limited|trading co|technology co))`),
  correo: /[a-z0-9._%+-]{1,64}@([a-z0-9-]{1,63}\.){1,4}[a-z]{2,12}/g,
  telefono: /(\+34|0034)[\s.-]?[6789]\d{2}[\s.-]?\d{2,3}[\s.-]?\d{2,3}|\b(tel|telefono|tlf|llamanos|phone)[^\d\n]{0,15}[6789]\d{2}[\s.-]?\d{3}[\s.-]?\d{3}\b/,
};

const CORREO_GRATUITO = /@(gmail|googlemail|hotmail|outlook|live|yahoo|ymail|icloud|me|aol|gmx|proton|protonmail|qq|163|126|yandex|mail)\.[a-z.]{2,8}$/;

function hay(patron: RegExp, texto: string): boolean {
  patron.lastIndex = 0;
  return patron.test(texto);
}

/** ¿Alguna coincidencia que no venga seguida (o precedida) de una excepción? */
function hayFueraDeExcepcion(patron: RegExp, excepcion: RegExp, texto: string, sinMatices = false): boolean {
  patron.lastIndex = 0;
  let vistos = 0;
  for (const m of texto.matchAll(patron)) {
    if (++vistos > 20) break;
    const fin = m.index + m[0].length;
    // «No aceptamos devoluciones de…/si…/cuando…»: es una excepción concreta, no una norma general.
    if (sinMatices && /^ ?(de|del|of|on|for|en|para|si|if|cuando|when|que|that|sobre|salvo|except|a menos|unless)\b/.test(texto.slice(fin, fin + 12))) continue;
    const alrededor = texto.slice(Math.max(0, m.index - 60), fin + 80);
    if (!excepcion.test(alrededor)) return true;
  }
  return false;
}

/**
 * Mayor plazo de devolución. Las frases claras («30 días para devolver») cuentan siempre;
 * las dudosas («devolución… 7 días», que puede ser lo que tarda el reembolso) solo si son 14 o más.
 */
function maximoDias(patrones: RegExp[], texto: string, grupoNumero: (m: RegExpMatchArray) => string | undefined): number | null {
  let maximo: number | null = null;
  for (const [indice, patron] of patrones.entries()) {
    const dudoso = indice === 1;
    patron.lastIndex = 0;
    let vistos = 0;
    for (const m of texto.matchAll(patron)) {
      if (++vistos > 30) break;
      const n = Number(grupoNumero(m));
      if (Number.isFinite(n) && n > 0 && n <= 365 && (!dudoso || n >= 14)) maximo = Math.max(maximo ?? 0, n);
    }
  }
  return maximo;
}

/** Mayor plazo en días de los rangos «8-15 días» que aparecen en un contexto dado. */
function maximoRango(texto: string, contexto: RegExp): number | null {
  // Si hay un plazo específico para España, ese es el que importa.
  const espana = texto.match(/(espana|spain|peninsula)[^\d\n]{0,30}(\d{1,2}) ?(-|a|to|–) ?(\d{1,2}) (dias|days|business days|dias habiles|dias laborables)/);
  if (espana && contexto === RE.contextoEntrega) return Number(espana[4]) || null;
  let maximo: number | null = null;
  let vistos = 0;
  RE.rangoDias.lastIndex = 0;
  for (const m of texto.matchAll(RE.rangoDias)) {
    if (++vistos > 60) break;
    const antes = texto.slice(Math.max(0, m.index - 100), m.index);
    if (!contexto.test(antes)) continue;
    // Lo que tarda una devolución o un reembolso no es el plazo de entrega.
    if (/devoluc|return|reembols|refund/.test(texto.slice(Math.max(0, m.index - 60), m.index))) continue;
    const semanas = /seman|week/.test(m[4] ?? '');
    const hasta = Number(m[3]) * (semanas ? 7 : 1);
    if (hasta > 0 && hasta <= 120) maximo = Math.max(maximo ?? 0, hasta);
  }
  return maximo;
}

/** Analiza el texto de una página de condiciones. */
export function analizarTextoCondiciones(textoOriginal: string, url: URL): Omit<ResultadoPaginaCondiciones, 'leida'> {
  const texto = normalizar(textoOriginal.slice(0, 40_000));
  const hallazgos: HallazgoCondiciones[] = [];
  const ruta = normalizar(decodeURIComponentSeguro(url.pathname));
  const esLegal = PALABRAS.legal.some((p) => ruta.includes(p.replace(' ', '-')) || ruta.includes(p)) || PALABRAS.condiciones.some((p) => ruta.includes(p));

  if (hayFueraDeExcepcion(RE.sinDevoluciones, RE.excepcionesDevolucion, texto, true)) hallazgos.push('sin-devoluciones');
  if (hay(RE.soloVale, texto)) hallazgos.push('solo-vale');
  if (hay(RE.cobranDevolucion, texto)) hallazgos.push('cobran-devolucion');
  if (hay(RE.pagasTuDevolucion, texto)) hallazgos.push('devolucion-pagas-tu');
  if (hay(RE.direccionDevolucion, texto) && /devoluc|return|refund|reembols/.test(texto)) hallazgos.push('devolucion-lejos');
  if (hay(RE.videoDesembalaje, texto)) hallazgos.push('video-desembalaje');
  if (hayFueraDeExcepcion(RE.sinCancelacion, RE.excepcionesCancelacion, texto)) hallazgos.push('sin-cancelacion');
  if (hay(RE.envioDesdeAsia, texto)) hallazgos.push('envio-desde-asia');
  else if (hay(RE.envioEuropa, texto)) hallazgos.push('envio-europa');
  const preparacion = maximoRango(texto, RE.contextoPreparacion);
  if (preparacion !== null && preparacion > 5) hallazgos.push('preparacion-larga');
  if (RE.plantilla.test(texto)) hallazgos.push('plantilla');
  if (RE.empresaAsia.test(texto)) hallazgos.push('empresa-asia');
  if (RE.telefono.test(texto)) hallazgos.push('telefono');

  RE.correo.lastIndex = 0;
  const correos = [...texto.matchAll(RE.correo)].slice(0, 20).map((m) => m[0]);
  if (correos.length > 0 && correos.every((c) => CORREO_GRATUITO.test(c))) hallazgos.push('correo-gratuito');

  const devolucionDias = maximoDias(RE.diasDevolucion, texto, (m) => (/^\d/.test(m[1] ?? '') ? m[1] : m[2]));
  // NIF/CIF: si aparece alguno válido, bien; si todos los que tienen forma de NIF fallan el control, mal.
  RE.nif.lastIndex = 0;
  const candidatos = [...texto.matchAll(RE.nif)].slice(0, 10).map((m) => m[3] ?? '').filter(pareceNif);
  const nif = candidatos.length === 0 ? null : candidatos.some(esNifValido) ? 'valido' : 'invalido';
  if (nif === 'invalido') hallazgos.push('nif-invalido');
  const registro = RE.registro.test(texto);
  if (registro) hallazgos.push('registro');

  return {
    hallazgos,
    devolucionDias,
    entregaDiasMax: maximoRango(texto, RE.contextoEntrega),
    empresa: nif === 'valido' || registro || RE.empresaExtranjera.test(texto),
    esLegal,
    nif,
    domicilio: RE.domicilio.test(texto),
    registro,
  };
}

/** País de una tienda Shopify (/meta.json, público en todas). */
const PAISES_ASIA = new Set(['CN', 'HK', 'SG', 'TW', 'VN', 'TH', 'MY', 'ID', 'PH', 'KH']);

export function analizarMetaShopify(texto: string): HallazgoCondiciones[] {
  try {
    const datos = JSON.parse(texto.slice(0, 50_000)) as { country?: unknown };
    return typeof datos.country === 'string' && PAISES_ASIA.has(datos.country.toUpperCase()) ? ['tienda-asia'] : [];
  } catch {
    return [];
  }
}

/* ---------- Petición ---------- */

// Una revisión de compra pide hasta 6 páginas: 36 por minuto y persona.
const limite = new LimitePeticiones(36, 60_000);
const VACIO: ResultadoPaginaCondiciones = {
  leida: false, hallazgos: [], devolucionDias: null, entregaDiasMax: null, empresa: false, esLegal: false, nif: null, domicilio: false, registro: false,
};

export async function analizarCondiciones(request: Request, fetcher: typeof fetch = fetch): Promise<Response> {
  const espera = limite.comprobar(claveCliente(request));
  if (espera > 0) return error(429, 'demasiadas peticiones', { 'Retry-After': String(espera) });
  const datos = await leerPeticionJson(request, 4096);
  if (datos instanceof Response) return datos;

  let origen: URL;
  let pagina: URL;
  try {
    if (typeof datos.origen !== 'string' || typeof datos.pagina !== 'string') throw new Error();
    origen = new URL(datos.origen);
    pagina = new URL(datos.pagina);
  } catch {
    return error(400, 'enlace no válido');
  }
  // Solo páginas de la misma web que el producto: no es un lector de páginas cualquiera.
  if (!mismaWeb(origen, pagina) || !esDireccionPublica(pagina)) return error(400, 'enlace no válido');

  if (pagina.pathname === '/meta.json') {
    const meta = await descargarPagina(pagina, { fetcher, json: true, tiempoMs: 4000, maxBytes: 50_000 });
    if (meta.estado !== 'ok') return json(VACIO);
    return json({ ...VACIO, leida: true, hallazgos: analizarMetaShopify(meta.html) });
  }

  // Las redirecciones se siguen (muchas tiendas tienen sus textos legales en otro dominio),
  // revisando cada salto igual que con la página del producto.
  const descarga = await descargarPagina(pagina, { fetcher, tiempoMs: 5000, maxBytes: 600_000 });
  if (descarga.estado !== 'ok') return json(VACIO);
  const resultado: ResultadoPaginaCondiciones = { leida: true, ...analizarTextoCondiciones(htmlATexto(descarga.html, 30_000), descarga.url) };
  return json(resultado);
}
