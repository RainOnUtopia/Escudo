/**
 * ¿Advierte algún supervisor financiero sobre esta web? (lista generada al compilar por
 * scripts/generar-inversion.ts). Se busca el servidor exacto y su dominio registrable,
 * dentro del propio servidor: la consulta no sale de Cloudflare.
 */
import { candidatos, contiene } from './listas';

interface Almacen {
  fetch(input: Request | string): Promise<Response>;
}

const BASE = 'https://listas.defensa.invalid/inversion';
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

export type EstadoInversion = 'advertida' | 'limpio' | 'no_disponible';

export async function consultarInversion(almacen: Almacen | undefined, servidor: string): Promise<EstadoInversion> {
  if (!almacen || !(await hayLista(almacen))) return 'no_disponible';
  for (const nombre of candidatos(servidor)) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nombre));
    const h = new Uint8Array(bytes, 0, 8);
    const clave = h[0]!.toString(16).padStart(2, '0');
    let trozo = trozos.get(clave);
    if (!trozo) {
      const r = await leer(almacen, `h/${clave}.bin`);
      if (!r) return 'no_disponible';
      trozo = new Uint8Array(await r.arrayBuffer());
      if (trozo.length % 8 !== 0) return 'no_disponible';
      trozos.set(clave, trozo);
    }
    if (contiene(trozo, h)) return 'advertida';
  }
  return 'limpio';
}

/** Solo para las pruebas. */
export function olvidarInversion(): void {
  trozos.clear();
  disponible = null;
}
