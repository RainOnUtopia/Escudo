/**
 * Genera la lista de webs más visitadas que consulta el Worker (se ejecuta al compilar).
 *
 * Fuente: lista Tranco (https://tranco-list.eu), un ranking de investigación de las webs
 * más visitadas, difícil de manipular. Se usan solo las 100.000 primeras: estar ahí es un
 * punto a favor de una tienda. Fuera de esa lista no se deduce nada (la mayoría de webs
 * pequeñas y honradas no aparecen).
 *
 * Formato de salida (dist/popularidad/): igual que las listas de engaño (h/XX.bin con
 * huellas SHA-256 de 8 bytes ordenadas, e info.json). Si la descarga falla o llega
 * incompleta, se reutiliza la lista publicada.
 * Uso: node --experimental-strip-types scripts/generar-popularidad.ts [archivo.csv o .zip]
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { normalizar, trocear } from './generar-listas.ts';

const FUENTE = process.env.FUENTE_POPULARIDAD ?? 'https://tranco-list.eu/top-1m.csv.zip';
const PRODUCCION = process.env.URL_PRODUCCION || 'https://escudo.marlenecela94.workers.dev';
const SALIDA = join('dist', 'popularidad');
const LIMITE = 100_000;
const BYTES_HUELLA = 8;

/** Extrae el primer archivo de un ZIP (la lista Tranco trae uno solo). */
export function descomprimirZip(zip: Buffer): string {
  // Fin del directorio central: firma 0x06054b50 cerca del final.
  let fin = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) {
      fin = i;
      break;
    }
  }
  if (fin === -1) throw new Error('ZIP sin directorio central');
  const inicioDirectorio = zip.readUInt32LE(fin + 16);
  if (zip.readUInt32LE(inicioDirectorio) !== 0x02014b50) throw new Error('ZIP dañado');
  const metodo = zip.readUInt16LE(inicioDirectorio + 10);
  const comprimido = zip.readUInt32LE(inicioDirectorio + 20);
  const cabeceraLocal = zip.readUInt32LE(inicioDirectorio + 42);
  if (zip.readUInt32LE(cabeceraLocal) !== 0x04034b50) throw new Error('ZIP dañado');
  const datos = cabeceraLocal + 30 + zip.readUInt16LE(cabeceraLocal + 26) + zip.readUInt16LE(cabeceraLocal + 28);
  const contenido = zip.subarray(datos, datos + comprimido);
  if (metodo === 0) return contenido.toString('utf8');
  if (metodo === 8) return inflateRawSync(contenido).toString('utf8');
  throw new Error(`Compresión ZIP no admitida (${metodo})`);
}

/** «1,google.com» → dominios, en orden, hasta el límite. */
export function leerRanking(csv: string, limite = LIMITE): Set<string> {
  const dominios = new Set<string>();
  for (const linea of csv.split('\n')) {
    if (dominios.size >= limite) break;
    const host = normalizar(linea.split(',')[1] ?? '');
    if (host) dominios.add(host);
  }
  return dominios;
}

async function descargar(): Promise<Buffer | null> {
  const local = process.argv[2];
  if (local) return readFileSync(local);
  try {
    const r = await fetch(FUENTE, { signal: AbortSignal.timeout(90_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
  } catch (e) {
    console.warn(`[popularidad] No se pudo descargar la lista Tranco (${(e as Error).message}).`);
    return null;
  }
}

function escribir(trozos: Buffer[], info: object): void {
  rmSync(SALIDA, { recursive: true, force: true });
  mkdirSync(join(SALIDA, 'h'), { recursive: true });
  trozos.forEach((trozo, i) => writeFileSync(join(SALIDA, 'h', `${i.toString(16).padStart(2, '0')}.bin`), trozo));
  writeFileSync(join(SALIDA, 'info.json'), JSON.stringify(info));
}

async function reutilizarPublicada(): Promise<boolean> {
  try {
    const r = await fetch(`${PRODUCCION}/popularidad/info.json`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok || !(r.headers.get('Content-Type') ?? '').includes('json')) return false;
    const info = (await r.json()) as { entradas?: number; bytesHuella?: number };
    if (!info.entradas || info.bytesHuella !== BYTES_HUELLA) return false;
    const trozos: Buffer[] = [];
    for (let i = 0; i < 256; i++) {
      const t = await fetch(`${PRODUCCION}/popularidad/h/${i.toString(16).padStart(2, '0')}.bin`, { signal: AbortSignal.timeout(20_000) });
      const bytes = Buffer.from(await t.arrayBuffer());
      if (!t.ok || bytes.length % BYTES_HUELLA !== 0 || (t.headers.get('Content-Type') ?? '').includes('html')) return false;
      trozos.push(bytes);
    }
    escribir(trozos, { ...info, reutilizada: true });
    console.warn(`[popularidad] Se reutiliza la lista publicada (${info.entradas} webs).`);
    return true;
  } catch {
    return false;
  }
}

async function principal(): Promise<void> {
  const bruto = await descargar();
  let dominios = new Set<string>();
  try {
    if (bruto) dominios = leerRanking(bruto[0] === 0x50 && bruto[1] === 0x4b ? descomprimirZip(bruto) : bruto.toString('utf8'));
  } catch (e) {
    console.warn(`[popularidad] Lista ilegible (${(e as Error).message}).`);
  }
  // Una lista mucho más corta de lo normal es una descarga rota: mejor la anterior.
  if (dominios.size < LIMITE * 0.9) {
    console.warn(`[popularidad] Descarga sospechosa (${dominios.size} webs).`);
    if (await reutilizarPublicada()) return;
    if (dominios.size === 0) {
      escribir(trocear([]), { version: 1, fecha: new Date().toISOString(), bytesHuella: BYTES_HUELLA, entradas: 0, fuentes: [] });
      console.warn('[popularidad] Sin lista: la app funcionará sin este dato.');
      return;
    }
  }
  escribir(trocear(dominios), {
    version: 1,
    fecha: new Date().toISOString(),
    bytesHuella: BYTES_HUELLA,
    entradas: dominios.size,
    fuentes: ['Tranco'],
  });
  console.log(`[popularidad] ${dominios.size} webs más visitadas (Tranco).`);
}

if (import.meta.url === `file://${process.argv[1]}`) await principal();
