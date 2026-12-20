/**
 * Guía de las estafas más habituales en España, escrita para personas sin
 * conocimientos técnicos. Contenido propio de Defens@ (licencia del proyecto).
 *
 * Revisar cada pocos meses: las estafas cambian de forma, pero los trucos de
 * fondo (prisa, miedo, premio, petición de datos o dinero) se repiten.
 */
export interface Guia {
  id: string;
  titulo: string;
  /** Una frase: en qué consiste. */
  resumen: string;
  /** Cómo reconocerla (3 puntos). */
  senales: string[];
  /** Qué hacer (2-3 puntos). */
  queHacer: string[];
}

export const GUIAS: Guia[] = [
  {
    id: 'hola-mama',
    titulo: '«Hola mamá, este es mi número nuevo»',
    resumen: 'Alguien se hace pasar por tu hijo, nieto u otro familiar desde un número desconocido y te pide dinero urgente.',
    senales: [
      'Escribe desde un número que no tienes guardado y dice que ha cambiado de móvil.',
      'No puede hablar por teléfono: «tengo el micro roto», «estoy en una reunión».',
      'Pide un Bizum o una transferencia para pagar algo «hoy mismo».',
    ],
    queHacer: [
      'Llama al número de siempre de tu familiar antes de hacer nada.',
      'Haz una pregunta que solo él o ella sepa responder.',
      'No envíes dinero aunque insista o se enfade.',
    ],
  },
  {
    id: 'paquete',
    titulo: 'Paquete retenido o envío pendiente de pago',
    resumen: 'Un SMS o correo que parece de Correos o de una empresa de mensajería te pide pagar unos céntimos para recibir un paquete.',
    senales: [
      'Pide pagar una cantidad pequeña: «1,99 € de tasas», «gastos de aduana».',
      'Incluye un enlace con una dirección rara o acortada.',
      'Te mete prisa: «si no paga en 24 horas, se devolverá».',
    ],
    queHacer: [
      'No pulses el enlace. Si esperas un paquete, búscalo tú en la web oficial con el número de seguimiento de tu compra.',
      'Nunca escribas los datos de tu tarjeta en una web a la que llegaste por un SMS.',
    ],
  },
  {
    id: 'banco',
    titulo: 'Falso aviso del banco',
    resumen: 'Te avisan de un «acceso no autorizado» o una «compra sospechosa» y te piden entrar en un enlace o te llaman haciéndose pasar por tu banco.',
    senales: [
      'El mensaje puede aparecer en la misma conversación que los avisos reales del banco: no te fíes por eso.',
      'Te piden claves, códigos que te llegan por SMS o que «aceptes una operación para cancelarla».',
      'Te piden mover tu dinero a una «cuenta segura».',
    ],
    queHacer: [
      'Cuelga y llama tú al teléfono que aparece en tu tarjeta o en la app del banco.',
      'Tu banco nunca te pedirá claves ni códigos, ni que muevas tu dinero.',
      'Si ya diste datos, llama a tu banco cuanto antes para bloquear la tarjeta.',
    ],
  },
  {
    id: 'organismos',
    titulo: 'Multas, Hacienda y Seguridad Social',
    resumen: 'Mensajes que dicen venir de la DGT, la Agencia Tributaria o la Seguridad Social con una multa pendiente o una devolución.',
    senales: [
      'Llegan por SMS o correo con un enlace para pagar o para «cobrar» una devolución.',
      'Amenazan con recargos o embargos si no actúas enseguida.',
      'La dirección del enlace no termina en «.gob.es».',
    ],
    queHacer: [
      'No pulses el enlace. Entra tú en la web oficial escribiendo la dirección o en su app.',
      'Las multas de tráfico se consultan en la sede de la DGT y las devoluciones, en la web de la Agencia Tributaria.',
    ],
  },
  {
    id: 'whatsapp',
    titulo: 'Te piden un código: robo de tu cuenta de WhatsApp',
    resumen: 'Te piden que les reenvíes un código de 6 cifras que te acaba de llegar. Con él se quedan con tu WhatsApp y piden dinero a tus contactos.',
    senales: [
      '«Te he enviado un código por error, ¿me lo pasas?», incluso desde el número de un amigo.',
      'Te piden votar en un concurso o un sorteo y, para ello, darles un código.',
      'Te llega un SMS con un código que tú no has pedido.',
    ],
    queHacer: [
      'Nunca compartas un código que te llega por SMS, sea de quien sea.',
      'Activa la «Verificación en dos pasos» en los Ajustes de WhatsApp.',
      'Si ya lo diste, avisa a tus contactos por otra vía y vuelve a registrar WhatsApp con tu número.',
    ],
  },
  {
    id: 'segunda-mano',
    titulo: 'Compraventa entre particulares',
    resumen: 'En Wallapop, Vinted o similares, un falso comprador o vendedor intenta sacarte de la app para engañarte.',
    senales: [
      'Quiere hablar por WhatsApp o pagar fuera de la plataforma.',
      'Te manda un enlace para «recibir el dinero» o «confirmar el envío» que pide tu tarjeta.',
      'Te llega una «solicitud» de Bizum: si la aceptas, pagas tú, no cobras.',
    ],
    queHacer: [
      'Habla y paga siempre dentro de la propia app.',
      'Para cobrar no hace falta dar nunca los datos de tu tarjeta.',
    ],
  },
  {
    id: 'soporte',
    titulo: 'Falso servicio técnico',
    resumen: 'Te llaman o te sale un aviso en pantalla diciendo que tu ordenador tiene un virus, y te piden instalar un programa para «arreglarlo».',
    senales: [
      'Dicen ser de Microsoft, de tu compañía de teléfono o de tu banco.',
      'Te piden instalar AnyDesk, TeamViewer u otra app para ver tu pantalla.',
      'Un aviso en el navegador con sonido y un teléfono al que llamar.',
    ],
    queHacer: [
      'Cuelga. Ninguna empresa llama para avisar de virus.',
      'No instales nada que te pida un desconocido.',
      'Si ya les diste acceso, apaga el equipo y llama al 017.',
    ],
  },
  {
    id: 'inversiones',
    titulo: 'Inversiones milagro y famosos falsos',
    resumen: 'Anuncios o mensajes que prometen ganar mucho dinero con criptomonedas o inversiones, a menudo con la cara de un famoso.',
    senales: [
      'Prometen ganancias garantizadas o muy altas en poco tiempo.',
      'Usan noticias falsas con famosos o presentadores conocidos.',
      'Al principio te dejan «ganar» un poco para que metas más dinero.',
    ],
    queHacer: [
      'Nadie puede garantizar ganancias: desconfía siempre.',
      'Comprueba si la empresa está registrada en la web de la CNMV.',
      'No instales apps de inversión que te recomiende un desconocido.',
    ],
  },
  {
    id: 'trabajo',
    titulo: 'Ofertas de trabajo demasiado fáciles',
    resumen: 'Te ofrecen dinero por tareas sencillas desde el móvil (dar «me gusta», escribir opiniones) y al final te piden pagar.',
    senales: [
      'Contactan por WhatsApp o Telegram sin que hayas enviado ningún currículum.',
      'Pagan mucho por muy poco trabajo.',
      'Después te piden un depósito o una «inversión» para seguir cobrando.',
    ],
    queHacer: [
      'Un trabajo real nunca te pide dinero.',
      'Bloquea y borra la conversación.',
    ],
  },
  {
    id: 'tiendas-falsas',
    titulo: 'Tiendas falsas y chollos en redes sociales',
    resumen: 'Webs que imitan tiendas conocidas o anuncian precios increíbles y nunca envían nada.',
    senales: [
      'Descuentos enormes en productos caros o muy buscados.',
      'Solo aceptan transferencia, Bizum o criptomonedas.',
      'La web es muy nueva y no hay opiniones fuera de la propia página.',
    ],
    queHacer: [
      'Comprueba la tienda en Defens@ antes de pagar.',
      'Paga con tarjeta o PayPal: se puede reclamar si no llega nada.',
    ],
  },
  {
    id: 'alquiler',
    titulo: 'Alquileres y reservas falsos',
    resumen: 'Pisos o apartamentos de vacaciones muy baratos que piden una señal por adelantado, o falsos mensajes de un hotel para «confirmar la reserva».',
    senales: [
      'El dueño «está fuera» y no puede enseñarte el piso.',
      'Piden pagar la señal por transferencia o Bizum antes de verlo.',
      'Un mensaje del «hotel» te pide confirmar la reserva en un enlace con tu tarjeta.',
    ],
    queHacer: [
      'No pagues nada sin haber visto el piso o hablado con la agencia por su teléfono oficial.',
      'Las reservas se confirman dentro de la web o la app donde reservaste.',
    ],
  },
];

/** Qué guía explica cada señal del resultado (para el botón «Aprende más»). */
const GUIA_POR_SENAL: Record<string, string> = {
  'mensaje-familiar-numero-nuevo': 'hola-mama',
  'mensaje-pago-envio': 'paquete',
  'mensaje-pide-tarjeta': 'banco',
  'mensaje-organismo': 'organismos',
  'mensaje-pide-codigo': 'whatsapp',
  'mensaje-acceso-remoto': 'soporte',
  'mensaje-inversion-milagro': 'inversiones',
  'mensaje-trabajo-facil': 'trabajo',
  'mensaje-pago-tarjeta-regalo': 'soporte',
};

/** Marcas de bancos y organismos para enlazar la guía cuando se suplantan. */
const BANCOS = /(BBVA|Santander|CaixaBank|Sabadell|ING|Openbank|Unicaja|Ibercaja|Abanca|Kutxabank|Bankinter|Cajamar|Caja Rural|Laboral Kutxa|EVO|Revolut|Bizum)/;
const ORGANISMOS = /(Agencia Tributaria|DGT|Seguridad Social)/;

/** La guía más relacionada con lo que se ha encontrado, si la hay. */
export function guiaParaSenales(senales: { id: string; titulo: string }[]): Guia | undefined {
  for (const s of senales) {
    const directa = GUIA_POR_SENAL[s.id];
    if (directa) return GUIAS.find((g) => g.id === directa);
    if (s.id === 'suplantacion' || s.id === 'imitacion') {
      if (/Correos|SEUR|DHL|GLS|MRW|UPS/.test(s.titulo)) return GUIAS.find((g) => g.id === 'paquete');
      if (BANCOS.test(s.titulo)) return GUIAS.find((g) => g.id === 'banco');
      if (ORGANISMOS.test(s.titulo)) return GUIAS.find((g) => g.id === 'organismos');
      if (/WhatsApp/.test(s.titulo)) return GUIAS.find((g) => g.id === 'whatsapp');
    }
  }
  return undefined;
}
