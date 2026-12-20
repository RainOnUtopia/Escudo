/**
 * Descubre adónde lleva un enlace acortado (bit.ly, tinyurl…) sin visitar el destino.
 *
 * Solo se pregunta al propio acortador: su respuesta es una redirección que dice
 * la dirección real. Si esa dirección es otro acortador, se repite (como mucho 4
 * veces). La web de destino nunca se visita desde aquí.
 */
import { parse } from 'tldts';
import { ACORTADORES } from '../src/lib/enlaces/listas';
import { esDireccionPublica } from './pagina';

const MAX_SALTOS = 4;

export function esAcortador(url: URL): boolean {
  const dominio = parse(url.hostname).domain;
  return dominio !== null && ACORTADORES.has(dominio);
}

/** Devuelve la dirección final, o null si no se pudo saber. */
export async function desacortar(
  inicial: URL,
  opciones: { tiempoMs?: number; fetcher?: typeof fetch } = {},
): Promise<string | null> {
  const pedir = opciones.fetcher ?? fetch;
  // Tiempo TOTAL para todos los saltos: la persona está esperando el resultado.
  const fin = Date.now() + (opciones.tiempoMs ?? 2500);
  let actual = inicial;

  for (let salto = 0; salto < MAX_SALTOS; salto++) {
    if (!esDireccionPublica(actual) || !esAcortador(actual)) return null;
    const restante = fin - Date.now();
    if (restante < 200) return null;
    let respuesta: Response;
    try {
      respuesta = await pedir(actual.href, {
        method: 'HEAD',
        redirect: 'manual',
        headers: { 'User-Agent': 'DefensaBot/0.2 (+https://github.com/RainOnUtopia/Escudo)' },
        signal: AbortSignal.timeout(restante),
      });
    } catch {
      return null;
    }
    await respuesta.body?.cancel();

    const destino = respuesta.headers.get('Location');
    if (respuesta.status < 300 || respuesta.status >= 400 || !destino) return null;
    let siguiente: URL;
    try {
      siguiente = new URL(destino, actual);
    } catch {
      return null;
    }
    if (siguiente.protocol !== 'https:' && siguiente.protocol !== 'http:') return null;
    if (!esAcortador(siguiente)) return siguiente.href.slice(0, 2048);
    actual = siguiente;
  }
  return null;
}
