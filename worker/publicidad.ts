/**
 * Pistas de publicidad engañosa en el texto de una página (español e inglés).
 *
 * Muchas de estas páginas lo reconocen en letra pequeña («publirreportaje»,
 * «las personas son modelos», «advertising marketplace») porque la ley les obliga.
 * Aquí se buscan esas frases y los trucos de venta más típicos con reglas fijas:
 * la IA no decide nada. Todas las expresiones tienen tamaño acotado.
 */
import type { IndicioPublicidad } from '../src/lib/compras/tipos';
import { cuerpoSinScripts, decodificarEntidades, prepararHtml } from './pagina';

const MAX_TEXTO = 80_000;

function normalizar(texto: string): string {
  return texto
    // Principio y final: los avisos legales suelen ir abajo del todo.
    .slice(0, MAX_TEXTO / 2)
    .concat(' \n ', texto.length > MAX_TEXTO / 2 ? texto.slice(-MAX_TEXTO / 2) : '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

const REGLAS: { id: IndicioPublicidad; patron: RegExp; minimo?: number }[] = [
  {
    id: 'publirreportaje',
    patron: /\b(advertorial|publirreportaje|anuncio de pago|contenido patrocinado|articulo patrocinado|this is an advertisement|paid advertisement|advertising marketplaces?|sponsored content|divulgacion publicitaria|advertising disclosure)\b/g,
  },
  {
    id: 'personas-modelo',
    patron: /\b(son modelos|are models|personas que aparecen[^.]{0,80}modelos|photographs? of (persons|people)[^.]{0,60}models|actors? (portray|playing))\b/g,
  },
  {
    // Descuentos de la mitad o más: «70% OFF», «-70 %», «70 % de descuento», «hasta un 70%».
    id: 'descuento-exagerado',
    patron: /(\b[5-9]\d ?% ?(off|de descuento|dto|descuento|rebaja)|-\s?[5-9]\d ?%|hasta un [5-9]\d ?%|up to -? ?[5-9]\d ?%|[5-9]\d ?% discount)/g,
  },
  {
    id: 'urgencia',
    patron: /\b(limited time|tiempo limitado|oferta limitada|solo hoy|only today|oferta termina|offer ends|termina en \d|hasta agotar (existencias|stock)|while (supplies|stocks) last|quedan (solo )?\d+ (unidades|paquetes|plazas)|only \d+ left|stock limitado|ultimas unidades|capacidad del almacen es limitada|selling out fast|se agota)\b/g,
  },
  {
    // Testimonios con «compra verificada» repetidos: la página se los pone a sí misma.
    id: 'testimonios-repetidos',
    patron: /\b(compra verificada|comprador verificado|verified (purchase|buyer|customer))\b/g,
    minimo: 3,
  },
  {
    id: 'promesa-milagro',
    patron: /\b(truco (japones|secreto|sencillo)|este truco|revela( el secreto)?:|lo que (su|tu) [a-z]+ (nunca|no) (le|te) (contara|dira|cuenta)|la (sucia|cruda) verdad|medicos (odian|no quieren)|doctors hate|one weird trick|producto milagro|resultados milagrosos|para siempre|nunca mas|clinically proven|clinicamente probad[oa]|cientificamente probad[oa]|formula cientifica|100 ?% (natural|eficaz|garantizado)|results may vary|los resultados pueden variar|not intended to diagnose|no esta destinado a diagnosticar)\b/g,
    minimo: 2,
  },
  {
    id: 'suscripcion',
    patron: /\b(cancel (your |my )?subscription|manage (my |your )?subscription|cancelar (la |tu |su )?suscripcion|gestionar (la |mi |tu )?suscripcion|suscripcion mensual|cargo recurrente|recurring (charge|billing)|auto-?ship|free trial|prueba gratuita)\b/g,
  },
  {
    id: 'fuera-ue',
    patron: /\b(fuera de la (ue|union europea)|outside (of )?the (eu|european union)|derecho (legal )?de desistimiento puede verse dificultado|pueden generar costes adicionales como aranceles|customs (duties|fees) may apply)\b/g,
  },
  {
    // «Compra 2 y llévate 2 gratis · 19,99 € cada uno»: el total es mucho mayor.
    id: 'precio-por-packs',
    patron: /\b(buy|compra|lleva|llevate|pide) \d{1,2} ?x?\b[^]{0,200}?\b(each|cada un[oa]|por unidad)\b/g,
  },
  {
    // «Cerramos por jubilación, todo al 80 %»: historia inventada muy usada por tiendas falsas de ropa.
    id: 'falso-cierre',
    patron: /\b(cerramos (para siempre|definitivamente|nuestras puertas|por jubilacion)|cierre (definitivo|por jubilacion|por cese)|nos jubilamos|liquidacion por (cierre|jubilacion|cese)|we(['’]re| are) closing (down|our doors|forever)|store closing sale|going out of business|retirement sale)\b/g,
  },
  {
    // Botones del tipo «Comprobar disponibilidad» que mandan a otra web a comprar.
    id: 'redirige-a-tienda',
    patron: /\b(sera redirigido|you will be redirected|comprobar disponibilidad|check availability|consultar disponibilidad)\b/g,
  },
];

/** Pistas encontradas en el texto (visible) de una página. */
export function detectarPublicidad(texto: string): IndicioPublicidad[] {
  const t = normalizar(texto);
  const encontrados: IndicioPublicidad[] = [];
  for (const regla of REGLAS) {
    let veces = 0;
    regla.patron.lastIndex = 0;
    for (const _ of t.matchAll(regla.patron)) {
      veces++;
      if (veces >= (regla.minimo ?? 1)) break;
    }
    if (veces >= (regla.minimo ?? 1)) encontrados.push(regla.id);
  }
  // «Consultar disponibilidad» también sale en tiendas normales (stock en tienda física).
  // Si la página tiene su propio carrito, vende ella: no es un anuncio que lleva a otra web.
  if (encontrados.includes('redirige-a-tienda') && CARRITO.test(t)) {
    encontrados.splice(encontrados.indexOf('redirige-a-tienda'), 1);
  }
  return encontrados;
}

const CARRITO = /\b(anadir (al carrito|a la cesta|a mi cesta)|agregar al carrito|add to (cart|bag|basket)|mi (carrito|cesta)|ver (el )?(carrito|cesta)|tu (carrito|cesta)|shopping (cart|bag))\b/;

/**
 * Texto en el que buscar: el cuerpo sin scripts (sin quitar líneas repetidas, para
 * poder contar testimonios) y, si la página es larga, también su parte final, donde
 * suelen ir los avisos legales en letra pequeña.
 */
export function textoParaPublicidad(html: string): string {
  const quitarEtiquetas = (h: string) => decodificarEntidades(h.replace(/<[^>]{0,2000}>/g, ' '));
  const principio = quitarEtiquetas(prepararHtml(html).cuerpo);
  if (html.length <= 120_000) return principio;
  const cola = html.slice(-140_000); // Menos que el máximo de cuerpoSinScripts, para llegar al final.
  return `${principio}\n${quitarEtiquetas(cuerpoSinScripts(cola.slice(Math.max(0, cola.indexOf('<')))))}`;
}
