/**
 * «Me han llamado»: con unas pocas preguntas y, si se sabe, el número, decide si la
 * llamada es una estafa. Todo funciona en el móvil.
 *
 * Normas en España que se usan aquí:
 * - Desde el 17 de octubre de 2026, las llamadas comerciales deben hacerse desde números
 *   de nueve cifras que empiezan por 400; los operadores bloquean las que no.
 * - 803, 806, 807 y 905 son números de pago: llamarlos cuesta mucho.
 * Lo que dice la persona pesa más que el número, porque el número se puede falsificar.
 */
import type { Senal, Veredicto } from '../enlaces/tipos';

export type Pregunta = 'codigos' | 'aplicacion' | 'dinero' | 'prisa' | 'oferta' | 'identidad';

export const PREGUNTAS: { id: Pregunta; texto: string }[] = [
  { id: 'codigos', texto: '¿Te han pedido un código que te ha llegado por SMS, tus claves o los números de tu tarjeta?' },
  { id: 'aplicacion', texto: '¿Te han pedido que instales una aplicación o que les dejes ver tu pantalla?' },
  { id: 'dinero', texto: '¿Te han pedido que muevas tu dinero a otra cuenta «segura», que hagas un Bizum o que pagues algo?' },
  { id: 'prisa', texto: '¿Te han metido prisa o te han asustado (un cargo raro, tu cuenta bloqueada, un familiar en apuros)?' },
  { id: 'identidad', texto: '¿Decían ser de tu banco, la policía, Hacienda, la Seguridad Social o una compañía conocida?' },
  { id: 'oferta', texto: '¿Te ofrecían un producto, una inversión o cambiarte de compañía?' },
];

export type TipoNumero = 'comercial' | 'pago' | 'internacional-caro' | 'extranjero' | 'movil' | 'fijo' | 'gratuito' | 'desconocido';

const PAGO = ['803', '806', '807', '905'];
const INTERNACIONAL_CARO = ['881', '882', '883'];

/** Tipo de número según sus cifras (español o extranjero). */
export function tipoNumero(entrada: string): TipoNumero {
  let cifras = entrada.replace(/[^\d+]/g, '');
  const internacional = cifras.startsWith('+') || cifras.startsWith('00');
  cifras = cifras.replace(/^\+/, '').replace(/^00/, '');
  if (internacional) {
    if (INTERNACIONAL_CARO.some((p) => cifras.startsWith(p))) return 'internacional-caro';
    if (!cifras.startsWith('34')) return cifras.length >= 7 ? 'extranjero' : 'desconocido';
    cifras = cifras.slice(2);
  }
  if (cifras.length !== 9) return 'desconocido';
  if (cifras.startsWith('400')) return 'comercial';
  if (PAGO.some((p) => cifras.startsWith(p))) return 'pago';
  if (/^(800|900)/.test(cifras)) return 'gratuito';
  if (/^[67]/.test(cifras)) return 'movil';
  if (/^[89]/.test(cifras)) return 'fijo';
  return 'desconocido';
}

export interface ResultadoLlamada {
  veredicto: Veredicto;
  senales: Senal[];
  /** Datos del número que ayudan, aunque no sean señales de engaño. */
  notas: string[];
}

export function evaluarLlamada(numero: string, respuestas: Partial<Record<Pregunta, boolean>>): ResultadoLlamada {
  const senales: Senal[] = [];
  const notas: string[] = [];
  const tipo = numero.trim() ? tipoNumero(numero) : 'desconocido';

  if (respuestas.codigos) {
    senales.push({
      id: 'llamada-codigos',
      gravedad: 'alta',
      titulo: 'Te han pedido códigos o claves',
      detalle: 'Ningún banco, empresa ni organismo te pide nunca por teléfono un código de SMS, tus claves o los números de tu tarjeta. Es una estafa.',
    });
  }
  if (respuestas.aplicacion) {
    senales.push({
      id: 'llamada-aplicacion',
      gravedad: 'alta',
      titulo: 'Te han pedido instalar algo o ver tu pantalla',
      detalle: 'Con esas aplicaciones controlan tu móvil o tu ordenador y entran en tu banco. Es una estafa.',
    });
  }
  if (respuestas.dinero) {
    senales.push({
      id: 'llamada-dinero',
      gravedad: 'alta',
      titulo: 'Te han pedido mover dinero o pagar',
      detalle: 'No existen las «cuentas seguras». Tu banco nunca te pide que pases tu dinero a otra cuenta ni que hagas un Bizum para protegerlo.',
    });
  }
  if (respuestas.prisa) {
    senales.push({
      id: 'llamada-prisa',
      gravedad: 'media',
      titulo: 'Te han metido prisa o miedo',
      detalle: 'Es el truco para que no te pares a pensar. Cuelga con calma y compruébalo tú.',
    });
  }
  if (respuestas.identidad && (respuestas.prisa || respuestas.codigos || respuestas.aplicacion || respuestas.dinero)) {
    senales.push({
      id: 'llamada-suplantacion',
      gravedad: 'alta',
      titulo: 'Se hacen pasar por alguien de confianza',
      detalle: 'El número que sale en la pantalla se puede falsificar, aunque sea el de tu banco. Cuelga y llama tú al número oficial.',
    });
  }

  // El número.
  if (tipo === 'pago') {
    senales.push({
      id: 'llamada-numero-pago',
      gravedad: 'alta',
      titulo: 'Es un número de pago',
      detalle: 'Los números que empiezan por 803, 806, 807 o 905 cuestan mucho por minuto. No devuelvas la llamada.',
    });
  } else if (tipo === 'internacional-caro') {
    senales.push({
      id: 'llamada-internacional-caro',
      gravedad: 'alta',
      titulo: 'Es un número internacional muy caro',
      detalle: 'Ese prefijo no es de ningún país. Devolver la llamada puede costar mucho dinero.',
    });
  } else if (tipo === 'extranjero') {
    senales.push({
      id: 'llamada-extranjero',
      gravedad: respuestas.identidad ? 'media' : 'baja',
      titulo: 'Es un número de otro país',
      detalle: 'Un banco o un organismo español te llamaría desde un número español. No devuelvas llamadas perdidas de números extranjeros que no conoces.',
    });
  }
  if (respuestas.oferta) {
    if (tipo === 'comercial') {
      notas.push('Empieza por 400: es el prefijo obligatorio de las llamadas comerciales. Es publicidad legal; si no te interesa, puedes colgar.');
    } else if (tipo === 'movil' || tipo === 'fijo') {
      senales.push({
        id: 'llamada-comercial-ilegal',
        gravedad: 'media',
        titulo: 'Te venden algo desde un número normal',
        detalle: 'Desde octubre de 2026 las llamadas comerciales deben hacerse desde números que empiezan por 400. Si no, es ilegal y puede ser un engaño.',
      });
    }
  } else if (tipo === 'comercial') {
    notas.push('Empieza por 400: es una llamada comercial (publicidad). Las empresas no usan ese número para hablar de tu cuenta ni de un problema.');
  }
  if (tipo === 'gratuito') notas.push('Los números 800 y 900 son de atención al cliente. Aun así, el número que se ve se puede falsificar.');

  const altas = senales.filter((s) => s.gravedad === 'alta').length;
  const medias = senales.filter((s) => s.gravedad === 'media').length;
  const veredicto: Veredicto = altas > 0 || medias >= 2 ? 'rojo' : medias > 0 || senales.length > 0 ? 'ambar' : 'verde';
  return { veredicto, senales, notas };
}
