/**
 * ¿La página dice ser de una marca conocida sin estar en su web oficial?
 * Las tiendas falsas copian el nombre y el logotipo (sobre todo de supermercados y
 * tiendas de moda) aunque su dirección no tenga nada que ver.
 */
import { MARCAS, type Marca } from '../enlaces/listas';

/** Palabras demasiado comunes para usarlas en el nombre de una página. */
const AMBIGUAS = new Set(['orange', 'ing', 'hacienda', 'dgt', 'gls', 'mrw', 'seur', 'aeat']);

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function marcaEnNombres(nombres: string[] | undefined, dominio: string): Marca | null {
  if (!nombres || nombres.length === 0) return null;
  const dominioBajo = dominio.toLowerCase();
  for (const nombre of nombres.slice(0, 4)) {
    const texto = normalizar(nombre.slice(0, 80));
    const palabras = texto.split(/[^a-z0-9]+/).filter(Boolean);
    const junto = palabras.join('');
    const marca = MARCAS.find(
      (m) =>
        !m.nombre.startsWith('la ') &&
        m.claves.some((c) => !AMBIGUAS.has(c) && (palabras.includes(c) || (c.length >= 8 && junto.includes(c)))),
    );
    if (marca && !marca.oficiales.includes(dominioBajo)) return marca;
  }
  return null;
}
