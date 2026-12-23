/**
 * ¿El enlace lleva a una tienda o a un producto? Se decide solo por la dirección.
 *
 * Muchas tiendas no dejan que un programa lea sus páginas. Sin esto, un producto de esas
 * tiendas recibía solo la revisión del enlace, sin precio ni consejos de compra.
 */
import { normalizarProducto, pareceProducto, productoEnDireccion } from './precioHabitual';

/** Tramos de la dirección propios de una tienda: /products/…, /p/…, /carrito… */
const TRAMOS =
  /\/(products?|productos?|produit|produkt|prodotto|products-order|p|dp|gp|itm|item|items|articulos?|art|collections?|colecciones|tienda|shop|store|cart|carrito|cesta|basket|checkout|comprar|buy|pedido|order|ofertas?|rebajas|outlet)(\/|$|\?)/i;
const HOST_TIENDA = /(^|[.-])(shop|tienda|store|outlet|moda|ofertas|compras)([.-]|$)|\.(shop|store|boutique)$/i;
const NO_ES_COMPRA = /\/(blog|noticias?|news|articulo-opinion|prensa|foro|forum|wiki|ayuda|help|soporte|support|login|seguimiento|tracking|localizador)(\/|$)/i;

export function pareceCompra(enlace: string): boolean {
  let url: URL;
  try {
    url = new URL(enlace);
  } catch {
    return false;
  }
  if (NO_ES_COMPRA.test(url.pathname)) return false;
  if (TRAMOS.test(url.pathname) || HOST_TIENDA.test(url.hostname)) return true;
  const nombre = productoEnDireccion(enlace);
  return nombre !== null && pareceProducto(normalizarProducto(nombre));
}
