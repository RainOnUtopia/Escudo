/**
 * Reglas fijas que deciden el semáforo de una compra.
 * La IA solo aporta datos; aquí no interviene: mismas entradas, mismo resultado.
 */
import { calcularVeredicto } from '../enlaces/analizarEnlace';
import type { AnalisisEnlace, Comprobacion, Senal, Veredicto } from '../enlaces/tipos';
import type { DatosCompra, FormaPago } from './tipos';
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

export function evaluarCompra(enlace: AnalisisEnlace, datos: DatosCompra | null, tienda: Tienda | undefined): EvaluacionCompra {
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
    } else if (tienda?.envioLejano && datos.entregaDiasMax === null) {
      senales.push({
        id: 'envio-lejano',
        gravedad: 'baja',
        titulo: 'Puede venir de muy lejos',
        detalle: 'Muchos productos de esta web se envían desde Asia. Devolverlos puede ser lento.',
      });
    }

    if (datos.opinionesProducto !== null && datos.opinionesProducto < 5) {
      senales.push({
        id: 'pocas-opiniones',
        gravedad: 'baja',
        titulo: datos.opinionesProducto === 0 ? 'Nadie ha opinado sobre este producto' : 'Este producto casi no tiene opiniones',
        detalle: 'No hay forma de saber cómo es de verdad antes de recibirlo.',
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

  const ordenadas = [...senales].sort((a, b) => peso(a) - peso(b));
  return {
    veredicto: calcularVeredicto(ordenadas, false),
    senales: ordenadas,
    comprobaciones,
    datosLeidos: datos ? frasesDatos(datos) : [],
  };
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
