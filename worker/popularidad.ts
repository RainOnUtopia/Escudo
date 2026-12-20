/**
 * ¿Está la web entre las 100.000 más visitadas (lista Tranco)? Los datos se generan al
 * compilar (scripts/generar-popularidad.ts) y se leen con el enlace ASSETS: la consulta
 * no sale de Cloudflare. Solo se busca el dominio registrable.
 */
import { parse } from 'tldts';
import { contiene } from './listas';

interface Almacen {
  fetch(input: Request | string): Promise<Response>;
}

const BASE = 'https://listas.defensa.invalid/popularidad';
const trozos = new Map<string, Uint8Array>();
let disponible: { valor: boolean; leido: number } | null = null;

async function leer(almacen: Almacen, ruta: string): Promise<Response | null> {
  try {
    const r = await almacen.fetch(new Request(`${BASE}/${ruta}`));
    if (!r.ok || (r.headers.get('Content-Type') ?? '').includes('text/html')) return null;
    return r;
  } catch {
    return null;
  }
}

async function hayLista(almacen: Almacen): Promise<boolean> {
  if (disponible && Date.now() - disponible.leido < 3_600_000) return disponible.valor;
  const r = await leer(almacen, 'info.json');
  let valor = false;
  try {
    const info = r ? ((await r.json()) as { entradas?: number; bytesHuella?: number }) : null;
    valor = Boolean(info && typeof info.entradas === 'number' && info.entradas > 0 && info.bytesHuella === 8);
  } catch {
    valor = false;
  }
  if (disponible?.valor !== valor) trozos.clear();
  disponible = { valor, leido: Date.now() };
  return valor;
}

/** true: entre las más visitadas; false: no; null: no se sabe (sin lista). */
export async function esPopular(almacen: Almacen | undefined, servidor: string): Promise<boolean | null> {
  if (!almacen) return null;
  const dominio = parse(servidor.toLowerCase()).domain;
  if (!dominio || !(await hayLista(almacen))) return null;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(dominio));
  const h = new Uint8Array(bytes, 0, 8);
  const nombre = h[0]!.toString(16).padStart(2, '0');
  let trozo = trozos.get(nombre);
  if (!trozo) {
    const r = await leer(almacen, `h/${nombre}.bin`);
    if (!r) return null;
    trozo = new Uint8Array(await r.arrayBuffer());
    if (trozo.length % 8 !== 0) return null;
    trozos.set(nombre, trozo);
  }
  return contiene(trozo, h);
}

/** Fecha y tamaño de la lista publicada, para /api/estado. */
export async function infoPopularidad(
  almacen: Almacen | undefined,
  carpeta = 'popularidad',
): Promise<{ fecha: string; entradas: number } | null> {
  if (!almacen) return null;
  let r: Response | null = null;
  try {
    const respuesta = await almacen.fetch(new Request(`https://listas.defensa.invalid/${carpeta}/info.json`));
    r = respuesta.ok && !(respuesta.headers.get('Content-Type') ?? '').includes('text/html') ? respuesta : null;
  } catch {
    r = null;
  }
  try {
    const info = r ? ((await r.json()) as { fecha?: string; entradas?: number }) : null;
    return info && typeof info.entradas === 'number' ? { fecha: String(info.fecha), entradas: info.entradas } : null;
  } catch {
    return null;
  }
}

/** Solo para las pruebas. */
export function olvidarPopularidad(): void {
  trozos.clear();
  disponible = null;
}
