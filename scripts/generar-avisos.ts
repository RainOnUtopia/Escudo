/**
 * Descarga los avisos de seguridad para la ciudadanía de INCIBE (canal RSS público)
 * y guarda los más recientes en dist/avisos.json. Se ejecuta al compilar; la tarea
 * programada del Worker recompila dos veces al día.
 *
 * Solo se guardan el título, la fecha y el enlace al aviso original: el texto
 * completo se lee en la web de INCIBE.
 *
 * Si la descarga falla, se publica una lista vacía y la app muestra solo la guía.
 * Uso: node --experimental-strip-types scripts/generar-avisos.ts [archivo-local]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FUENTE = 'https://www.incibe.es/ciudadania/avisos/feed';
const ORIGEN = 'https://www.incibe.es/';
const MAXIMO = 12;

export interface Aviso {
  titulo: string;
  fecha: string;
  enlace: string;
}

function decodificar(texto: string): string {
  return texto
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function campo(item: string, nombre: string): string | null {
  const m = new RegExp(`<${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)</${nombre}>`, 'i').exec(item);
  return m ? decodificar(m[1]!) : null;
}

/** Extrae los avisos del RSS, validando cada campo (es contenido de terceros). */
export function leerRss(xml: string): Aviso[] {
  const avisos: Aviso[] = [];
  for (const [item] of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const titulo = campo(item, 'title');
    const enlace = campo(item, 'link');
    const fecha = Date.parse(campo(item, 'pubDate') ?? '');
    if (!titulo || titulo.length < 10 || !enlace || !Number.isFinite(fecha)) continue;
    let url: URL;
    try {
      url = new URL(enlace, ORIGEN);
    } catch {
      continue;
    }
    // Solo enlaces a la propia web de INCIBE.
    if (url.protocol !== 'https:' || url.hostname !== 'www.incibe.es') continue;
    avisos.push({ titulo: titulo.slice(0, 200), fecha: new Date(fecha).toISOString(), enlace: url.href });
  }
  return avisos.sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, MAXIMO);
}

async function descargar(): Promise<string | null> {
  const local = process.argv[2];
  if (local) return readFileSync(local, 'utf8');
  try {
    const r = await fetch(FUENTE, {
      headers: { 'User-Agent': 'DefensaBot/0.2 (+https://github.com/RainOnUtopia/Escudo)', Accept: 'application/rss+xml, application/xml' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } catch (e) {
    console.warn(`[avisos] No se pudieron descargar los avisos de INCIBE (${(e as Error).message}).`);
    return null;
  }
}

async function principal(): Promise<void> {
  const xml = await descargar();
  const avisos = xml ? leerRss(xml) : [];
  mkdirSync('dist', { recursive: true });
  writeFileSync(
    join('dist', 'avisos.json'),
    JSON.stringify({ version: 1, generado: new Date().toISOString(), fuente: 'INCIBE', avisos }),
  );
  console.log(`[avisos] ${avisos.length} avisos de INCIBE.`);
}

if (import.meta.url === `file://${process.argv[1]}`) await principal();
