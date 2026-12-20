/**
 * Fichas de tiendas online conocidas, en lenguaje sencillo.
 * Solo recogen hechos estables (cómo funciona la tienda); nada de notas ni cifras
 * que cambien con el tiempo. Revisar estas fichas de vez en cuando.
 */

export type TipoTienda = 'mercado' | 'mixta' | 'tienda' | 'segunda_mano';

export interface Tienda {
  nombre: string;
  dominios: string[];
  tipo: TipoTienda;
  /** Una o dos frases para alguien que no conoce la tienda. */
  explicacion: string;
  /** Muchos productos se envían desde fuera de la Unión Europea. */
  envioLejano?: boolean;
}

export const TIENDAS: Tienda[] = [
  {
    nombre: 'Joom',
    dominios: ['joom.com'],
    tipo: 'mercado',
    explicacion: 'Joom no fabrica ni guarda los productos: pone en contacto con muchos vendedores distintos, sobre todo de Asia.',
    envioLejano: true,
  },
  {
    nombre: 'Temu',
    dominios: ['temu.com'],
    tipo: 'mercado',
    explicacion: 'En Temu venden muchos fabricantes y vendedores distintos, sobre todo de China.',
    envioLejano: true,
  },
  {
    nombre: 'AliExpress',
    dominios: ['aliexpress.com', 'aliexpress.es', 'aliexpress.us'],
    tipo: 'mercado',
    explicacion: 'En AliExpress venden miles de tiendas distintas, sobre todo de China. Cada una tiene su propia valoración.',
    envioLejano: true,
  },
  {
    nombre: 'Shein',
    dominios: ['shein.com'],
    tipo: 'mixta',
    explicacion: 'Shein vende su propia ropa y también deja vender a otras tiendas. Muchos envíos salen de China.',
    envioLejano: true,
  },
  {
    nombre: 'Wish',
    dominios: ['wish.com'],
    tipo: 'mercado',
    explicacion: 'En Wish venden muchos vendedores distintos, sobre todo de Asia.',
    envioLejano: true,
  },
  {
    nombre: 'Miravia',
    dominios: ['miravia.es'],
    tipo: 'mercado',
    explicacion: 'En Miravia venden muchas tiendas distintas. Fíjate en qué tienda vende cada producto.',
  },
  {
    nombre: 'Amazon',
    dominios: ['amazon.es', 'amazon.com', 'amazon.de', 'amazon.fr', 'amazon.it', 'amazon.co.uk'],
    tipo: 'mixta',
    explicacion: 'Amazon vende productos propios y también deja vender a otras tiendas. Mira en la página quién lo vende y quién lo envía.',
  },
  {
    nombre: 'eBay',
    dominios: ['ebay.es', 'ebay.com', 'ebay.de', 'ebay.fr', 'ebay.it', 'ebay.co.uk'],
    tipo: 'mercado',
    explicacion: 'En eBay venden particulares y tiendas. Cada vendedor tiene su propia valoración.',
  },
  {
    nombre: 'Vinted',
    dominios: ['vinted.es', 'vinted.com'],
    tipo: 'segunda_mano',
    explicacion: 'Vinted es para comprar a particulares cosas de segunda mano. Paga siempre dentro de la app, nunca por fuera.',
  },
  {
    nombre: 'Wallapop',
    dominios: ['wallapop.com'],
    tipo: 'segunda_mano',
    explicacion: 'Wallapop es para comprar a particulares. Si te piden pagar por Bizum o transferencia fuera de la app, es una estafa típica.',
  },
  {
    nombre: 'El Corte Inglés',
    dominios: ['elcorteingles.es'],
    tipo: 'mixta',
    explicacion: 'Gran almacén español. Vende productos propios y también de otras tiendas.',
  },
  {
    nombre: 'PcComponentes',
    dominios: ['pccomponentes.com'],
    tipo: 'mixta',
    explicacion: 'Tienda española de informática. También vende productos de otras tiendas.',
  },
  {
    nombre: 'Zalando',
    dominios: ['zalando.es', 'zalando.com'],
    tipo: 'mixta',
    explicacion: 'Tienda europea de ropa y calzado. También vende productos de otras tiendas.',
  },
];

export function buscarTienda(dominio: string): Tienda | undefined {
  return TIENDAS.find((t) => t.dominios.includes(dominio));
}

/** Enlace a las opiniones de otros compradores en Trustpilot (puede no existir para tiendas pequeñas). */
export function enlaceOpiniones(dominio: string): string {
  return `https://es.trustpilot.com/review/${encodeURIComponent(dominio)}`;
}

/** ¿Parece la página de un producto? (para analizar la compra sin que nadie lo pida). */
export function pareceProducto(enlace: string): boolean {
  try {
    const url = new URL(enlace);
    return /\/(products?|productos?|item|items|dp|gp\/product|p|articulo|art|goods|-p-\d+)(\/|-|$)|\.html?$/i.test(url.pathname);
  } catch {
    return false;
  }
}
