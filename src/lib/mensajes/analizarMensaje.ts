import { calcularVeredicto } from '../enlaces/analizarEnlace';
import { sinTildes } from '../enlaces/punycode';
import type { Senal, Veredicto } from '../enlaces/tipos';
import { senalesEnlaceNoOficial, senalesRemitente, senalesRemitenteMovil } from './remitentes';
import { senalesIban, senalesPagoCripto, senalesTelefono } from './telefonosYCuentas';

/**
 * Analiza el texto de un SMS, WhatsApp o correo buscando los trucos típicos de
 * las estafas. Funciona en el propio móvil: el texto no se envía a ningún sitio.
 *
 * Son reglas sencillas y explicables. No pretenden entender el mensaje, sino
 * reconocer las frases que se repiten en casi todos los engaños: prisa, miedo,
 * premios, «hola mamá», y peticiones de dinero, códigos o datos.
 */
export interface AnalisisMensaje {
  veredicto: Veredicto;
  senales: Senal[];
}

interface Regla {
  id: string;
  gravedad: Senal['gravedad'];
  titulo: string;
  detalle: string;
  /** Todas las condiciones deben cumplirse (sobre el texto en minúsculas y sin tildes). */
  condiciones: RegExp[];
  /** Si esto aparece, la regla no se aplica (evita falsos avisos conocidos). */
  excepto?: RegExp;
}

const REGLAS: Regla[] = [
  {
    id: 'familiar-numero-nuevo',
    gravedad: 'alta',
    titulo: 'Dice ser un familiar con un número nuevo',
    detalle: 'Es el engaño del «Hola mamá». Llama al número de siempre de tu familiar antes de hacer nada.',
    condiciones: [
      /\b(hola|ola|holi|ei|hey)\s+(mama|papa|mami|papi|abuel[oa]|hij[oa]|tia|tio|mare|pare|iaia|avi)\b/,
      /(numero nuevo|nuevo numero|nou numero|numero nou|movil nuevo|telefono nuevo|se me ha (roto|caido|mojado)|he perdido el movil|movil (roto|estropeado)|este es mi numero|guarda (este|mi) numero)/,
    ],
  },
  {
    id: 'pide-codigo',
    gravedad: 'alta',
    titulo: 'Te pide un código o una contraseña',
    detalle: 'Nadie de confianza te pedirá un código que te llega por SMS. Con él pueden entrar en tu banco o tu WhatsApp.',
    condiciones: [
      /\b((re)?envia(r|rme|me|nos)?|(re)?envienos|manda(r|rme|me)?|mandenos|dime|dinos|digame|diganos|decirme|pasa(r|rme|me)|facilita(r|rnos|nos)?|faciliteme|facilitenos|indica(r|rnos|nos)?|indiquenos|proporcione(nos)?|comuniquenos|introduc(e|ir)|confirma(r)?|compart(e|ir)|escrib(e|ir)|digues|envia'm|passa'm)\b[^.!?\n]{0,60}\b(codigo|codi|clave|pin|contrasena|contrasenya|password|sms que te|numero que te)\b/,
    ],
  },
  {
    // «Te he enviado un código por error, ¿me lo reenvías?»: el robo de cuentas de WhatsApp.
    id: 'pide-codigo',
    gravedad: 'alta',
    titulo: 'Te pide un código o una contraseña',
    detalle: 'Nadie de confianza te pedirá un código que te llega por SMS. Con él pueden entrar en tu banco o tu WhatsApp.',
    condiciones: [
      /\b(codigo|codi|clave|pin)\b/,
      /(por error|\bme lo (reenvias|envias|pasas|mandas|dices|puedes)|reenviamelo|pasamelo|mandamelo|dimelo|envia'?m-?lo)/,
    ],
  },
  {
    id: 'pide-tarjeta',
    gravedad: 'alta',
    titulo: 'Pide los datos de tu tarjeta o tu banco',
    detalle: 'Los bancos y organismos nunca piden por mensaje el número de la tarjeta, el CVV ni las claves.',
    condiciones: [
      /\b(numero de (la |tu |su )?tarjeta|datos (de (la |tu |su )?tarjeta|bancarios)|cvv|cvc|codigo de seguridad de|fecha de caducidad|dades bancaries|numero de (la |tu )?targeta|clave(s)? de acceso|firma digital|coordenadas|(introduzca|introduce|introducir|confirme|confirma|actualice|actualiza|verifique|verifica) (los datos de )?(su|tu) tarjeta)\b/,
    ],
  },
  {
    id: 'acceso-remoto',
    gravedad: 'alta',
    titulo: 'Quiere controlar tu móvil u ordenador',
    detalle: 'Con estas apps un desconocido puede ver tu pantalla y entrar en tu banco. No las instales si te lo piden.',
    condiciones: [/\b(anydesk|teamviewer|rustdesk|quick ?support|acceso remoto|control remoto|any desk)\b/],
  },
  {
    id: 'pago-tarjeta-regalo',
    gravedad: 'alta',
    titulo: 'Pide pagar con tarjetas regalo',
    detalle: 'Ninguna empresa ni organismo cobra con tarjetas regalo o recargas. Es una forma de pago típica de estafas.',
    condiciones: [
      /\b(tarjetas? regalo|tarjetas? de regalo|gift ?cards?|paysafecard|google play|itunes|apple gift|steam|neosurf|codigos? de recarga|targetes? regal)\b/,
      /\b(compra|comprar|paga|pagar|pago|abona|abonar|envia|enviar|manda|mandar|foto|codigo)\b/,
    ],
  },
  {
    id: 'inversion-milagro',
    gravedad: 'alta',
    titulo: 'Promete ganar dinero fácil',
    detalle: 'Nadie puede garantizar ganancias. Las «inversiones» con beneficios asegurados son siempre un engaño.',
    condiciones: [
      /\b(invierte|invertir|inversion|bitcoin|cripto|criptomoneda|trading|forex|rentabilidad|ganancias|beneficios|ingresos)\b/,
      /\b(garantizad[oa]s?|asegurad[oa]s?|sin riesgo|diari[oa]s?|al dia|cada dia|semanal(es)?|al mes|cada mes|mensuales|famos[oa]s|duplica|multiplica|\d+ ?% (al|cada|mensual|diario|semanal))\b/,
    ],
  },
  {
    id: 'pide-dinero',
    gravedad: 'media',
    titulo: 'Te pide dinero',
    detalle: 'Si alguien te pide un Bizum o una transferencia por mensaje, confírmalo antes llamando tú a esa persona.',
    // «Has recibido 15 € de Ana» es un aviso de cobro, no una petición.
    excepto: /\b(has recibido|hemos recibido|te han (enviado|pagado|hecho)|te ha (enviado|pagado|hecho)|se (te )?ha (abonado|ingresado))\b/,
    condiciones: [
      /\b(bizum|transferencia|ingresa|ingresar|ingreso|presta|prestame|dejame dinero|envia(me)? dinero|necesito dinero|necesito que me (pagues|hagas)|haz(me)? (un|el) pago|fes(-me)? un bizum)\b/,
    ],
  },
  {
    id: 'pago-envio',
    gravedad: 'media',
    titulo: 'Pide pagar algo para recibir un paquete',
    detalle: 'Es el engaño del paquete retenido. Si esperas un envío, búscalo tú en la web oficial de la empresa.',
    condiciones: [
      /\b(paquete|envio|entrega|pedido|aduana|aduanas|repartidor|paquet|enviament|lliurament)\b/,
      /(\b(paga|pagar|abona|abonar|tasa|tasas|coste|importe|gastos|pendiente de pago|pagament)\b|\d+[.,]\d{2} ?(€|eur)|€ ?\d)/,
    ],
  },
  {
    id: 'organismo',
    gravedad: 'media',
    titulo: 'Dice venir de un organismo público',
    detalle: 'Hacienda, la DGT o la Seguridad Social no avisan de multas ni devoluciones con un enlace por SMS.',
    condiciones: [
      /\b(hacienda|agencia tributaria|aeat|dgt|trafico|seguridad social|policia|guardia civil|mossos|ministerio|juzgado|tribunal|tresoreria|agencia tributaria de catalunya|atc)\b/,
      /\b(multa|sancion|deuda|devolucion|reembolso|reintegro|pagar|pago|abonar|embargo|citacion|denuncia|expediente)\b/,
    ],
  },
  {
    id: 'premio',
    gravedad: 'media',
    titulo: 'Habla de premios o regalos',
    detalle: 'Si no has participado en nada, no puedes haber ganado. Los premios por sorpresa son un gancho.',
    condiciones: [
      /\b(has (sido )?(ganado|seleccionad[oa]|elegid[oa])|ganador|ganadora|premio|sorteo|regalo gratis|has guanyat|premi)\b/,
    ],
  },
  {
    id: 'amenaza',
    gravedad: 'media',
    titulo: 'Te asusta con bloqueos o sanciones',
    detalle: 'Meter miedo es un truco para que actúes sin pensar. Comprueba la noticia por otra vía.',
    condiciones: [
      /\b(bloquead[oa]|bloqueo|suspendid[oa]|suspension|cancelad[oa]|desactivad[oa]|restringid[oa]|cargo no autorizado|compra no reconocida|acceso (no autorizado|sospechoso)|movimiento sospechoso|bloquejat|bloquejada|suspes[oa]?)\b/,
    ],
  },
  {
    id: 'prisa',
    gravedad: 'media',
    titulo: 'Te mete prisa',
    detalle: 'Las empresas serias dan tiempo. Las prisas son para que no lo consultes con nadie.',
    // Los códigos de un solo uso caducan en minutos: no es una prisa sospechosa.
    excepto: /\b(codigo|clave)\b[^.]{0,40}\bes:? \d{4,8}\b/,
    condiciones: [
      // «Llegará en 10 minutos» o «caduca el 03/03» son avisos normales; la prisa es un plazo para actuar.
      /\b(urgente|urgent|urgentemente|inmediatamente|de inmediato|cuanto antes|hoy mismo|ultimo aviso|ultima oportunidad|en las proximas \d+ ?h|(antes de|en un plazo de|dispone de|tiene|solo) \d+ ?(h|horas|minutos)|antes de las \d|\d+ ?h para|(caduca|expira|vence) (hoy|manana|en \d+ ?(h|horas|minutos))|ara mateix|avui mateix)\b/,
    ],
  },
  {
    // Compraventa entre particulares: «ya te he pagado, pulsa aquí para cobrar».
    id: 'segunda-mano-cobrar',
    gravedad: 'alta',
    titulo: 'Te dice que ya te ha pagado y que pulses para cobrar',
    detalle: 'En Wallapop o Vinted el dinero se cobra dentro de la app, nunca desde un enlace ni dando tu tarjeta. Es un engaño para vendedores.',
    condiciones: [
      /\b(ya te (he|hemos) (pagado|enviado el (dinero|pago)|hecho el pago)|pago (realizado|completado|confirmado|recibido)|(has recibido|tienes) (un|el) pago|el comprador (ha pagado|ya pago)|fondos (disponibles|pendientes))\b/,
      /(\b(cobrar|recibir (el|tu|los) (dinero|pago|fondos)|confirmar (el|la|tu) (pago|venta|tarjeta)|reclamar (el|tu) (dinero|pago)|liberar (el|los) (pago|fondos)|introduce (tu|los datos de tu) tarjeta)\b|https?:\/\/|www\.|\b[a-z0-9-]+\.(com|es|net|org|info|top|xyz|shop|site|online|app)\b)/,
    ],
  },
  {
    id: 'segunda-mano-envio',
    gravedad: 'alta',
    titulo: 'Te manda un enlace o un formulario para «el envío»',
    detalle: 'Los envíos de Wallapop y Vinted se gestionan dentro de la app. Un enlace aparte para el envío o el pago es un engaño.',
    condiciones: [
      /\b(wallapop|vinted|milanuncios|wallapay|envio protegido|envios? (de|con) (wallapop|vinted))\b/,
      /(https?:\/\/|www\.|\b(formulario|rellena|rellenar|enlace|link)\b)/,
    ],
    excepto: /\b(wallapop|vinted)\.(com|es)\b(?![.-])/,
  },
  {
    id: 'segunda-mano-fuera',
    gravedad: 'media',
    titulo: 'Quiere seguir la conversación fuera de la app',
    detalle: 'Sacarte del chat de Wallapop o Vinted es el primer paso para estafarte: fuera de la app no hay protección ni ayuda.',
    condiciones: [
      /\b(wallapop|vinted|milanuncios|anuncio|articulo|producto|el (movil|sofa|bolso|abrigo|libro|coche|ordenador|patinete))\b/,
      /\b(hablamos por|escribeme (al|por)|pasame tu (whatsapp|numero|telefono|correo|email)|mejor por (whatsapp|correo|email|telegram)|agrega(me)? (al|por) whatsapp|te escribo (por|al) whatsapp|fuera de la (app|aplicacion|plataforma)|sin pasar por (la app|wallapop|vinted))\b/,
    ],
  },
  {
    // «iPhone 16 por 9,99 €»: nadie regala un producto caro. Es el gancho de una tienda falsa.
    id: 'chollo-imposible',
    gravedad: 'media',
    titulo: 'Un producto caro a un precio imposible',
    detalle: 'Nadie vende un móvil, una consola o un electrodoméstico caro por unos pocos euros. Es el gancho de una tienda falsa.',
    condiciones: [
      /\b(iphone|ipad|macbook|apple watch|airpods|samsung galaxy|galaxy s\d+|playstation|ps5|xbox|nintendo switch|dyson|thermomix|televisor|smart tv|portatil)\b/,
      /\b(por|a|solo|precio:?) \d{1,2}([,.]\d{1,2})? ?(€|eur|euros)/,
    ],
  },
  {
    // Cargo o renovación falsos con un teléfono: al llamar, piden datos o instalar un programa.
    id: 'llamar-por-cargo',
    gravedad: 'alta',
    titulo: 'Te pide llamar por un cargo que no reconoces',
    detalle: 'Es un engaño habitual: al llamar, te piden datos de la tarjeta o que instales un programa. Revisa tus compras entrando tú en la app o la web oficial.',
    condiciones: [
      /\b(paypal|amazon|apple|icloud|microsoft|windows|norton|mcafee|avast|antivirus|netflix|geek squad)\b/,
      /\b(cargo|cobro|renovad[oa]|renovacion|suscripcion|compra|pedido)\b/,
      /\b(llame|llama|llamar|contacte|contacta|telefono|tel)\b[^.]{0,40}\d{3}/,
    ],
  },
  {
    id: 'trabajo-facil',
    gravedad: 'media',
    titulo: 'Ofrece un trabajo demasiado fácil',
    detalle: 'Las ofertas que pagan mucho por dar «me gusta» o por trabajar desde el móvil suelen acabar pidiéndote dinero.',
    condiciones: [
      /\b(trabajo|empleo|oferta laboral|reclutador|recruiter|feina|buscamos personal|se busca personal|buscamos colaboradores|personal para|gana dinero|ganar dinero|dinero extra|ingresos extra)\b/,
      /\b(desde casa|desde el movil|al dia|por dia|diarios|pago diario|me gusta|likes|resenas|valorando|valorar (hoteles|productos|apps|aplicaciones)|sin experiencia|telegram|\d+ ?€ ?(al|por) dia)\b/,
    ],
  },
];

/** Analiza el texto de un mensaje. Si no hay texto que analizar, no da señales. */
/** Tamaño máximo que se analiza: un mensaje real cabe de sobra y así el tiempo está acotado. */
export const MAX_TEXTO = 20_000;
const PESO = { alta: 0, media: 1, baja: 2 } as const;

export function analizarMensaje(texto: string): AnalisisMensaje {
  const normalizado = sinTildes(texto.slice(0, MAX_TEXTO).toLowerCase()).replace(/\s+/g, ' ');
  // Un enlace suelto (sin más texto) no es un mensaje. Se cuenta palabra a palabra
  // (sin expresiones que retrocedan, que se volverían lentísimas con textos raros).
  const palabras = normalizado.split(' ').filter((p) => p && !/\.[a-z]{2,}/.test(p.slice(0, 300)));
  // Teléfonos y cuentas se miran siempre: alguien puede pegar solo un número.
  const extra = [...senalesTelefono(texto, normalizado), ...senalesIban(texto), ...senalesRemitente(texto), ...senalesRemitenteMovil(texto), ...senalesEnlaceNoOficial(texto), ...senalesPagoCripto(texto)];
  if (palabras.length < 3) return { veredicto: calcularVeredicto(extra, false), senales: extra };

  const senales: Senal[] = REGLAS.filter((regla) => regla.condiciones.every((c) => c.test(normalizado)) && !regla.excepto?.test(normalizado)).map(
    ({ id, gravedad, titulo, detalle }) => ({ id: `mensaje-${id}`, gravedad, titulo, detalle }),
  );
  // Dos reglas pueden dar la misma señal: se deja una.
  const vistas = new Set<string>();
  for (let i = senales.length - 1; i >= 0; i--) {
    if (vistas.has(senales[i]!.id)) senales.splice(i, 1);
    else vistas.add(senales[i]!.id);
  }
  senales.push(...extra);
  senales.sort((a, b) => PESO[a.gravedad] - PESO[b.gravedad]);

  // Varias señales medias juntas (prisa + miedo + dinero…) son el patrón de casi
  // todas las estafas: se trata como peligro claro.
  const medias = senales.filter((s) => s.gravedad === 'media').length;
  const veredicto: Veredicto = medias >= 3 ? 'rojo' : calcularVeredicto(senales, false);
  return { veredicto, senales };
}
