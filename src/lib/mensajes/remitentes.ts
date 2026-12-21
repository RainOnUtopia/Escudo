/**
 * Direcciones de correo dentro del mensaje (el remitente «De: …» o un correo de contacto).
 * El dominio ya se revisa como un enlace; aquí se mira lo que eso no ve: una empresa
 * que dice escribir desde Gmail, Hotmail u Outlook.
 */
import { parse } from 'tldts';
import { extraerEnlaces } from '../enlaces/extraerEnlaces';
import { MARCAS } from '../enlaces/listas';
import type { Senal } from '../enlaces/tipos';

const CORREO = /([a-z0-9._%+-]{1,64})@([a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,4})/gi;
const GRATUITOS = /^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|aol|gmx|proton|protonmail|mail|yandex|zoho|qq|163)\.[a-z.]{2,8}$/;
/** Palabras de empresa u organismo que nadie usaría en un correo personal. */
const OFICIALES = /\b(soporte|support|atencion|atencionalcliente|clientes|seguridad|security|alertas?|avisos?|notificaciones?|verificacion|facturacion|departamento|administracion|oficina|agencia|banco|bank|envios?|paqueteria|reembolsos?|devoluciones)\b/;

function sinTildes(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Nombre que acompaña a la dirección: «De: Correos <x@…>» o «Correos <x@…>». */
function nombreVisible(texto: string, indice: number): string {
  const inicioLinea = texto.lastIndexOf('\n', indice) + 1;
  return texto.slice(Math.max(inicioLinea, indice - 80), indice).replace(/^(de|from|remitente)\s*:\s*/i, '');
}

export function senalesRemitente(texto: string): Senal[] {
  const recorte = texto.slice(0, 20_000);
  for (const m of [...recorte.matchAll(CORREO)].slice(0, 10)) {
    const usuario = sinTildes(m[1]!);
    const dominio = m[2]!.toLowerCase();
    if (!GRATUITOS.test(dominio)) continue;
    const contexto = `${sinTildes(nombreVisible(recorte, m.index))} ${usuario.replace(/[._%+-]+/g, ' ')}`;
    const palabras = contexto.split(/[^a-z0-9]+/).filter(Boolean);
    const marca = MARCAS.find((mm) => mm.claves.some((c) => c.length >= 4 && (palabras.includes(c) || (c.length >= 8 && palabras.join('').includes(c)))));
    if (marca) {
      return [
        {
          id: 'mensaje-remitente-gratuito',
          gravedad: 'alta',
          titulo: `Dice ser de ${marca.nombre}, pero escribe desde ${dominio}`,
          detalle: `${marca.nombre} usa sus propias direcciones (${marca.oficiales[0]}). Un correo de Gmail, Hotmail u Outlook lo puede crear cualquiera.`,
        },
      ];
    }
    if (OFICIALES.test(contexto)) {
      return [
        {
          id: 'mensaje-remitente-gratuito',
          gravedad: 'media',
          titulo: `Un «servicio oficial» que escribe desde ${dominio}`,
          detalle: 'Las empresas y los organismos usan sus propias direcciones. Un correo gratuito lo puede crear cualquiera.',
        },
      ];
    }
  }
  return [];
}

/* ---------- SMS «de una empresa» que llega desde un número de móvil ---------- */

const MOVIL = /(?:\+34|0034)?[\s.-]?([67]\d{2})[\s.-]?(\d{2,3})[\s.-]?(\d{2,3})[\s.-]?(\d{0,3})/g;
// Entre particulares es normal darse el móvil: eso lo cubre la regla de «fuera de la app».
const PARTICULARES = new Set(['Wallapop', 'Vinted']);
const AMBIGUAS = new Set(['orange', 'ing', 'hacienda', 'gls', 'mrw', 'seur', 'temu', 'zara', 'nike']);

/** Marca o entidad que nombra el mensaje (bancos, paquetería, organismos…), o null. */
export function entidadNombrada(texto: string): string | null {
  const palabras = sinTildes(texto.slice(0, 5000)).split(/[^a-z0-9]+/).filter(Boolean);
  const junto = palabras.join('');
  const marca = MARCAS.find(
    (m) =>
      !PARTICULARES.has(m.nombre) &&
      m.claves.some((c) => (c.length >= 8 ? junto.includes(c) : !AMBIGUAS.has(c) && palabras.includes(c))),
  );
  return marca?.nombre ?? null;
}

/** Posiciones de los números de móvil españoles (9 cifras que empiezan por 6 o 7). */
function moviles(texto: string): number[] {
  const posiciones: number[] = [];
  for (const m of texto.slice(0, 5000).matchAll(MOVIL)) {
    if (`${m[1]}${m[2]}${m[3]}${m[4]}`.length === 9) posiciones.push(m.index);
    if (posiciones.length >= 5) break;
  }
  return posiciones;
}

/**
 * Las empresas y los organismos envían sus SMS con su nombre como remitente («BBVA»,
 * «Correos»), no desde un móvil. En una captura, el remitente sale arriba del todo.
 */
export function senalesRemitenteMovil(texto: string): Senal[] {
  const entidad = entidadNombrada(texto);
  if (!entidad) return [];
  const posiciones = moviles(texto);
  if (posiciones.length === 0) return [];
  // En una captura, el remitente es la primera línea y casi no tiene letras («+34 612 34 56 78»).
  const inicio = texto.length - texto.trimStart().length;
  const primeraLinea = texto.slice(inicio).split('\n')[0] ?? '';
  const arriba =
    posiciones.some((p) => p >= inicio && p < inicio + primeraLinea.length) && (primeraLinea.match(/[a-záéíóúñ]/gi)?.length ?? 0) <= 15;
  return [
    arriba
      ? {
          id: 'mensaje-remitente-movil',
          gravedad: 'alta',
          titulo: `Dice ser de ${entidad}, pero llega desde un número de móvil`,
          detalle: 'Las empresas y los organismos envían sus SMS con su nombre como remitente, no desde un móvil normal.',
        }
      : {
          id: 'mensaje-remitente-movil',
          gravedad: 'media',
          titulo: `Dice ser de ${entidad}, pero te da un número de móvil`,
          detalle: 'Una empresa o un organismo no te pediría llamar o escribir a un móvil normal. Usa el teléfono de su web oficial.',
        },
  ];
}

/* ---------- Dice ser de una entidad, pero el enlace es de otra web ---------- */

const OFICIALES_MARCAS = new Set(MARCAS.flatMap((m) => m.oficiales));
const CLAVES_MARCAS = MARCAS.flatMap((m) => m.claves);

/**
 * «Seguridad Social: renueve su tarjeta en tse-renovacion.es». Si el enlace lleva el nombre
 * de la marca, ya lo avisa la revisión del enlace («Se hace pasar por…»). Aquí se ve lo que
 * esa revisión no puede: un enlace a una web cualquiera en un mensaje que dice ser oficial.
 * No avisa si el enlace es la web oficial de cualquier marca conocida (p. ej. una tienda que
 * manda el seguimiento de la empresa de paquetería).
 */
export function senalesEnlaceNoOficial(texto: string): Senal[] {
  // La entidad la tiene que nombrar el texto, no la dirección del enlace (share.google, bbva.es…).
  const sinEnlaces = texto.slice(0, 5000).replace(/\S*[a-z0-9-]\.[a-z]{2,}\S*/gi, ' ');
  if (sinEnlaces.trim().split(/\s+/).length < 4) return [];
  const entidad = entidadNombrada(sinEnlaces);
  if (!entidad) return [];
  for (const enlace of extraerEnlaces(texto)) {
    let host: string;
    try {
      host = new URL(/^https?:\/\//i.test(enlace) ? enlace : `https://${enlace}`).hostname.toLowerCase();
    } catch {
      continue;
    }
    const dominio = parse(host).domain ?? host;
    if (OFICIALES_MARCAS.has(dominio)) continue;
    const sinPuntos = host.replace(/[^a-z0-9]/g, '');
    if (CLAVES_MARCAS.some((c) => c.length >= 4 && sinPuntos.includes(c))) continue; // Lo avisa la revisión del enlace.
    return [
      {
        id: 'mensaje-enlace-no-oficial',
        gravedad: 'media',
        titulo: `Dice ser de ${entidad}, pero el enlace no es de su web`,
        detalle: `El enlace lleva a ${dominio}, que no es la web oficial. Entra tú en la app o la web oficial, sin usar el enlace.`,
      },
    ];
  }
  return [];
}
