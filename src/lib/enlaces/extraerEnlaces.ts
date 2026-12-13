import { parse } from 'tldts';

// Candidatos: con http(s)://, con www., o con forma de dominio (palabra.terminación/ruta).
const PATRON =
  /(?:https?:\/\/[^\s<>"'«»]+|www\.[^\s<>"'«»]+|\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+(?:\/[^\s<>"'«»]*)?)/giu;

/**
 * Saca los enlaces que hay dentro de un texto (un SMS, un correo…).
 * Descarta cosas que parecen dominios pero no lo son, como «1,99» o «23.59».
 */
export function extraerEnlaces(texto: string): string[] {
  const vistos = new Set<string>();
  for (const coincidencia of texto.matchAll(PATRON)) {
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
