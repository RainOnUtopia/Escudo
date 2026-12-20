/**
 * Consulta las listas de webs de engaño que se generan al compilar (scripts/generar-listas.ts).
 *
 * Los datos van dentro de la propia app (dist/listas/) y se leen con el enlace ASSETS:
 * la consulta no sale de Cloudflare y no se envía el enlace a nadie.
 */
import { parse } from 'tldts';

export type EstadoListas = 'listada' | 'limpio' | 'no_disponible';

export interface InfoListas {
  fecha: string;
  entradas: number;
  fuentes: string[];
  bytesHuella: number;
}

interface Almacen {
  fetch(input: Request | string): Promise<Response>;
}

const BASE = 'https://listas.defensa.invalid/listas';
const DURACION_MS = 60 * 60 * 1000;

let info: { datos: InfoListas | null; leido: number } | null = null;
const trozos = new Map<string, Uint8Array>();

async function leer(almacen: Almacen, ruta: string): Promise<Response | null> {
  try {
    const r = await almacen.fetch(new Request(`${BASE}/${ruta}`));
    // Un archivo que no existe devuelve la app (index.html): se descarta.
    if (!r.ok || (r.headers.get('Content-Type') ?? '').includes('text/html')) return null;
    return r;
  } catch {
    return null;
  }
}

/** Fecha y tamaño de las listas publicadas (o null si no hay). */
export async function infoListas(almacen: Almacen): Promise<InfoListas | null> {
  if (info && Date.now() - info.leido < DURACION_MS) return info.datos;
  const r = await leer(almacen, 'info.json');
  let datos: InfoListas | null = null;
  try {
    const leido = r ? ((await r.json()) as Partial<InfoListas>) : null;
    if (leido && typeof leido.entradas === 'number' && leido.entradas > 0 && leido.bytesHuella === 8) {
      datos = {
        fecha: String(leido.fecha),
        entradas: leido.entradas,
        fuentes: Array.isArray(leido.fuentes) ? leido.fuentes.map(String) : [],
        bytesHuella: 8,
      };
    }
  } catch {
    datos = null;
  }
  if (info?.datos?.fecha !== datos?.fecha) trozos.clear(); // Listas nuevas: se olvida lo anterior.
  info = { datos, leido: Date.now() };
  return datos;
}

async function huella(texto: string): Promise<Uint8Array> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return new Uint8Array(bytes, 0, 8);
}

/** Búsqueda binaria de una huella de 8 bytes en un trozo ordenado. */
export function contiene(trozo: Uint8Array, buscada: Uint8Array): boolean {
  let bajo = 0;
  let alto = Math.floor(trozo.length / 8) - 1;
  while (bajo <= alto) {
    const medio = (bajo + alto) >> 1;
    let comparacion = 0;
    for (let i = 0; i < 8 && comparacion === 0; i++) comparacion = trozo[medio * 8 + i]! - buscada[i]!;
    if (comparacion === 0) return true;
    if (comparacion < 0) bajo = medio + 1;
    else alto = medio - 1;
  }
  return false;
}

async function trozo(almacen: Almacen, primerByte: number): Promise<Uint8Array | null> {
  const nombre = primerByte.toString(16).padStart(2, '0');
  const guardado = trozos.get(nombre);
  if (guardado) return guardado;
  const r = await leer(almacen, `h/${nombre}.bin`);
  if (!r) return null;
  const datos = new Uint8Array(await r.arrayBuffer());
  if (datos.length % 8 !== 0) return null;
  trozos.set(nombre, datos);
  return datos;
}

/**
 * Nombres que se buscan: el servidor exacto (sin «www.») y su dominio registrable.
 * No se busca nada intermedio para no acusar a todo un servicio por una web.
 */
export function candidatos(servidor: string): string[] {
  const host = servidor.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
  const dominio = parse(host).domain;
  return dominio && dominio !== host ? [host, dominio] : [host];
}

/** ¿Aparece el servidor en las listas de webs de engaño? */
export async function consultarListas(almacen: Almacen | undefined, servidor: string): Promise<EstadoListas> {
  if (!almacen) return 'no_disponible';
  const datos = await infoListas(almacen);
  if (!datos) return 'no_disponible';
  for (const nombre of candidatos(servidor)) {
    const h = await huella(nombre);
    const t = await trozo(almacen, h[0]!);
    if (!t) return 'no_disponible';
    if (contiene(t, h)) return 'listada';
  }
  return 'limpio';
}

/** Solo para las pruebas. */
export function olvidarListas(): void {
  info = null;
  trozos.clear();
}
