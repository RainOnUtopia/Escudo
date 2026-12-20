/**
 * Guía de las estafas más habituales en España, escrita para personas sin
 * conocimientos técnicos. Contenido propio de Defens@ (licencia del proyecto).
 *
 * Revisar cada pocos meses: las estafas cambian de forma, pero los trucos de
 * fondo (prisa, miedo, premio, petición de datos o dinero) se repiten.
 */
import datos from './guias.json' with { type: 'json' };

export interface Guia {
  id: string;
  titulo: string;
  /** Una frase: en qué consiste. */
  resumen: string;
  /** Cómo reconocerla (2-4 puntos). */
  senales: string[];
  /** Qué hacer (2-3 puntos). */
  queHacer: string[];
  /** Palabras que delatan que un aviso de INCIBE trata de esta estafa (sin tildes, en minúsculas). */
  claves: string[];
  /** Orden en que se prueban las guías al clasificar (1 = primero). Las más concretas van antes. */
  prioridad: number;
  /** Fecha en que se añadió (las guías nuevas se marcan como «Nueva» durante un mes). */
  anadida?: string;
  /** Aviso de INCIBE a partir del que se redactó. */
  origen?: { fuente: string; enlace: string };
}

/**
 * Las guías viven en guias.json para que la tarea semanal de GitHub pueda proponer
 * guías nuevas (redactadas con IA) como un cambio que hay que aprobar.
 */
export const GUIAS: Guia[] = datos.guias;

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
}

/**
 * ¿De qué guía habla un aviso? Se busca cada palabra clave al principio de una palabra
 * del título («multa» encuentra «multas»). Sin IA: es predecible y no se equivoca de
 * forma sorprendente.
 */
export function clasificarAviso(titulo: string, guias: Guia[] = GUIAS): string | null {
  const texto = ` ${normalizar(titulo).replace(/[^a-z0-9 ]/g, ' ')} `;
  const ordenadas = [...guias].sort((a, b) => a.prioridad - b.prioridad);
  for (const guia of ordenadas) {
    if (guia.claves.some((clave) => texto.includes(` ${normalizar(clave)}`))) return guia.id;
  }
  return null;
}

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
