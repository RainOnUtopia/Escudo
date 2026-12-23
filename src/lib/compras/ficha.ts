/**
 * Análisis completo de una compra: siempre los mismos apartados, sea cual sea la tienda.
 *
 * Cada señal y cada comprobación va a su apartado. Si de un apartado no se sabe nada, se
 * dice claramente y se explica qué mirar: que falte información nunca parece un «todo bien».
 */
import type { Comprobacion, Senal } from '../enlaces/tipos';
import type { EvaluacionCompra } from './evaluarCompra';
import type { DatosCompra, InformeCondiciones } from './tipos';

export type IdApartado = 'precio' | 'producto' | 'vendedor' | 'envio' | 'pago' | 'trucos' | 'web';
/** «sin-datos»: no se ha podido comprobar. */
export type EstadoApartado = 'mal' | 'ojo' | 'bien' | 'sin-datos';

export interface Apartado {
  id: IdApartado;
  titulo: string;
  estado: EstadoApartado;
  /** Lo que dice la página («Precio: 29,99 €»). */
  datos: string[];
  senales: Senal[];
  comprobaciones: Comprobacion[];
  /** Solo si no se ha podido comprobar: qué mirar. */
  consejo: string | null;
}

const TITULOS: Record<IdApartado, string> = {
  precio: 'El precio',
  producto: 'El producto y sus opiniones',
  vendedor: 'Quién vende',
  envio: 'Envío y devoluciones',
  pago: 'Cómo se paga',
  trucos: 'Trucos de venta',
  web: 'Seguridad de la web',
};

const CONSEJOS: Record<IdApartado, string> = {
  precio: 'No hemos podido ver el precio. Compáralo con el de otras tiendas antes de pagar.',
  producto: 'No hemos podido ver las opiniones de este producto. Busca su nombre junto a la palabra «opiniones».',
  vendedor: 'No hemos podido ver qué empresa vende. Busca el «Aviso legal» al final de la página: debe dar nombre, NIF y dirección.',
  envio: 'No hemos podido leer sus condiciones. Busca al final de la página cuánto tarda el envío y si puedes devolverlo en 14 días o más.',
  pago: 'No hemos podido ver cómo se paga. Si no aceptan tarjeta ni PayPal, no compres.',
  trucos: 'No hemos podido leer la página. Desconfía si te mete prisa con contadores o «últimas unidades».',
  web: 'No hemos podido consultar las listas de webs peligrosas. Vuelve a intentarlo cuando tengas conexión.',
};

/** Apartado de cada señal. Lo que no está aquí es del enlace: «Seguridad de la web». */
function apartadoDe(id: string): IdApartado {
  if (/^precio-|^publicidad-(descuento-exagerado|suscripcion|precio-por-packs)$/.test(id)) return 'precio';
  if (/^(pocas-opiniones|nota-producto-baja|opiniones-sospechosas|producto-dudoso|sin-datos)$|^publicidad-(testimonios-repetidos|promesa-milagro)$/.test(id)) return 'producto';
  if (/^(tienda-|marca-pagina|varios-vendedores|nota-vendedor-baja|sin-condiciones|sin-garantias|empresa-ok|registro|sello-|telefono|oficial$|popular$|antiguedad$|archivo$|dominio-nuevo$|dominio-reciente$)/.test(id)) return 'vendedor';
  if (/^condiciones-(sin-empresa|empresa-asia|tienda-asia|nif-invalido|sin-domicilio|sello-falso|correo-gratuito|plantilla)$|^publicidad-fuera-ue$|^tecnica-dropshipping$/.test(id)) return 'vendedor';
  if (/^condiciones-|^envio-|^devolucion-/.test(id)) return 'envio';
  if (/^pago-/.test(id)) return 'pago';
  if (/^publicidad-|^tecnica-|^mensaje-|^(pagina|posible)-anuncio$|^enlace-afiliado$/.test(id)) return 'trucos';
  return 'web';
}

const ORDEN: IdApartado[] = ['precio', 'producto', 'vendedor', 'envio', 'pago', 'trucos', 'web'];
const PESO: Record<EstadoApartado, number> = { mal: 0, ojo: 1, 'sin-datos': 2, bien: 3 };

export function construirFicha(
  evaluacion: EvaluacionCompra,
  datos: DatosCompra | null,
  condiciones: InformeCondiciones | null,
  paginaLeida: boolean,
): Apartado[] {
  const frases = frasesPorApartado(evaluacion.datosLeidos);
  // Lo que dicen sus condiciones, si la página del producto no lo decía ya.
  if (condiciones && condiciones.leidas > 0) {
    if (condiciones.devolucionDias !== null && (datos?.devolucionDias ?? null) === null) frases.envio.push(`Devoluciones: ${condiciones.devolucionDias} días`);
    if (condiciones.entregaDiasMax !== null && (datos?.entregaDiasMax ?? null) === null) frases.envio.push(`Entrega: hasta ${condiciones.entregaDiasMax} días`);
  }

  const apartados = ORDEN.map((id): Apartado => {
    const senales = evaluacion.senales.filter((s) => apartadoDe(s.id) === id);
    const comprobaciones = evaluacion.comprobaciones.filter((c) => apartadoDe(c.id) === id);
    const hayAlgo = senales.length > 0 || comprobaciones.length > 0 || frases[id].length > 0;
    let estado: EstadoApartado = senales.some((s) => s.gravedad !== 'baja') ? 'mal' : senales.length > 0 ? 'ojo' : hayAlgo ? 'bien' : 'sin-datos';
    // No encontrar trucos en una página leída sí es buena señal; en una no leída, no se sabe.
    if (id === 'trucos' && estado === 'sin-datos' && paginaLeida) {
      return { id, titulo: TITULOS[id], estado: 'bien', datos: ['No vemos prisas falsas ni anuncios disfrazados'], senales, comprobaciones, consejo: null };
    }
    // Saber el nombre o el precio no basta para darlo por bueno: falta con qué compararlo.
    if (estado === 'bien' && comprobaciones.length === 0 && (id === 'precio' || id === 'producto' || id === 'vendedor') && !frases[id].some((f) => f.startsWith('Opiniones'))) {
      estado = 'sin-datos';
    }
    // La ausencia de datos nunca es la señal grave.
    if (senales.length > 0 && senales.every((s) => s.id === 'sin-datos')) estado = 'sin-datos';
    return { id, titulo: TITULOS[id], estado, datos: frases[id], senales, comprobaciones, consejo: estado === 'sin-datos' ? consejo(id, frases[id]) : null };
  });
  // Primero lo más preocupante; a igualdad, siempre en el mismo orden.
  return apartados.sort((a, b) => PESO[a.estado] - PESO[b.estado]);
}

function consejo(id: IdApartado, datos: string[]): string {
  if (id === 'precio' && datos.length > 0) return 'No sabemos cuánto suele costar este tipo de producto. Compáralo en otras tiendas antes de pagar.';
  return CONSEJOS[id];
}

function frasesPorApartado(frases: string[]): Record<IdApartado, string[]> {
  const r: Record<IdApartado, string[]> = { precio: [], producto: [], vendedor: [], envio: [], pago: [], trucos: [], web: [] };
  for (const f of frases) {
    if (/^Precio/.test(f)) r.precio.push(f);
    else if (/^(Producto|Opiniones)/.test(f)) r.producto.push(f);
    else if (/^Vendedor/.test(f)) r.vendedor.push(f);
    else if (/^Se puede pagar/.test(f)) r.pago.push(f);
    else r.envio.push(f);
  }
  return r;
}
