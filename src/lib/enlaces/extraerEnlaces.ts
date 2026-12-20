import { parse } from 'tldts';

// Candidatos: con http(s)://, con www., o con forma de dominio (palabra.terminación/ruta).
// Todas las repeticiones tienen tope (63 caracteres por parte del nombre, 2048 por enlace),
// para que un texto raro y muy largo no deje la app bloqueada.
const PATRON =
  /(?:https?:\/\/[^\s<>"'«»]{1,2048}|www\.[^\s<>"'«»]{1,2048}|\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?){1,10}(?:\/[^\s<>"'«»]{0,2048})?)/giu;
const MAX_TEXTO = 20_000;
const MAX_ENLACES = 50;

/**
 * Saca los enlaces que hay dentro de un texto (un SMS, un correo…).
 * Descarta cosas que parecen dominios pero no lo son, como «1,99» o «23.59».
 */
export function extraerEnlaces(texto: string): string[] {
  const vistos = new Set<string>();
  for (const coincidencia of texto.slice(0, MAX_TEXTO).matchAll(PATRON)) {
    if (vistos.size >= MAX_ENLACES) break;
    // «soporte.correos.es@gmail.com»: lo de antes de la arroba es el nombre de usuario, no una web.
    if (texto[coincidencia.index + coincidencia[0].length] === '@') continue;
    const candidato = coincidencia[0].replace(/[)\].,;:!?]+$/u, '');
    const servidor = candidato
      .replace(/^https?:\/\//i, '')
      .split(/[/?#]/)[0]!
      .split('@')
      .pop()!
      .split(':')[0]!
      .toLowerCase();
    const datos = parse(servidor);
    const esIpCompleta = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(servidor);
    const esDireccion = esIpCompleta || (!datos.isIp && datos.domain !== null && datos.isIcann === true);
    if (esDireccion) vistos.add(candidato);
  }
  return [...vistos];
}
