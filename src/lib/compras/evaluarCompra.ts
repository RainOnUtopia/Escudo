/**
 * Reglas fijas que deciden el semáforo de una compra.
 * La IA solo aporta datos; aquí no interviene: mismas entradas, mismo resultado.
 */
import type { AnalisisEnlace, Comprobacion, Senal, Veredicto } from '../enlaces/tipos';
import type { DatosCompra, FormaPago, IndicioPublicidad, InformeProducto } from './tipos';
import type { Tienda } from './tiendas';

const PAGO_SEGURO: FormaPago[] = ['tarjeta', 'paypal', 'apple_pay', 'google_pay', 'contrareembolso'];
const PAGO_ARRIESGADO: FormaPago[] = ['transferencia', 'bizum', 'criptomonedas'];

const NOMBRE_PAGO: Record<FormaPago, string> = {
  tarjeta: 'tarjeta',
  paypal: 'PayPal',
  apple_pay: 'Apple Pay',
  google_pay: 'Google Pay',
  contrareembolso: 'pago al recibirlo',
  plazos: 'pago a plazos',
  transferencia: 'transferencia',
  bizum: 'Bizum',
  criptomonedas: 'criptomonedas',
};

export interface EvaluacionCompra {
  veredicto: Veredicto;
  senales: Senal[];
  comprobaciones: Comprobacion[];
  /** Frases cortas con lo que dice la página («Llega en 8 a 13 días»). */
  datosLeidos: string[];
}

/** Lo que sabemos de la página además de sus datos (si se pudo leer y si es publicidad). */
export interface ContextoPagina {
  estadoPagina?: InformeProducto['estadoPagina'];
  publicidad?: IndicioPublicidad[];
}

const SENALES_PUBLICIDAD: Record<IndicioPublicidad, Omit<Senal, 'id'>> = {
  publirreportaje: {
    gravedad: 'alta',
    titulo: 'Es un anuncio disfrazado',
    detalle: 'La propia página reconoce en letra pequeña que es publicidad, aunque parezca una noticia, una reseña o una tienda normal.',
  },
  'personas-modelo': {
    gravedad: 'media',
    titulo: 'Las personas que salen son modelos',
    detalle: 'La página admite que las fotos o los testimonios no son de clientes reales.',
  },
  'testimonios-repetidos': {
    gravedad: 'media',
    titulo: 'Opiniones puestas por la propia página',
    detalle: 'Muestra muchas opiniones «verificadas» que no se pueden comprobar. Las tiendas serias usan valoraciones de otras webs.',
  },
  'promesa-milagro': {
    gravedad: 'media',
    titulo: 'Promete resultados exagerados',
    detalle: 'Usa frases como «el truco secreto» o «la verdad que no te cuentan». Es una técnica típica de anuncios engañosos.',
  },
  suscripcion: {
    gravedad: 'media',
    titulo: 'Puede incluir una suscripción',
    detalle: 'Menciona suscripciones o pruebas gratuitas: podrían cobrarte cada mes sin que te des cuenta. Lee bien antes de pagar.',
  },
  'fuera-ue': {
    gravedad: 'media',
    titulo: 'La empresa está fuera de Europa',
    detalle: 'La propia página avisa de que devolverlo o reclamar puede ser difícil.',
  },
  'descuento-exagerado': {
    gravedad: 'baja',
    titulo: 'Descuentos enormes',
    detalle: 'Rebajas del 50 % o más con precios tachados que a menudo nunca existieron.',
  },
  urgencia: {
    gravedad: 'baja',
    titulo: 'Te mete prisa',
    detalle: 'Habla de «tiempo limitado» o «últimas unidades» para que no lo pienses.',
  },
  'redirige-a-tienda': {
    gravedad: 'baja',
    titulo: 'Te manda a comprar a otra web',
    detalle: 'Esta página no vende: es un anuncio que lleva a otra tienda. Revisa también esa otra web.',
  },
};

export function evaluarCompra(
  enlace: AnalisisEnlace,
  datos: DatosCompra | null,
  tienda: Tienda | undefined,
  contexto: ContextoPagina = {},
): EvaluacionCompra {
  // Las señales del enlace (acortadores, terminaciones raras…) también cuentan.
  const senales: Senal[] = [...enlace.senales];
  const comprobaciones: Comprobacion[] = enlace.comprobaciones.filter((c) => c.id !== 'oficial');

  if (tienda) {
    comprobaciones.unshift({ id: 'tienda-conocida', texto: `Es la web oficial de ${tienda.nombre}.` });
    if (tienda.tipo === 'mercado' || tienda.tipo === 'mixta') {
      senales.push({
        id: 'varios-vendedores',
        gravedad: 'baja',
        titulo: 'Venden muchas tiendas distintas',
        detalle: 'La calidad y el servicio dependen de cada vendedor, no de la web.',
      });
    }
  } else {
    senales.push({
      id: 'tienda-desconocida',
      gravedad: 'baja',
      titulo: 'No conocemos esta tienda',
      detalle: 'Busca opiniones de otros compradores antes de pagar.',
    });
  }

  if (datos) {
    const formas = datos.formasPago;
    const seguras = formas.filter((f) => PAGO_SEGURO.includes(f));
    const arriesgadas = formas.filter((f) => PAGO_ARRIESGADO.includes(f));
    if (arriesgadas.length > 0 && seguras.length === 0) {
      senales.push({
        id: 'pago-arriesgado',
        gravedad: 'alta',
        titulo: `Solo deja pagar por ${arriesgadas.map((f) => NOMBRE_PAGO[f]).join(' o ')}`,
        detalle: 'Si algo sale mal, es casi imposible recuperar el dinero. Las tiendas serias aceptan tarjeta.',
      });
    } else if (seguras.length > 0) {
      comprobaciones.push({ id: 'pago-seguro', texto: 'Se puede pagar con tarjeta o PayPal, que permiten reclamar.' });
    }

    if (datos.entregaDiasMax !== null && datos.entregaDiasMax > 10) {
      senales.push({
        id: 'envio-largo',
        gravedad: 'baja',
        titulo: 'El envío tarda más de 10 días',
        detalle: 'Suele venir de fuera de Europa. Devolverlo puede ser lento o costoso.',
      });
    }

    const opiniones = datos.opinionesProducto;
    if (opiniones !== null && opiniones < 10) {
      // Con 0, 1 o 2 opiniones no hay ninguna garantía: cuenta como señal seria.
      senales.push({
        id: 'pocas-opiniones',
        gravedad: opiniones <= 2 ? 'media' : 'baja',
        titulo:
          opiniones === 0
            ? 'Nadie ha opinado sobre este producto'
            : opiniones === 1
              ? 'Solo tiene 1 opinión'
              : `Solo tiene ${opiniones} opiniones`,
        detalle: 'Hay muy pocas opiniones para saber cómo es de verdad. Puede no parecerse a las fotos.',
      });
    } else if (datos.notaProducto !== null && datos.notaProducto < 3.5 && (datos.opinionesProducto ?? 0) >= 5) {
      senales.push({
        id: 'nota-producto-baja',
        gravedad: 'media',
        titulo: `Otros compradores le dan un ${formatoNota(datos.notaProducto)} de 5`,
        detalle: 'Es una nota baja: muchas personas no han quedado contentas.',
      });
    }

    if (datos.notaVendedor !== null && datos.notaVendedor < 4) {
      senales.push({
        id: 'nota-vendedor-baja',
        gravedad: 'media',
        titulo: `El vendedor tiene una nota baja (${formatoNota(datos.notaVendedor)} de 5)`,
        detalle: 'Otros compradores han tenido problemas con este vendedor.',
      });
    }
  }

  if (tienda?.envioLejano && (datos?.entregaDiasMax ?? null) === null) {
    senales.push({
      id: 'envio-lejano',
      gravedad: 'baja',
      titulo: 'Puede venir de muy lejos',
      detalle: 'Muchos productos de esta web se envían desde Asia. Devolverlos puede ser lento.',
    });
  }

  // Página que no hemos podido leer: no se puede dar el visto bueno sin ver el producto.
  const esPublicidad = (contexto.publicidad?.length ?? 0) > 0;
  const tiendaConRiesgo = !tienda || tienda.tipo === 'mercado' || tienda.tipo === 'mixta';
  if (!datos && !esPublicidad && tiendaConRiesgo && contexto.estadoPagina !== 'no_valida') {
    senales.push({
      id: 'sin-datos',
      gravedad: 'media',
      titulo: 'No hemos podido ver el producto',
      detalle: 'Sin ver opiniones, vendedor ni formas de pago no podemos decir que sea fiable. Puedes enviarnos una captura de la página.',
    });
  }

  for (const indicio of contexto.publicidad ?? []) {
    const senal = SENALES_PUBLICIDAD[indicio];
    if (senal) senales.push({ id: `publicidad-${indicio}`, ...senal });
  }

  const ordenadas = [...senales].sort((a, b) => peso(a) - peso(b));
  return {
    veredicto: veredictoCompra(ordenadas),
    senales: ordenadas,
    comprobaciones,
    datosLeidos: datos ? frasesDatos(datos) : [],
  };
}

/**
 * En una compra, varias señales moderadas juntas ya son motivo para no comprar
 * (más estricto que en los enlaces). «No hemos podido ver el producto» no suma
 * para el rojo: es falta de datos, no una prueba en contra.
 */
export function veredictoCompra(senales: Senal[]): Veredicto {
  if (senales.some((s) => s.gravedad === 'alta')) return 'rojo';
  const medias = senales.filter((s) => s.gravedad === 'media' && s.id !== 'sin-datos').length;
  const bajas = senales.filter((s) => s.gravedad === 'baja').length;
  if (medias >= 2 || (medias >= 1 && bajas >= 2)) return 'rojo';
  if (medias > 0 || bajas >= 2 || senales.some((s) => s.id === 'sin-datos')) return 'ambar';
  return 'verde';
}

/** Convierte los datos en frases para leer en voz alta o de un vistazo. */
export function frasesDatos(d: DatosCompra): string[] {
  const frases: string[] = [];
  const moneda = d.moneda === 'EUR' || d.moneda === null ? '€' : ` ${d.moneda}`;
  if (d.producto) frases.push(`Producto: ${d.producto}`);
  if (d.precio !== null) {
    const envio =
      d.gastosEnvio === 0 ? ', envío gratis' : d.gastosEnvio !== null ? ` más ${dinero(d.gastosEnvio)}${moneda} de envío` : '';
    frases.push(`Precio: ${dinero(d.precio)}${moneda}${envio}`);
  }
  if (d.entregaDiasMax !== null) {
    frases.push(
      d.entregaDiasMin !== null && d.entregaDiasMin !== d.entregaDiasMax
        ? `Llega en ${d.entregaDiasMin} a ${d.entregaDiasMax} días`
        : `Llega en unos ${d.entregaDiasMax} días`,
    );
  }
  if (d.formasPago.length > 0) frases.push(`Se puede pagar con: ${d.formasPago.map((f) => NOMBRE_PAGO[f]).join(', ')}`);
  if (d.vendedor) {
    frases.push(d.notaVendedor !== null ? `Vendedor: ${d.vendedor} (nota ${formatoNota(d.notaVendedor)} de 5)` : `Vendedor: ${d.vendedor}`);
  }
  if (d.opinionesProducto !== null) {
    frases.push(
      d.opinionesProducto === 0
        ? 'Opiniones de este producto: ninguna'
        : `Opiniones de este producto: ${d.opinionesProducto.toLocaleString('es-ES')}` +
            (d.notaProducto !== null ? ` (nota ${formatoNota(d.notaProducto)} de 5)` : ''),
    );
  }
  if (d.devolucionDias !== null) frases.push(`Se puede devolver en ${d.devolucionDias} días`);
  return frases;
}

function peso(s: Senal): number {
  return s.gravedad === 'alta' ? 0 : s.gravedad === 'media' ? 1 : 2;
}
function formatoNota(n: number): string {
  return n.toLocaleString('es-ES', { maximumFractionDigits: 1 });
}
function dinero(n: number): string {
  return n.toLocaleString('es-ES', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
}
