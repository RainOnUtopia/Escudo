/**
 * Lista de webs de inversión fraudulenta o sin autorización (se ejecuta al compilar).
 *
 * Fuente: lista de alertas a inversores de ASIC, el supervisor financiero de Australia
 * (Moneysmart), que publica en un archivo JSON las webs que ofrecen inversiones sin
 * autorización o se hacen pasar por empresas reales. Muchas captan víctimas en todo el
 * mundo, también en España.
 * Formato de salida (dist/inversion/): igual que las demás listas. Si la descarga falla,
 * se reutiliza la publicada.
 * Uso: node --experimental-strip-types scripts/generar-inversion.ts [archivo.json]
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizar, sePuedeMarcar, trocear } from './generar-listas.ts';

const FUENTE = process.env.FUENTE_INVERSION ?? 'https://static.moneysmart.gov.au/_data/investor-alert-list.json';
const PRODUCCION = process.env.URL_PRODUCCION || 'https://escudo.marlenecela94.workers.dev';
const SALIDA = join('dist', 'inversion');
const BYTES_HUELLA = 8;

interface Alerta {
  websites?: unknown;
}

/** «https://www.ejemplo.com/ruta» → «ejemplo.com» (o null si no es una dirección válida). */
export function servidorDe(web: string): string | null {
  const sinEsquema = web.trim().toLowerCase().replace(/^[a-z]+:\/\//, '');
  const servidor = sinEsquema.split(/[/?#\s]/)[0]?.split(':')[0] ?? '';
  return normalizar(servidor);
}

/** Webs de la lista que se pueden marcar (sin plataformas, webs oficiales ni populares). */
export function websDeAlertas(datos: unknown): Set<string> {
  const webs = new Set<string>();
  if (!Array.isArray(datos)) return webs;
  for (const alerta of datos as Alerta[]) {
    if (!Array.isArray(alerta?.websites)) continue;
    for (const web of alerta.websites) {
      if (typeof web !== 'string') continue;
      const host = servidorDe(web);
      if (host && sePuedeMarcar(host)) webs.add(host);
    }
  }
  return webs;
}

function escribir(trozos: Buffer[], info: object): void {
  rmSync(SALIDA, { recursive: true, force: true });
  mkdirSync(join(SALIDA, 'h'), { recursive: true });
  trozos.forEach((trozo, i) => writeFileSync(join(SALIDA, 'h', `${i.toString(16).padStart(2, '0')}.bin`), trozo));
  writeFileSync(join(SALIDA, 'info.json'), JSON.stringify(info));
}

async function reutilizarPublicada(): Promise<boolean> {
  try {
    const r = await fetch(`${PRODUCCION}/inversion/info.json`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok || !(r.headers.get('Content-Type') ?? '').includes('json')) return false;
    const info = (await r.json()) as { entradas?: number; bytesHuella?: number };
    if (!info.entradas || info.bytesHuella !== BYTES_HUELLA) return false;
    const trozos: Buffer[] = [];
    for (let i = 0; i < 256; i++) {
      const t = await fetch(`${PRODUCCION}/inversion/h/${i.toString(16).padStart(2, '0')}.bin`, { signal: AbortSignal.timeout(20_000) });
      const bytes = Buffer.from(await t.arrayBuffer());
      if (!t.ok || bytes.length % BYTES_HUELLA !== 0 || (t.headers.get('Content-Type') ?? '').includes('html')) return false;
      trozos.push(bytes);
    }
    escribir(trozos, { ...info, reutilizada: true });
    console.warn(`[inversion] Se reutiliza la lista publicada (${info.entradas} webs).`);
    return true;
  } catch {
    return false;
  }
}

async function principal(): Promise<void> {
  let webs = new Set<string>();
  try {
    const local = process.argv[2];
    const texto = local
      ? readFileSync(local, 'utf8')
      : await (await fetch(FUENTE, { signal: AbortSignal.timeout(90_000), headers: { 'User-Agent': 'DefensaBot/0.2 (+https://github.com/RainOnUtopia/Escudo)' } })).text();
    webs = websDeAlertas(JSON.parse(texto));
  } catch (e) {
    console.warn(`[inversion] No se pudo descargar la lista de ASIC (${(e as Error).message}).`);
  }
  if (webs.size < 500) {
    console.warn(`[inversion] Descarga sospechosa (${webs.size} webs).`);
    if (await reutilizarPublicada()) return;
  }
  escribir(trocear(webs), {
    version: 1,
    fecha: new Date().toISOString(),
    bytesHuella: BYTES_HUELLA,
    entradas: webs.size,
    fuentes: webs.size > 0 ? ['ASIC (Moneysmart)'] : [],
  });
  console.log(`[inversion] ${webs.size} webs de inversión advertidas por ASIC.`);
}

if (import.meta.url === `file://${process.argv[1]}`) await principal();
